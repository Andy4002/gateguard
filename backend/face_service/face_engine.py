import os
import json
import numpy as np
import cv2
import base64

MODEL_DIR = os.path.join(os.path.dirname(__file__), 'models')
LABELS_PATH = os.path.join(MODEL_DIR, 'labels.json')
LBPH_PATH = os.path.join(MODEL_DIR, 'lbph_model.yml')

os.makedirs(MODEL_DIR, exist_ok=True)

RECOGNITION_THRESHOLD = 70
CONFIDENCE_THRESHOLD = 45

_cascade = None
_recognizer = None
_labels = {}
_training_data = []
_training_labels = []
_next_label = 0
_initialized = False


def _get_cascade():
    global _cascade
    if _cascade is None:
        _cascade = cv2.CascadeClassifier(
            cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        )
    return _cascade


def _load_state():
    global _recognizer, _labels, _training_data, _training_labels, _next_label, _initialized

    if _initialized:
        return

    if os.path.exists(LABELS_PATH):
        with open(LABELS_PATH, 'r') as f:
            _labels = json.load(f)

    if os.path.exists(LBPH_PATH) and _labels:
        _recognizer = cv2.face.LBPHFaceRecognizer_create()
        try:
            _recognizer.read(LBPH_PATH)
            _next_label = max(int(k) for k in _labels.keys()) + 1 if _labels else 0
        except Exception:
            _recognizer = cv2.face.LBPHFaceRecognizer_create()
            _labels = {}
            _next_label = 0
    else:
        _recognizer = cv2.face.LBPHFaceRecognizer_create()
        _labels = {}
        _next_label = 0

    _initialized = True


def decode_image(image_base64: str):
    img_bytes = base64.b64decode(image_base64)
    img_array = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    return img


def detect_face(img):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    cascade = _get_cascade()
    faces = cascade.detectMultiScale(
        gray,
        scaleFactor=1.15,
        minNeighbors=5,
        minSize=(80, 80),
        flags=cv2.CASCADE_SCALE_IMAGE,
    )
    if len(faces) == 0:
        return None, None
    x, y, w, h = faces[0]
    face_roi = gray[y : y + h, x : x + w]
    face_roi = cv2.resize(face_roi, (200, 200))
    return face_roi, (x, y, w, h)


def recognize_face(image_base64: str, society_code: str):
    _load_state()

    img = decode_image(image_base64)
    if img is None:
        return {'matched': False, 'error': 'Invalid image'}

    face_roi, _ = detect_face(img)
    if face_roi is None:
        return {'matched': False, 'error': 'No face detected'}

    if not _labels:
        return {'matched': False, 'reason': 'No enrolled faces'}

    try:
        label_id, confidence = _recognizer.predict(face_roi)
    except Exception:
        return {'matched': False, 'error': 'Recognizer not trained'}

    if confidence < RECOGNITION_THRESHOLD and str(label_id) in _labels:
        info = _labels[str(label_id)]
        if info.get('societyCode', '').upper() == society_code.upper():
            return {
                'matched': True,
                'personId': info.get('personId'),
                'name': info.get('name'),
                'flatNumber': info.get('flatNumber'),
                'relation': info.get('relation'),
                'confidence': float(confidence),
            }

    return {'matched': False, 'confidence': float(confidence)}


def enroll_face(image_base64: str, person_id: str, name: str, society_code: str, flat_number: str):
    _load_state()

    img = decode_image(image_base64)
    if img is None:
        return {'success': False, 'error': 'Invalid image'}

    face_roi, _ = detect_face(img)
    if face_roi is None:
        return {'success': False, 'error': 'No face detected in image'}

    existing_label_id = None
    for lid, info in _labels.items():
        if info.get('personId') == person_id:
            existing_label_id = int(lid)
            break

    global _next_label, _training_data, _training_labels

    if existing_label_id is not None:
        label_id = existing_label_id
    else:
        label_id = _next_label
        _next_label += 1

    _training_data.append(face_roi)
    _training_labels.append(label_id)

    _labels[str(label_id)] = {
        'personId': person_id,
        'name': name,
        'societyCode': society_code.upper(),
        'flatNumber': flat_number.upper(),
        'relation': '',
    }

    try:
        _recognizer.update([face_roi], np.array([label_id]))
    except Exception:
        _recognizer.train([face_roi], np.array([label_id]))

    _recognizer.save(LBPH_PATH)
    with open(LABELS_PATH, 'w') as f:
        json.dump(_labels, f, indent=2)

    return {
        'success': True,
        'encoding': face_roi.flatten().tolist()[:128],
    }


def remove_face(person_id: str):
    _load_state()

    label_to_remove = None
    for lid, info in _labels.items():
        if info.get('personId') == person_id:
            label_to_remove = lid
            break

    if label_to_remove is None:
        return {'success': True, 'message': 'Person not enrolled'}

    del _labels[label_to_remove]

    with open(LABELS_PATH, 'w') as f:
        json.dump(_labels, f, indent=2)

    global _training_data, _training_labels, _recognizer, _next_label
    _training_data = []
    _training_labels = []

    if _labels:
        _recognizer = cv2.face.LBPHFaceRecognizer_create()
        _recognizer.save(LBPH_PATH)

    return {'success': True, 'message': 'Person removed — model needs retraining on next enrollment'}


def match_face(image_base64: str, society_code: str):
    return recognize_face(image_base64, society_code)
