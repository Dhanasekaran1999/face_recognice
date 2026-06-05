# Face Recognition Attendance System 📸🕰️

A comprehensive and modern Face Recognition Attendance System built with a Flask-based frontend server that seamlessly integrates with a remote backend API. This platform provides an intuitive UI for handling employee attendance via facial biometrics and geolocation validation. 

## 🌟 Overview

The `face_recognice` project serves as the user-facing frontend and API gateway for an enterprise attendance system. It allows employees to securely check in and out using their device's camera and location services, while giving administrators powerful tools to manage workforce records, register new faces, and monitor real-time attendance logs.

The system is split into two primary dashboards:
1. **Admin Dashboard**: Manage employee records, view attendance ledgers, and enroll new employee faces via real-time camera capture.
2. **User Dashboard**: A self-service portal where employees can log their attendance (clock in/out) seamlessly using facial recognition and geolocation validation (latitude/longitude).

## 🏗️ Architecture

This project acts as a middle-tier Flask proxy that serves the HTML/JS frontend and securely routes requests to a centralized backend component (hosted at `http://103.73.190.182:8080`).

* **Frontend**: Built with modern HTML5, CSS3, and JavaScript. It utilizes the **WebRTC API** for live camera feeds and the **Geolocation API** for physical presence validation.
* **Middle-Tier (Gateway)**: A Python/Flask server (`app.py`) that serves the static assets and provides RESTful proxy endpoints.
* **Backend Integration**: The Flask server uses the `requests` library to dispatch multifactor payloads (e.g., image blobs + telemetry data) to the core processing backend, handling CORS and API abstraction.

## ✨ Key Features

* **Role-Based Access Control (RBAC)**: Secure, distinct login paths for `Admin` and `User` roles.
* **Facial Biometric Check-in**: Employees check in using a live camera feed. The `/api/face-login` gateway validates the face and cross-references geographical coordinates to prevent spoofing.
* **Seamless Face Enrollment**: Administrators can capture and register employee face data directly from the browser, which is then uploaded and processed by the backend.
* **Resilient Fallbacks**: Built-in mock data configurations (`config.py`) to keep the UI functional during backend downtime or local development.
* **In-App Confirmations**: Custom, integrated modal confirmations for check-in/out actions to provide a polished user experience without native browser dialogs.

## 📂 Directory Structure

```text
face_recognice/
├── app.py                 # Main Flask application and routing proxy
├── config.py              # Mock data store and configuration properties
├── requirements.txt       # Python dependencies
├── static/                
│   ├── css/               # Stylesheets for the application dashboards
│   └── js/                # Client-side routing, WebRTC camera logic, and API interactions
├── templates/             
│   ├── admin.html         # Admin dashboard view
│   ├── login.html         # User authentication view
│   └── user.html          # User check-in/check-out view
└── docs/                  # Project-specific documentation
```

## 🚀 Setup & Installation

**1. Clone the repository and navigate inside:**
```bash
git clone <repository_url>
cd face_recognice
```

**2. Set up a virtual environment (Recommended):**
```bash
python -m venv venv
# On macOS/Linux:
source venv/bin/activate  
# On Windows:
venv\Scripts\activate     
```

**3. Install dependencies:**
```bash
pip install -r requirements.txt
```

**4. Run the Flask application:**
```bash
python app.py
```
> The server will start in debug mode. Navigate to `http://127.0.0.1:5000` in your web browser. 

*Note: For biometric camera features to work, the site must be accessed via `localhost`, `127.0.0.1`, or over `HTTPS` due to browser security policies regarding `getUserMedia`.*

## 📡 API Proxy Endpoints

The Flask app exposes several RESTful gateway endpoints consumed by the frontend JS:

* `POST /api/login`: Validates standard credentials and fetches user roles.
* `GET /api/employees`: Retrieves the list of enrolled employees.
* `POST /api/employees`: Submits a multipart form containing employee demographic data and their captured profile picture for backend registration.
* `PUT /api/employees/<emp_id>`: Updates non-biometric details (name, department, active status).
* `DELETE /api/employees/<emp_id>`: Removes an employee record.
* `POST /api/face-login`: Validates location coordinates and performs authentication via face image processing.
* `GET /api/attendance`: Retrieves live attendance charts and records.

## 💡 Usage

* **Authentication**: The application defaults to `/login`. If the remote backend is unavailable, you can use the mock credentials defined in `config.py` (e.g., `admin` / `admin123` or `user` / `user123`) to explore the UI interfaces.
* **Camera Permissions**: Ensure you grant your browser permission to access the camera and location when prompted on the Admin and User dashboards.
