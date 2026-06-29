import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import face_engine

app = FastAPI(title='GateGuard Face Service', version='1.0.0')

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_methods=['*'],
    allow_headers=['*'],
)


class RecognizeRequest(BaseModel):
    image: str
    societyCode: str


class EnrollRequest(BaseModel):
    image: str
    personId: str
    name: str
    societyCode: str
    flatNumber: str


@app.get('/health')
def health():
    return {'status': 'Face service is running'}


@app.post('/recognize')
def recognize(req: RecognizeRequest):
    result = face_engine.recognize_face(req.image, req.societyCode)
    return result


@app.post('/enroll')
def enroll(req: EnrollRequest):
    result = face_engine.enroll_face(
        req.image, req.personId, req.name, req.societyCode, req.flatNumber
    )
    return result


@app.delete('/enroll/{person_id}')
def remove_enrollment(person_id: str):
    result = face_engine.remove_face(person_id)
    return result


@app.post('/match')
def match(req: RecognizeRequest):
    result = face_engine.match_face(req.image, req.societyCode)
    return result


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='0.0.0.0', port=5001)
