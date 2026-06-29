# 🛡️ GateGuard – Smart Society Security System

A full-stack, real-time gated community security application built with **React Native (Expo)**, **Node.js/Express**, **MongoDB**, **OpenCV (Python)**, and **Firebase Cloud Messaging**.

---

## ✨ Features

- **Face Recognition** – Real-time visitor identification using a Python LBPH (OpenCV) service.
- **Auto-Access** – Known persons can be instantly approved and allowed entry.
- **Push Notifications** – Firebase Cloud Messaging (FCM) powered by `expo-notifications` for instant alerts.
- **Photo Logging** – Guards capture visitor photos using their phone camera (expo-camera); residents see them in push notifications.
- **Face Match Auto-Fill** – Guards can capture a photo and tap "Match Face" to auto-fill visitor name and flat number against enrolled known persons.
- **Smart Data Retention** – Automatic cleanup of visitor logs based on tiered retention policies (e.g., delivery logs deleted after 7 days, service logs after 30 days).
- **Gallery/Camera Enrollment** – Owners can enroll known persons by taking a live photo or selecting one from their gallery.

---

## 📁 Project Structure

```
gateguard/
├── backend/                       ← Node.js + Express + MongoDB + Socket.io
│   ├── config/
│   │   └── firebase.js            ← Firebase Admin SDK initialization
│   ├── models/
│   │   ├── User.js                ← User schema (with pushToken field)
│   │   ├── Society.js             ← Society data
│   │   ├── VisitorLog.js          ← Visitor requests with photo and retention rules
│   │   └── KnownPerson.js         ← Schema for auto-access recognized persons
│   ├── routes/
│   │   ├── auth.js                ← Registration and login
│   │   ├── admin.js               ← Owner dashboard, known-person CRUD
│   │   ├── visitors.js            ← Visitor request flow + face matching + match-face proxy
│   │   ├── society.js             ← Society info
│   │   └── notifications.js       ← Push token registration
│   ├── services/
│   │   ├── pushService.js         ← FCM notification sender
│   │   ├── faceClient.js          ← HTTP client for the Python face service
│   │   └── retentionJob.js        ← Cron job for data retention cleanup
│   ├── middleware/
│   │   └── auth.js                ← JWT protection and role-based access
│   ├── uploads/                   ← Static storage for visitor and known-person photos
│   │   ├── visitors/
│   │   └── faces/
│   ├── face_service/              ← Python Microservice (LBPH Face Recognition)
│   │   ├── .venv/                 ← Python virtual environment
│   │   ├── app.py                 ← FastAPI server (port 5001) — /recognize, /enroll, /match
│   │   ├── face_engine.py         ← LBPH recognizer + Haar cascade logic
│   │   ├── models/                ← Auto-generated LBPH model & labels
│   │   └── requirements.txt       ← Python dependencies
│   ├── server.js                  ← Main backend entry point
│   ├── .env.example               ← Example environment variables
│   └── package.json
│
└── frontend/                      ← React Native (Expo)
    ├── src/
    │   ├── screens/
    │   │   ├── Auth/              ← Login & Register
    │   │   ├── Owner/             ← Dashboard (real-time visitor popup), Approvals, Members, Guards, Logs, Known Persons
    │   │   ├── Guard/             ← Active Queue, Log Visitor (phone camera + Match Face), History
    │   │   └── Member/            ← Dashboard, Visitor History, Incoming Visitor Alert Modal with Allow/Deny
    │   ├── components/            ← Shared UI components (e.g., LogRow with thumbnails)
    │   ├── context/               ← AuthContext, ServerContext (auto-discover server IP)
    │   ├── navigation/            ← RootNavigator with Owner/Guard/Member flows
    │   ├── services/              ← api.js (native fetch, no axios), polling.js, notifications.js
    │   └── utils/                 ← theme.js, serverConfig.js
    ├── App.js                     ← Initializes push notification listeners
    ├── app.json                   ← Expo configuration (plugins, permissions)
    └── package.json
```

---

## 🏗️ Architecture

```
┌──────────────────────┐
│   React Native App   │
│  (Expo + fetch API)  │
└──────────┬───────────┘
           │ HTTP REST (polling-based)
           ▼
┌──────────────────────┐
│   Node.js Backend    │
│  (Express + MongoDB) │
│  Handles Auth,       │
│  Visitors, Admin,    │
│  & Push Notifications  │
└──────────┬───────────┘
           │          │
           │ HTTP     │ FCM
           ▼          ▼
┌──────────────────┐┌─── Firebase Cloud
│ Python Face Service││     Messaging
│  (FastAPI +      ││     (Push to Devices)
│   OpenCV + LBPH) │└──────────────────────
└──────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ (backend)
- **npm** (comes with Node.js)
- **Python 3.10+** (for face recognition service)
- **MongoDB** (local or [MongoDB Atlas](https://cloud.mongodb.com))
- **Expo CLI**: `npm install -g expo-cli`
- **Expo Go** app on your phone (or an emulator)

---

## 1. Backend Setup (Node.js)

```bash
cd gateguard/backend

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env with your MongoDB URI and other keys

# Start development server
npm run dev
```

The backend server starts on `http://localhost:5000`.

### Backend `.env` Configuration

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_super_secret_key_at_least_32_chars
JWT_EXPIRE=7d

# Firebase Cloud Messaging (FCM)
# Required for push notifications.
# Download your Firebase service account JSON file and extract these values.
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your_project_id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Face Service
FACE_SERVICE_URL=http://localhost:5001
```

---

## 2. Face Recognition Service Setup (Python)

The face recognition runs as a separate **Python microservice** on port 5001.

> **💡 Tip:** This is lightweight enough to run on a Raspberry Pi 3B+, but works on any standard PC.

```bash
cd gateguard/backend/face_service

# Create a Python virtual environment
python -m venv .venv

# Activate the virtual environment
# On Linux/macOS:
source .venv/bin/activate
# On Windows (Command Prompt):
# .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Which OpenCV to use?

> **⚠️ Important:** You must use `opencv-contrib-python-headless` because the standard `opencv-python-headless` does **not** include the `cv2.face` module required for LBPH.

The `requirements.txt` is already configured as follows:
```
opencv-contrib-python-headless>=4.10.0
numpy>=1.26
fastapi>=0.111.0
uvicorn>=0.30.0
pybase64>=1.39.0
```

### Start the Face Service

```bash
# Make sure you are in the face_service directory and virtual environment is active
cd gateguard/backend/face_service
uvicorn app:app --host 0.0.0.0 --port 5001
```

This will expose the face recognition engine at `http://localhost:5001`.

**Available Endpoints:**
- `POST /recognize` – Recognize a face from a base64 image string.
- `POST /enroll` – Enroll a new face into the LBPH model.
- `POST /match` – Match a face against all enrolled persons (alias for recognize, used by Match Face flow).
- `DELETE /enroll/{person_id}` – Remove a face from the model.
- `GET /health` – Check service status.

---

## 3. Frontend Setup (React Native + Expo)

```bash
cd gateguard/frontend

# Install dependencies
npm install

# Start Expo
npm start
# Scan the QR code with your Expo Go app
# The app auto-discovers the backend IP — no manual config needed
```

### Server Auto-Discovery

The frontend automatically discovers the backend server IP on startup:

1. **`ServerContext`** probes `Constants.expoConfig`, `Constants.manifest`, and `Constants.debuggerHost` for the dev machine IP.
2. **`serverConfig.js`** has a fallback list of common local IPs (`COMMON_IPS`).
3. **Manual override**: If auto-discovery fails, the user can enter the server IP manually in the app.

No manual IP configuration is needed — just ensure both devices are on the same local network.

---

## 🔑 How It Works

### User Roles & Flow

**1. Owner**
- Registers and creates a society (auto-generates `SG-XXXX` code).
- Full admin access: approve/reject members and guards.
- Manages flat numbers for each resident.
- **Manages *Known Persons*:** Enrolls trusted individuals (maids, drivers, family) with their face.
- Views real-time metrics and logs.

**2. Guard**
- Registers using the society code; requires owner approval.
- Logs visitors using the **phone's camera** (expo-camera, no external webcam needed).
- Captures a photo → taps **"Match Face"** → the app calls the face service, and if a match is found, **name and flat number are auto-filled**.
- Submits the request — if the matched person has auto-access enabled, the entry is **automatically approved**.
- Sees the active request queue and real-time status from members.

**3. Member**
- Registers using the society code; requires owner approval.
- Receives **rich push notifications** when a visitor arrives, including the visitor's photo and reason for the visit.
- Can approve or deny visitors directly from the notification or the app dashboard.
- Views their personal visitor history.

### Visitor Flow (End-to-End)

```
┌──────────────────────────────────────────────────────────┐
│ 1. GUARD CAPTURES VISITOR (PHONE CAMERA)                  │
│    → Opens Log Visitor, takes photo with phone camera     │
│    → Taps "Match Face" to check against enrolled persons  │
│    → If matched: name + flat auto-filled, guard reviews   │
│                                                             │
│ 2. GUARD SUBMITS REQUEST                                  │
│    → Photo + details sent to backend                       │
│    → Backend runs face recognition                         │
│    → If MATCH FOUND + isAutoAccess=true:                   │
│       → Auto-approved instantly                           │
│       → Resident gets notification: "X arrived"           │
│    → If MATCH FOUND (no auto-access):                     │
│       → Matched person info noted on entry                │
│       → Resident gets notification to approve/deny        │
│    → If NO MATCH:                                          │
│       → Guard's manually entered details are used         │
│       → Resident gets notification to approve/deny        │
│                                                             │
│ 3. RESIDENT GETS PUSH NOTIFICATION                         │
│    → Resident sees visitor's photo and reason               │
│    → Taps Approve or Deny                                   │
│    → Decision sent back to guard                            │
│                                                             │
│ 4. OWNER SEES REAL-TIME POPUP                              │
│    → Owner dashboard polls for pending visitors every 3s   │
│    → Animated modal shows visitor photo, name, flat, etc.  │
│    → Owner can dismiss or jump to full logs                │
└──────────────────────────────────────────────────────────┘
```

### Auto-Access (Smart Entry)

Owners can set specific known persons to **auto-access**. When a recognized person arrives:
- Their entry is **automatically approved**.
- The resident receives a **notification** saying who arrived.
- Guards see a specific "Auto-Approved" status.

This feature is ideal for trusted individuals: maids, drivers, frequent family members, and regular service staff.

---

## 💾 Data Retention

The system automatically cleans up data to prevent storage bloat:

| Category | Retention Period |
|----------|------------------|
| **Pending requests** | Expire after 24 hours |
| **Delivery logs** | Deleted after 7 days |
| **Service logs** | Deleted after 30 days |
| **Guest logs** | Kept permanently |
| **Auto-access entries** | Kept permanently |
| **Known persons (face data)** | Kept permanently (until removed by owner) |
| **User accounts** | Managed by Owner (members/guards can be removed) |

This is handled by a background cron job (`retentionJob.js`).

---

## 📡 API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Register (owner/guard/member) |
| `POST` | `/api/auth/login` | Login |
| `GET`  | `/api/auth/me` | Get current user |
| `PUT`  | `/api/auth/push-token` | Update push token on user record |

### Admin (Owner only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/admin/pending` | Get pending approvals |
| `PUT`  | `/api/admin/approve/:id` | Approve a user |
| `PUT`  | `/api/admin/reject/:id` | Reject a user |
| `GET`  | `/api/admin/members` | List all members |
| `GET`  | `/api/admin/guards` | List all guards |
| `PUT`  | `/api/admin/assign-flat/:id` | Assign flat to member |
| `GET`  | `/api/admin/stats` | Dashboard statistics |
| `GET`  | `/api/admin/storage-stats` | Storage usage statistics |
| `GET`  | `/api/admin/known-persons` | List known persons |
| `POST` | `/api/admin/known-persons` | Add a known person with face |
| `PUT`  | `/api/admin/known-persons/:id` | Update known person |
| `DELETE`| `/api/admin/known-persons/:id` | Delete known person |

### Visitors
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/visitors/request` | Guard creates a visitor request (accepts `photoBase64`) |
| `PUT`  | `/api/visitors/decide/:id` | Member approves or denies |
| `GET`  | `/api/visitors/logs` | Get logs (role-filtered; owner sees all, member sees their flat) |
| `GET`  | `/api/visitors/pending` | Get pending requests for the member's flat |
| `GET`  | `/api/visitors/guard-active` | Guard's active queue of pending visitors |
| `POST` | `/api/visitors/match-face` | Match captured photo against enrolled known persons (auto-fill) |
| `GET`  | `/api/visitors/stats` | Today's statistics |

### Society
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/society/info` | Get society information |
| `PUT`  | `/api/society/update` | Update society details |
| `GET`  | `/api/society/validate-code/:code` | Check if a society code exists |

### System
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/health` | Backend health check |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| `PUT` | `/api/notifications/register-token` | Register the FCM push token |
| `DELETE` | `/api/notifications/remove-token` | Unregister the FCM push token |

---

## 🔄 Real-Time Updates (Polling)

The frontend uses **HTTP polling** (every 3 seconds) instead of WebSockets to avoid Expo SDK compatibility issues:

| Poller | Endpoint | Used By |
|--------|----------|---------|
| `pollForIncomingVisitors` | `GET /api/visitors/pending` | **Member** — detects new pending visitors for their flat, shows Allow/Deny modal |
| `pollForGuardActiveQueue` | `GET /api/visitors/guard-active` | **Guard** — watches for status changes on active queue |
| `pollForPendingVisitors` | `GET /api/visitors/logs?status=pending` | **Owner** — detects any new pending visitor in the society, shows info modal |

The backend also emits **Socket.io** events (`incoming_visitor`, `visitor_decision`) for future WebSocket-based frontends, but the current app relies entirely on polling.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Mobile Frontend** | React Native (Expo SDK 54) |
| **Camera** | expo-camera (phone camera, no external webcam) |
| **Navigation** | React Navigation v6 |
| **State / Auth** | React Context + AsyncStorage |
| **Backend** | Node.js + Express.js |
| **Real-Time** | HTTP polling (3s interval) + Socket.io v4 on backend |
| **Database** | MongoDB + Mongoose |
| **Auth** | JWT (jsonwebtoken) |
| **Password Hashing** | bcryptjs |
| **Notifications** | Firebase Admin SDK + Expo Notifications |
| **HTTP Client** | Native `fetch` (replaced axios due to Expo SDK 54 bug) |
| **File Upload** | Multer |
| **Python Microservice** | FastAPI + OpenCV (LBPH + Haar Cascade) |

---

## 🔒 Security & Privacy

- **Passwords** are hashed with **bcrypt** (12 salt rounds).
- **JWT tokens** expire in 7 days (configurable).
- All protected routes verify the token and check `status: 'approved'`.
- **Role-based authorization** with `authorize()` middleware.
- **Society scoping:** Guards and Members can only access data within their assigned `societyCode`.
- **Face data is stored locally** on the server. No biometric data is uploaded to external clouds.

---

## 📱 Testing

Quick local testing flow:

1.  **Register an Owner** → Note the auto-generated society code.
2.  **Register a Guard** using the society code → **Approve** them from the Owner dashboard.
3.  **Register a Member** using the society code → **Approve** them and assign a flat number.
4.  **Owner**: Navigate to *Known Persons* → Add a known person by capturing their photo and enabling *Auto-Access*.
5.  **Guard**: Log in → *Log Visitor* → Take a photo of the known person. → Verify the auto-match happens.
6.  **Member**: Check that they receive the push notification with the visitor's photo and name.

---

## 🛠️ Extending the App

- **Analytics Dashboard:** Add charts for visitor trends in the Owner dashboard.
- **OTP Pre-approval:** Members can generate time-limited OTPs for expected guests.
- **Multi-gate support:** Guards can be assigned to specific gates with separate rooms.
- **Offline Support:** Queue visitor requests when the mobile app is offline and sync them when it reconnects.
- **Visitor Blacklist:** Owners can add temporary or permanent blacklists for specific individuals.

---

## 🛠️ Troubleshooting

### Backend not connecting to MongoDB
- Ensure the `MONGODB_URI` in your `.env` is correct and accessible from your server (especially if using Atlas, whitelist your IP).

### `cv2` module not found
- Make sure you are inside the **Python virtual environment** (`.venv`) before running `python` or `uvicorn`.
- Double-check that you've installed `opencv-contrib-python-headless`, not `opencv-python-headless`.

### Push notifications not working
- Verify that your Firebase service account keys (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) are correctly set in the `.env`.
- Ensure the device has granted notification permissions.
- Remember: **Emulators generally do not receive push notifications**.

### Frontend can't reach the backend
- The app auto-discovers the backend IP using `Constants` and a fallback list of common local IPs.
- If auto-discovery fails, you'll see a **manual IP entry** screen — enter the backend machine's local IP (e.g., `192.168.1.100`).
- Ensure both devices are on the **same local network** and the backend is running on port 5000.

### "Network Error" on Android (axios POST fails)
- This is a **confirmed Expo SDK 54 bug** ([#40061](https://github.com/expo/expo/issues/40061)) where `axios.post` fails with "Network Error" on Android.
- **Fix already applied**: The app uses native `fetch` via a `request()` wrapper in `api.js` instead of axios. No action needed.

### Decide action shows "Failed to send decision"
- The `decide` endpoint expects `{"decision":"approved"}` (object), not just `"approved"` (string).
- Also ensure the **member has a flat number assigned** by the Owner and that the guard enters the same flat number format.

### Port 5000 or 5001 is already in use
- Kill existing processes: `npx kill-port 5000` or `lsof -ti:5000 | xargs kill -9`.

---

*Happy Hacking!*
