# Face Recognition Attendance System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Flask-served face recognition attendance system with login, admin dashboard, and camera-based user attendance pages using mock data.

**Architecture:** Flask serves HTML templates and REST API endpoints from a single server. Frontend is plain HTML/CSS/JS using fetch() to call Flask APIs. Mock data lives in config.py so backend devs can swap in real DB/API calls later.

**Tech Stack:** Python Flask, HTML5, CSS3, vanilla JavaScript, navigator.mediaDevices (camera), fetch API

---

## File Map

| File | Responsibility |
|------|----------------|
| `app.py` | Flask routes: serve templates + all /api/* endpoints |
| `config.py` | Static credentials, mock employees, mock attendance data |
| `templates/login.html` | Login page UI |
| `templates/admin.html` | Admin dashboard UI |
| `templates/user.html` | Camera attendance UI |
| `static/css/style.css` | Shared responsive styles (navy/white/green theme) |
| `static/js/login.js` | Login form submit, redirect logic |
| `static/js/admin.js` | Fetch attendance, toggle daily/weekly, search/filter |
| `static/js/user.js` | Camera feed, capture, send to /api/recognize, show result |

---

### Task 1: Project Setup & Dependencies

**Files:**
- Create: `requirements.txt`
- Create: `app.py` (skeleton)

- [ ] **Step 1: Create requirements.txt**

```
flask==3.0.3
flask-cors==4.0.0
pillow==10.3.0
```

- [ ] **Step 2: Install dependencies**

Run: `pip install -r requirements.txt`
Expected: Successfully installed flask flask-cors pillow

- [ ] **Step 3: Create skeleton app.py**

```python
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
import config, random, datetime, base64, io

app = Flask(__name__)
app.secret_key = 'face_attend_secret_2026'
CORS(app)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
```

- [ ] **Step 4: Verify Flask starts**

Run: `python app.py`
Expected: `* Running on http://127.0.0.1:5000`

- [ ] **Step 5: Commit**

```bash
git init
git add requirements.txt app.py
git commit -m "chore: project setup with Flask skeleton"
```

---

### Task 2: Config — Credentials & Mock Data

**Files:**
- Create: `config.py`

- [ ] **Step 1: Create config.py with all mock data**

```python
# ── Credentials ─────────────────────────────────────────────
# To swap in DB/API auth later, replace USERS dict with an API call in app.py
USERS = {
    'admin': {'password': 'admin123', 'role': 'admin'},
    'user':  {'password': 'user123',  'role': 'user'},
}

# ── Mock Employees ───────────────────────────────────────────
EMPLOYEES = [
    {'id': 'EMP001', 'name': 'Arjun Kumar',   'department': 'Engineering'},
    {'id': 'EMP002', 'name': 'Priya Sharma',  'department': 'HR'},
    {'id': 'EMP003', 'name': 'Ravi Patel',    'department': 'Finance'},
    {'id': 'EMP004', 'name': 'Sneha Reddy',   'department': 'Engineering'},
    {'id': 'EMP005', 'name': 'Kiran Nair',    'department': 'Operations'},
    {'id': 'EMP006', 'name': 'Divya Menon',   'department': 'Marketing'},
    {'id': 'EMP007', 'name': 'Suresh Iyer',   'department': 'Engineering'},
    {'id': 'EMP008', 'name': 'Ananya Singh',  'department': 'HR'},
    {'id': 'EMP009', 'name': 'Vikram Rao',    'department': 'Finance'},
    {'id': 'EMP010', 'name': 'Meera Pillai',  'department': 'Operations'},
]

STATUSES = ['Present', 'Present', 'Present', 'Late', 'Absent']  # weighted

def generate_attendance(days=1):
    """Generate mock attendance records. Replace this function body with API call later."""
    import random, datetime
    records = []
    today = datetime.date.today()
    for d in range(days):
        date = today - datetime.timedelta(days=d)
        for emp in EMPLOYEES:
            status = random.choice(STATUSES)
            entry = None
            if status == 'Present':
                entry = f"{random.randint(8,9):02d}:{random.randint(0,59):02d} AM"
            elif status == 'Late':
                entry = f"{random.randint(10,11):02d}:{random.randint(0,59):02d} AM"
            records.append({
                'employee_id': emp['id'],
                'name': emp['name'],
                'department': emp['department'],
                'date': date.strftime('%Y-%m-%d'),
                'entry_time': entry or '—',
                'status': status,
            })
    return records
```

- [ ] **Step 2: Commit**

```bash
git add config.py
git commit -m "feat: mock employees and attendance config"
```

---

### Task 3: Flask API Routes

**Files:**
- Modify: `app.py`

- [ ] **Step 1: Add all API routes to app.py**

Replace the skeleton app.py content with:

```python
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
import config, random, datetime, base64

app = Flask(__name__)
app.secret_key = 'face_attend_secret_2026'
CORS(app)

# ── Page Routes ──────────────────────────────────────────────

@app.route('/')
def index():
    return redirect(url_for('login'))

@app.route('/login')
def login():
    return render_template('login.html')

@app.route('/admin')
def admin():
    if session.get('role') != 'admin':
        return redirect(url_for('login'))
    return render_template('admin.html', username=session.get('username'))

@app.route('/user')
def user():
    if session.get('role') != 'user':
        return redirect(url_for('login'))
    return render_template('user.html', username=session.get('username'))

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

# ── API Routes ───────────────────────────────────────────────

@app.route('/api/login', methods=['POST'])
def api_login():
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    user = config.USERS.get(username)
    if user and user['password'] == password:
        session['username'] = username
        session['role'] = user['role']
        return jsonify({'success': True, 'role': user['role']})
    return jsonify({'success': False, 'message': 'Invalid username or password'}), 401

@app.route('/api/employees', methods=['GET'])
def api_employees():
    return jsonify(config.EMPLOYEES)

@app.route('/api/attendance', methods=['GET'])
def api_attendance():
    filter_type = request.args.get('filter', 'daily')
    days = 7 if filter_type == 'weekly' else 1
    records = config.generate_attendance(days)
    return jsonify(records)

@app.route('/api/recognize', methods=['POST'])
def api_recognize():
    """
    Expects JSON: { "image": "<base64 string>" }
    Returns mock match. Replace body with real face recognition API call later.
    """
    data = request.get_json()
    if not data or 'image' not in data:
        return jsonify({'success': False, 'message': 'No image received'}), 400

    # Mock: randomly pick an employee as recognized
    emp = random.choice(config.EMPLOYEES)
    now = datetime.datetime.now()
    hour = now.hour
    minute = now.minute
    period = 'AM' if hour < 12 else 'PM'
    hour12 = hour if hour <= 12 else hour - 12
    if hour12 == 0:
        hour12 = 12
    entry_time = f"{hour12:02d}:{minute:02d} {period}"

    if hour < 9:
        status = 'Present'
    elif hour < 11:
        status = 'Late'
    else:
        status = 'Present'

    return jsonify({
        'success': True,
        'employee_id': emp['id'],
        'name': emp['name'],
        'department': emp['department'],
        'entry_time': entry_time,
        'status': status,
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
```

- [ ] **Step 2: Test API endpoints**

Run: `python app.py`

In a new terminal:
```bash
curl -X POST http://localhost:5000/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```
Expected: `{"role":"admin","success":true}`

```bash
curl http://localhost:5000/api/attendance?filter=daily
```
Expected: JSON array of 10 attendance records

- [ ] **Step 3: Commit**

```bash
git add app.py
git commit -m "feat: Flask API routes for login, employees, attendance, recognize"
```

---

### Task 4: Shared CSS Styles

**Files:**
- Create: `static/css/style.css`

- [ ] **Step 1: Create style.css**

```css
/* ── Reset & Base ── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Segoe UI', Arial, sans-serif; background: #f0f2f5; color: #222; min-height: 100vh; }

/* ── Variables ── */
:root {
  --navy: #1a237e;
  --navy-dark: #0d1757;
  --navy-light: #3949ab;
  --green: #00c853;
  --green-dark: #009624;
  --red: #d32f2f;
  --orange: #f57c00;
  --white: #ffffff;
  --gray-bg: #f0f2f5;
  --card-shadow: 0 4px 20px rgba(0,0,0,0.10);
}

/* ── Navbar ── */
.navbar {
  background: var(--navy);
  color: var(--white);
  padding: 0 2rem;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 8px rgba(0,0,0,0.2);
  position: sticky; top: 0; z-index: 100;
}
.navbar .brand { font-size: 1.25rem; font-weight: 700; letter-spacing: 0.5px; display: flex; align-items: center; gap: 0.5rem; }
.navbar .brand span { font-size: 1.5rem; }
.nav-user { display: flex; align-items: center; gap: 1rem; font-size: 0.9rem; }
.btn-logout {
  background: transparent; border: 1.5px solid rgba(255,255,255,0.5);
  color: var(--white); padding: 0.35rem 1rem; border-radius: 20px;
  cursor: pointer; font-size: 0.85rem; transition: all 0.2s;
}
.btn-logout:hover { background: rgba(255,255,255,0.15); border-color: var(--white); }

/* ── Cards ── */
.card {
  background: var(--white); border-radius: 12px;
  box-shadow: var(--card-shadow); padding: 1.5rem;
}

/* ── Buttons ── */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  padding: 0.65rem 1.5rem; border-radius: 8px; border: none;
  font-size: 0.95rem; font-weight: 600; cursor: pointer; transition: all 0.2s;
}
.btn-primary { background: var(--navy); color: var(--white); }
.btn-primary:hover { background: var(--navy-light); }
.btn-success { background: var(--green); color: var(--white); }
.btn-success:hover { background: var(--green-dark); }
.btn-outline { background: transparent; border: 2px solid var(--navy); color: var(--navy); }
.btn-outline.active, .btn-outline:hover { background: var(--navy); color: var(--white); }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }

/* ── Status Badges ── */
.badge {
  display: inline-block; padding: 0.25rem 0.75rem;
  border-radius: 20px; font-size: 0.8rem; font-weight: 600;
}
.badge-present { background: #e8f5e9; color: #2e7d32; }
.badge-late    { background: #fff3e0; color: #e65100; }
.badge-absent  { background: #ffebee; color: #c62828; }

/* ── Form Elements ── */
.form-group { margin-bottom: 1.25rem; }
.form-group label { display: block; margin-bottom: 0.4rem; font-weight: 600; font-size: 0.9rem; color: #444; }
.form-control {
  width: 100%; padding: 0.7rem 1rem; border: 1.5px solid #ddd;
  border-radius: 8px; font-size: 0.95rem; transition: border-color 0.2s;
  outline: none;
}
.form-control:focus { border-color: var(--navy); box-shadow: 0 0 0 3px rgba(26,35,126,0.1); }

/* ── Table ── */
.table-wrap { overflow-x: auto; border-radius: 8px; }
table { width: 100%; border-collapse: collapse; min-width: 600px; }
thead { background: var(--navy); color: var(--white); }
th { padding: 0.85rem 1rem; text-align: left; font-size: 0.85rem; font-weight: 600; letter-spacing: 0.3px; }
td { padding: 0.85rem 1rem; font-size: 0.9rem; border-bottom: 1px solid #f0f0f0; }
tr:last-child td { border-bottom: none; }
tbody tr:hover { background: #f8f9ff; }

/* ── Stats Row ── */
.stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
.stat-card { background: var(--white); border-radius: 12px; padding: 1.25rem 1.5rem; box-shadow: var(--card-shadow); display: flex; flex-direction: column; gap: 0.4rem; }
.stat-card .stat-label { font-size: 0.8rem; color: #666; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
.stat-card .stat-value { font-size: 2rem; font-weight: 700; color: var(--navy); }
.stat-card.present .stat-value { color: var(--green-dark); }
.stat-card.absent  .stat-value { color: var(--red); }
.stat-card.late    .stat-value { color: var(--orange); }

/* ── Spinner ── */
.spinner {
  width: 36px; height: 36px; border: 4px solid #e0e0e0;
  border-top-color: var(--navy); border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Alert ── */
.alert { padding: 0.75rem 1rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 1rem; }
.alert-error   { background: #ffebee; color: #c62828; border: 1px solid #ef9a9a; }
.alert-success { background: #e8f5e9; color: #2e7d32; border: 1px solid #a5d6a7; }

/* ── Responsive ── */
@media (max-width: 600px) {
  .navbar { padding: 0 1rem; }
  .navbar .brand { font-size: 1rem; }
  .stat-card .stat-value { font-size: 1.5rem; }
}
```

- [ ] **Step 2: Commit**

```bash
git add static/css/style.css
git commit -m "feat: shared responsive CSS theme"
```

---

### Task 5: Login Page

**Files:**
- Create: `templates/login.html`
- Create: `static/js/login.js`

- [ ] **Step 1: Create templates/login.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Face Attendance — Login</title>
  <link rel="stylesheet" href="/static/css/style.css">
  <style>
    body { display: flex; align-items: center; justify-content: center; min-height: 100vh; background: linear-gradient(135deg, #1a237e 0%, #3949ab 100%); }
    .login-wrap { width: 100%; max-width: 420px; padding: 1rem; }
    .login-card { background: #fff; border-radius: 16px; padding: 2.5rem 2rem; box-shadow: 0 8px 40px rgba(0,0,0,0.25); }
    .login-header { text-align: center; margin-bottom: 2rem; }
    .login-icon { font-size: 3rem; margin-bottom: 0.5rem; }
    .login-header h1 { font-size: 1.4rem; color: var(--navy); font-weight: 700; }
    .login-header p  { font-size: 0.85rem; color: #666; margin-top: 0.25rem; }
    .btn-login { width: 100%; padding: 0.8rem; font-size: 1rem; margin-top: 0.5rem; border-radius: 8px; }
    .divider { text-align: center; color: #aaa; font-size: 0.8rem; margin: 1rem 0; }
    .hint-box { background: #f5f5f5; border-radius: 8px; padding: 0.75rem 1rem; font-size: 0.8rem; color: #555; }
    .hint-box strong { color: var(--navy); }
  </style>
</head>
<body>
  <div class="login-wrap">
    <div class="login-card">
      <div class="login-header">
        <div class="login-icon">&#128247;</div>
        <h1>Face Attendance System</h1>
        <p>Sign in to continue</p>
      </div>
      <div id="alert-box"></div>
      <form id="login-form">
        <div class="form-group">
          <label for="username">Username</label>
          <input type="text" id="username" class="form-control" placeholder="Enter username" autocomplete="username" required>
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" class="form-control" placeholder="Enter password" autocomplete="current-password" required>
        </div>
        <button type="submit" class="btn btn-primary btn-login" id="login-btn">
          Sign In
        </button>
      </form>
      <div class="divider">— Demo Credentials —</div>
      <div class="hint-box">
        <strong>Admin:</strong> admin / admin123<br>
        <strong>User:</strong> user / user123
      </div>
    </div>
  </div>
  <script src="/static/js/login.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create static/js/login.js**

```javascript
const form = document.getElementById('login-form');
const alertBox = document.getElementById('alert-box');
const loginBtn = document.getElementById('login-btn');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();
  alertBox.innerHTML = '';
  loginBtn.disabled = true;
  loginBtn.textContent = 'Signing in...';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (data.success) {
      window.location.href = data.role === 'admin' ? '/admin' : '/user';
    } else {
      showAlert(data.message || 'Invalid credentials');
      loginBtn.disabled = false;
      loginBtn.textContent = 'Sign In';
    }
  } catch {
    showAlert('Server error. Make sure Flask is running.');
    loginBtn.disabled = false;
    loginBtn.textContent = 'Sign In';
  }
});

function showAlert(msg) {
  alertBox.innerHTML = `<div class="alert alert-error">${msg}</div>`;
}
```

- [ ] **Step 3: Test login in browser**

Open `http://localhost:5000/login`
- Enter `admin` / `admin123` → should redirect to `/admin`
- Enter `user` / `user123` → should redirect to `/user`
- Enter wrong credentials → should show red error alert

- [ ] **Step 4: Commit**

```bash
git add templates/login.html static/js/login.js
git commit -m "feat: login page with credential validation and redirect"
```

---

### Task 6: Admin Dashboard

**Files:**
- Create: `templates/admin.html`
- Create: `static/js/admin.js`

- [ ] **Step 1: Create templates/admin.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Dashboard — Face Attendance</title>
  <link rel="stylesheet" href="/static/css/style.css">
  <style>
    .main { max-width: 1100px; margin: 2rem auto; padding: 0 1rem; }
    .page-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem; }
    .page-header h2 { font-size: 1.3rem; color: var(--navy); font-weight: 700; }
    .controls { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .search-box { padding: 0.55rem 1rem; border: 1.5px solid #ddd; border-radius: 8px; font-size: 0.9rem; outline: none; min-width: 200px; }
    .search-box:focus { border-color: var(--navy); }
    .toggle-group { display: flex; gap: 0; border: 2px solid var(--navy); border-radius: 8px; overflow: hidden; }
    .toggle-group .btn { border-radius: 0; border: none; padding: 0.5rem 1.25rem; font-size: 0.85rem; }
    .table-card { background: var(--white); border-radius: 12px; box-shadow: var(--card-shadow); overflow: hidden; }
    .table-toolbar { padding: 1rem 1.25rem; border-bottom: 1px solid #f0f0f0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; }
    .record-count { font-size: 0.85rem; color: #666; }
    .loading-row td { text-align: center; padding: 2rem; color: #888; }
    .no-data { text-align: center; padding: 2rem; color: #aaa; font-size: 0.9rem; }
  </style>
</head>
<body>
  <nav class="navbar">
    <div class="brand"><span>&#128247;</span> Face Attendance</div>
    <div class="nav-user">
      <span>&#128100; {{ username }}</span>
      <a href="/logout"><button class="btn-logout">Logout</button></a>
    </div>
  </nav>

  <div class="main">
    <div class="stats-grid" id="stats-grid">
      <div class="stat-card"><div class="stat-label">Total Employees</div><div class="stat-value" id="stat-total">—</div></div>
      <div class="stat-card present"><div class="stat-label">Present</div><div class="stat-value" id="stat-present">—</div></div>
      <div class="stat-card absent"><div class="stat-label">Absent</div><div class="stat-value" id="stat-absent">—</div></div>
      <div class="stat-card late"><div class="stat-label">Late</div><div class="stat-value" id="stat-late">—</div></div>
    </div>

    <div class="page-header">
      <h2>Attendance Records</h2>
      <div class="controls">
        <input type="text" class="search-box" id="search-box" placeholder="&#128269; Search name or dept...">
        <div class="toggle-group">
          <button class="btn btn-outline active" id="btn-daily" onclick="setFilter('daily')">Daily</button>
          <button class="btn btn-outline" id="btn-weekly" onclick="setFilter('weekly')">Weekly</button>
        </div>
      </div>
    </div>

    <div class="table-card">
      <div class="table-toolbar">
        <span class="record-count" id="record-count">Loading...</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Emp ID</th>
              <th>Name</th>
              <th>Department</th>
              <th>Date</th>
              <th>Entry Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="attendance-body">
            <tr class="loading-row"><td colspan="6"><div class="spinner" style="margin:auto"></div></td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
  <script src="/static/js/admin.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create static/js/admin.js**

```javascript
let currentFilter = 'daily';
let allRecords = [];

async function loadAttendance(filter) {
  const tbody = document.getElementById('attendance-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="6"><div class="spinner" style="margin:auto"></div></td></tr>';
  document.getElementById('record-count').textContent = 'Loading...';

  try {
    const res = await fetch(`/api/attendance?filter=${filter}`);
    allRecords = await res.json();
    renderTable(allRecords);
    updateStats(allRecords);
  } catch {
    tbody.innerHTML = '<tr><td colspan="6" class="no-data">Failed to load data. Check Flask server.</td></tr>';
  }
}

function renderTable(records) {
  const tbody = document.getElementById('attendance-body');
  if (!records.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="no-data">No records found.</td></tr>';
    document.getElementById('record-count').textContent = '0 records';
    return;
  }
  tbody.innerHTML = records.map(r => `
    <tr>
      <td><strong>${r.employee_id}</strong></td>
      <td>${r.name}</td>
      <td>${r.department}</td>
      <td>${r.date}</td>
      <td>${r.entry_time}</td>
      <td><span class="badge badge-${r.status.toLowerCase()}">${r.status}</span></td>
    </tr>
  `).join('');
  document.getElementById('record-count').textContent = `${records.length} record${records.length !== 1 ? 's' : ''}`;
}

function updateStats(records) {
  const today = new Date().toISOString().split('T')[0];
  const todayRecs = records.filter(r => r.date === today);
  const base = todayRecs.length ? todayRecs : records;
  document.getElementById('stat-total').textContent   = 10;
  document.getElementById('stat-present').textContent = base.filter(r => r.status === 'Present').length;
  document.getElementById('stat-absent').textContent  = base.filter(r => r.status === 'Absent').length;
  document.getElementById('stat-late').textContent    = base.filter(r => r.status === 'Late').length;
}

function setFilter(filter) {
  currentFilter = filter;
  document.getElementById('btn-daily').classList.toggle('active', filter === 'daily');
  document.getElementById('btn-weekly').classList.toggle('active', filter === 'weekly');
  loadAttendance(filter);
}

document.getElementById('search-box').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  const filtered = allRecords.filter(r =>
    r.name.toLowerCase().includes(q) || r.department.toLowerCase().includes(q) || r.employee_id.toLowerCase().includes(q)
  );
  renderTable(filtered);
});

loadAttendance('daily');
```

- [ ] **Step 3: Test admin dashboard**

Open `http://localhost:5000/login`, login as admin.
- Stats row should show numbers
- Table should show 10 rows (daily) or 70 rows (weekly)
- Search "Engineering" should filter rows
- Toggle Weekly/Daily should reload table

- [ ] **Step 4: Commit**

```bash
git add templates/admin.html static/js/admin.js
git commit -m "feat: admin dashboard with stats, attendance table, search and filter"
```

---

### Task 7: User Camera Attendance Page

**Files:**
- Create: `templates/user.html`
- Create: `static/js/user.js`

- [ ] **Step 1: Create templates/user.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mark Attendance — Face Attendance</title>
  <link rel="stylesheet" href="/static/css/style.css">
  <style>
    .main { max-width: 600px; margin: 2rem auto; padding: 0 1rem; }
    .camera-card { background: var(--white); border-radius: 16px; box-shadow: var(--card-shadow); overflow: hidden; }
    .camera-header { background: var(--navy); color: var(--white); padding: 1rem 1.5rem; }
    .camera-header h2 { font-size: 1.1rem; font-weight: 700; }
    .camera-header p  { font-size: 0.8rem; opacity: 0.75; margin-top: 0.2rem; }
    .camera-body { padding: 1.5rem; }
    #video {
      width: 100%; border-radius: 10px; background: #111;
      display: block; max-height: 360px; object-fit: cover;
    }
    canvas { display: none; }
    .camera-actions { display: flex; gap: 1rem; margin-top: 1.25rem; justify-content: center; }
    .btn-capture { padding: 0.75rem 2rem; font-size: 1rem; border-radius: 50px; }
    #result-card { margin-top: 1.5rem; display: none; }
    .result-inner { display: grid; grid-template-columns: auto 1fr; gap: 0.5rem 1rem; align-items: center; }
    .result-avatar { width: 64px; height: 64px; background: linear-gradient(135deg, var(--navy), var(--navy-light)); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.75rem; color: white; grid-row: span 4; }
    .result-label { font-size: 0.75rem; color: #888; font-weight: 600; text-transform: uppercase; }
    .result-value { font-size: 0.95rem; font-weight: 600; color: #222; }
    .spinner-wrap { display: flex; flex-direction: column; align-items: center; gap: 1rem; padding: 1.5rem; color: #666; font-size: 0.9rem; }
    .cam-status { font-size: 0.8rem; color: #888; text-align: center; margin-top: 0.5rem; }
    #error-card { margin-top: 1.5rem; display: none; }
  </style>
</head>
<body>
  <nav class="navbar">
    <div class="brand"><span>&#128247;</span> Face Attendance</div>
    <div class="nav-user">
      <span>&#128100; {{ username }}</span>
      <a href="/logout"><button class="btn-logout">Logout</button></a>
    </div>
  </nav>

  <div class="main">
    <div class="camera-card">
      <div class="camera-header">
        <h2>&#128247; Mark Your Attendance</h2>
        <p>Position your face in the camera and click Capture</p>
      </div>
      <div class="camera-body">
        <video id="video" autoplay playsinline muted></video>
        <canvas id="canvas"></canvas>
        <p class="cam-status" id="cam-status">Starting camera...</p>

        <div class="camera-actions">
          <button class="btn btn-success btn-capture" id="capture-btn" disabled>
            &#128247; Capture & Submit
          </button>
        </div>

        <div id="loading-wrap" style="display:none">
          <div class="spinner-wrap">
            <div class="spinner"></div>
            <span>Recognizing face...</span>
          </div>
        </div>

        <div class="card" id="result-card">
          <div class="result-inner">
            <div class="result-avatar">&#128100;</div>
            <div class="result-label">Employee ID</div>
            <div class="result-value" id="res-id">—</div>
            <div class="result-label">Name</div>
            <div class="result-value" id="res-name">—</div>
            <div class="result-label">Department</div>
            <div class="result-value" id="res-dept">—</div>
            <div class="result-label">Entry Time</div>
            <div class="result-value" id="res-time">—</div>
            <div class="result-label">Status</div>
            <div class="result-value" id="res-status">—</div>
          </div>
        </div>

        <div id="error-card">
          <div class="alert alert-error" id="error-msg"></div>
        </div>
      </div>
    </div>
  </div>
  <script src="/static/js/user.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create static/js/user.js**

```javascript
const video      = document.getElementById('video');
const canvas     = document.getElementById('canvas');
const captureBtn = document.getElementById('capture-btn');
const camStatus  = document.getElementById('cam-status');
const loadingWrap = document.getElementById('loading-wrap');
const resultCard  = document.getElementById('result-card');
const errorCard   = document.getElementById('error-card');
const errorMsg    = document.getElementById('error-msg');

// ── Start Camera ──────────────────────────────────────────────
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    video.srcObject = stream;
    video.onloadedmetadata = () => {
      camStatus.textContent = 'Camera ready. Position your face and click Capture.';
      captureBtn.disabled = false;
    };
  } catch (err) {
    camStatus.textContent = 'Camera access denied. Please allow camera permission.';
    camStatus.style.color = '#c62828';
  }
}

// ── Capture & Submit ─────────────────────────────────────────
captureBtn.addEventListener('click', async () => {
  captureBtn.disabled = true;
  resultCard.style.display = 'none';
  errorCard.style.display  = 'none';
  loadingWrap.style.display = 'block';

  // Draw current video frame to canvas and get base64
  canvas.width  = video.videoWidth  || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const imageBase64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

  try {
    const res = await fetch('/api/recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageBase64 }),
    });
    const data = await res.json();
    loadingWrap.style.display = 'none';

    if (data.success) {
      document.getElementById('res-id').textContent   = data.employee_id;
      document.getElementById('res-name').textContent = data.name;
      document.getElementById('res-dept').textContent = data.department;
      document.getElementById('res-time').textContent = data.entry_time;
      const statusEl = document.getElementById('res-status');
      statusEl.innerHTML = `<span class="badge badge-${data.status.toLowerCase()}">${data.status}</span>`;
      resultCard.style.display = 'block';
    } else {
      showError(data.message || 'Face not recognized. Please try again.');
    }
  } catch {
    loadingWrap.style.display = 'none';
    showError('Server error. Please try again.');
  }

  captureBtn.disabled = false;
});

function showError(msg) {
  errorMsg.textContent = msg;
  errorCard.style.display = 'block';
}

startCamera();
```

- [ ] **Step 3: Test user attendance page**

Open `http://localhost:5000/login`, login as `user` / `user123`.
- Camera should start automatically
- "Capture & Submit" button should be disabled until camera loads
- Click capture → spinner shows → result card appears with employee name, ID, time, status badge
- Badge color: green=Present, orange=Late, red=Absent

- [ ] **Step 4: Commit**

```bash
git add templates/user.html static/js/user.js
git commit -m "feat: user camera attendance page with face capture and result display"
```

---

### Task 8: Final Integration Test

- [ ] **Step 1: Run full app**

```bash
python app.py
```

Open `http://localhost:5000`

- [ ] **Step 2: Test all flows**

| Flow | Expected |
|------|----------|
| Visit `/` | Redirects to `/login` |
| Login as admin | Redirects to `/admin`, sees dashboard |
| Login as user  | Redirects to `/user`, sees camera |
| Visit `/admin` without login | Redirects to `/login` |
| Admin: toggle Weekly | Table shows 70 rows |
| Admin: search "HR" | Filters to HR employees only |
| User: capture | Spinner → result card |
| Logout | Returns to login page |

- [ ] **Step 3: Final commit**

```bash
git add .
git commit -m "feat: face recognition attendance system complete — Flask + HTML/CSS/JS"
```
