# config.py (frontend — same folder as app.py)

# ── Admin login screen credentials ──
ADMIN_ID       = 'admin'
ADMIN_PASSWORD = 'Admin@1234'

# ── Admin backend DB credentials (to get JWT token) ──
ADMIN_BACKEND_ID       = 'EMP000'        # ← your admin's employee_id in DB
ADMIN_BACKEND_PASSWORD = 'adm@123'  # ← that employee's DB password

# ── Mock employees (fallback if backend unreachable) ──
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