# Face Recognition Attendance System — Design Spec
**Date:** 2026-04-20

## Overview
Employee attendance system using face recognition. Flask backend serves static HTML/CSS/JS frontend. Mock data used until real backend APIs are ready.

## Tech Stack
- **Backend:** Python Flask (serves HTML + REST API)
- **Frontend:** Plain HTML + CSS + JavaScript (no build tools)

## Credentials (Static, swappable via config.py)
- Admin: `admin` / `admin123`
- User: `user` / `user123`

## File Structure
```
face_recognice/
├── app.py
├── config.py
├── static/css/style.css
├── static/js/login.js
├── static/js/admin.js
├── static/js/user.js
└── templates/login.html, admin.html, user.html
```

## API Endpoints
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/login` | Validate credentials, return user_type |
| GET | `/api/employees` | 10 mock employees |
| GET | `/api/attendance?filter=daily|weekly` | Attendance records |
| POST | `/api/recognize` | Accept image, return mock match result |

## Mock Employees (10)
EMP001–EMP010 across Engineering, HR, Finance, Operations, Marketing.

## Pages
1. **Login** — centered card, redirects to /admin or /user
2. **Admin** — stats row, daily/weekly toggle, searchable attendance table
3. **User** — live camera, capture button, result card with entry time + status

## UI Theme
Navy `#1a237e` + white + green accent `#00c853`. Fully responsive.
