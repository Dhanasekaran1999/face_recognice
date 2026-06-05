from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
import config, random, datetime

app = Flask(__name__)
app.secret_key = 'face_attend_secret_2026'
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_SECURE']   = False  # False for localhost http
app.config['SESSION_PERMANENT']       = False  # ← session dies when browser closes
CORS(app)

def get_auth_headers():
    auth_header = request.headers.get('Authorization')
    if auth_header:
        return {'Authorization': auth_header}
    token = session.get('token')
    return {'Authorization': f'Bearer {token}'} if token else {}

@app.route('/')
def index():
    return redirect(url_for('login'))

@app.route('/login')
def login():
    return render_template('login.html')

@app.route('/admin')
def admin():
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))
    return render_template('admin.html', username=session.get('username'))


@app.route('/attendance')
def attendance():
    return render_template('user.html', username='Guest')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

@app.route('/api/login', methods=['POST'])
def api_login():
    import requests as req_lib

    data        = request.get_json()
    employee_id = data.get('username', '').strip()
    password    = data.get('password', '').strip()

    # ── Step 1: Check hardcoded admin credentials ──
    if employee_id != config.ADMIN_ID or password != config.ADMIN_PASSWORD:
        return jsonify({
            'success': False,
            'message': 'Invalid username or password'
        }), 401

    # ── Step 2: Get JWT token from backend using real admin DB account ──
    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/api/login',
            data={
                'employee_id': config.ADMIN_BACKEND_ID,
                'password':    config.ADMIN_BACKEND_PASSWORD
            },
            timeout=10
        )
        body = resp.json()
    except req_lib.exceptions.ConnectionError:
        return jsonify({'success': False, 'message': 'Backend server not reachable'}), 503
    except Exception as e:
        return jsonify({'success': False, 'message': f'Backend error: {str(e)}'}), 500

    if not body.get('success'):
        return jsonify({
            'success': False,
            'message': 'Backend admin account not configured correctly. Contact support.'
        }), 500

    # ── Step 3: Save session ──
    session['username']    = 'Admin'
    session['employee_id'] = body.get('employee_id', config.ADMIN_BACKEND_ID)
    session['role']        = 'admin'
    session['token']       = body.get('token', '')
    session['admin_logged_in'] = True


    return jsonify({
        'success':     True,
        'role':        'admin',
        'name':        'Admin',
        'employee_id': session['employee_id'],
        'token':       session['token'],
    })

@app.route('/api/employees', methods=['GET'])
def api_employees():
    import requests as req_lib
    try:
        resp = req_lib.get('http://103.73.190.182:8080/admin/employees/all', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/employees', methods=['POST'])
def api_add_employee():
    """
    Receives multipart/form-data from frontend and forwards to backend API.
    Fields: requester_id, employee_id, name, email, designation, department, phone, user_type, password, face_image (file)
    Backend URL: http://localhost:9000/admin/create-employee-with-face
    """
    import requests as req_lib

    form_fields = {
        'requester_id': request.form.get('requester_id', ''),
        'employee_id':  request.form.get('employee_id', ''),
        'name':         request.form.get('name', ''),
        'email':        request.form.get('email', ''),
        'designation':  request.form.get('designation', ''),
        'department':   request.form.get('department', ''),
        'phone':        request.form.get('phone', ''),
        'user_type':    request.form.get('user_type', ''),
        'password':     request.form.get('password', ''),
    }

    files = {}
    if 'face_image' in request.files:
        f = request.files['face_image']
        files['face_image'] = (f.filename or 'face.jpg', f.read(), f.content_type or 'image/jpeg')

    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/admin/create-employee-with-face',
            data=form_fields,
            files=files,
            headers=get_auth_headers(),
            timeout=10
        )
        # Normalize response to always include 'success' key
        try:
            body = resp.json()
        except Exception:
            body = {'message': resp.text}
        body.setdefault('success', resp.status_code < 300)
        return jsonify(body), resp.status_code

    except req_lib.exceptions.ConnectionError:
        # Backend not running — fall back to mock so UI still works during development
        emp_id = form_fields['employee_id']
        if emp_id and not any(e['id'] == emp_id for e in config.EMPLOYEES):
            config.EMPLOYEES.append({
                'id': emp_id,
                'name': form_fields['name'],
                'department': form_fields['department'],
            })
        return jsonify({'success': True, 'message': 'Employee added (mock — backend at 103.73.190.182:8080 not reachable)'})

@app.route('/api/employees/<emp_id>', methods=['PUT'])
def api_edit_employee(emp_id):
    import requests as req_lib
    form_fields = {
        'name': request.form.get('name', ''),
        'designation': request.form.get('designation', ''),
        'phone': request.form.get('phone', ''),
        'active': request.form.get('active', 'true'),
    }
    
    if 'user_type' in request.form:
        form_fields['user_type'] = request.form.get('user_type')

    files = {}
    if 'face_image' in request.files:
        f = request.files['face_image']
        files['face_image'] = (f.filename or 'face.jpg', f.read(), f.content_type or 'image/jpeg')

    try:
        if files:
            resp = req_lib.put(f'http://103.73.190.182:8080/admin/employees/{emp_id}/edit', data=form_fields, files=files, headers=get_auth_headers(), timeout=15)
        else:
            resp = req_lib.put(f'http://103.73.190.182:8080/admin/employees/{emp_id}/edit', data=form_fields, headers=get_auth_headers(), timeout=10)
            
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/employees/<emp_id>', methods=['DELETE'])
def api_delete_employee(emp_id):
    import requests as req_lib
    try:
        resp = req_lib.delete(f'http://103.73.190.182:8080/admin/employees/{emp_id}', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/employees/password', methods=['POST'])
def api_change_password():
    import requests as req_lib
    employee_id = request.form.get('employee_id', '')
    new_password = request.form.get('new_password', '')
    requester_id = session.get('employee_id', '')

    data = {
        'requester_id': requester_id,
        'employee_id': employee_id,
        'new_password': new_password
    }

    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/admin/change-password',
            data=data,
            headers=get_auth_headers(),
            timeout=10
        )
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/face-login', methods=['POST'])
def api_face_login():
    """
    Receives multipart/form-data: latitude, longitude, face_image (file)
    Forwards to backend: http://103.73.190.182:8080/api/face-login
    """
    import requests as req_lib

    form_fields = {
        'latitude':  request.form.get('latitude', ''),
        'longitude': request.form.get('longitude', ''),
        'logged_in_employee_id': request.form.get('logged_in_employee_id', '')
    }

    files = {}
    if 'face_image' in request.files:
        f = request.files['face_image']
        files['face_image'] = (f.filename or 'face.jpg', f.read(), f.content_type or 'image/jpeg')

    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/api/face-login',
            data=form_fields,
            files=files,
            headers=get_auth_headers(),
            timeout=15
        )
        try:
            body = resp.json()
        except Exception:
            body = {'message': resp.text}

        status_code = resp.status_code
        if status_code == 401:
            msg = body.get('message', '').lower()
            # Downgrade 401 to 400 if it's a face/person mismatch (not a token expiry)
            if 'token' not in msg and 'expir' not in msg and 'signature' not in msg:
                status_code = 400

        body.setdefault('success', status_code < 300)
        return jsonify(body), status_code

    except req_lib.exceptions.ConnectionError:
        return jsonify({'success': False, 'message': 'Backend server not reachable'}), 503
    except Exception as e:
        return jsonify({'success': False, 'message': f'Face login error: {str(e)}'}), 500

@app.route('/api/attendance', methods=['GET'])
def api_attendance():
    import requests as req_lib
    try:
        resp = req_lib.get('http://103.73.190.182:8080/admin/attendance/live', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/attendance/filter', methods=['POST'])
def api_attendance_filter():
    import requests as req_lib
    form_fields = {
        'from_date': request.form.get('from_date', ''),
        'to_date': request.form.get('to_date', ''),
    }
    if request.form.get('employee_id'):
        form_fields['employee_id'] = request.form.get('employee_id')

    try:
        resp = req_lib.post('http://103.73.190.182:8080/admin/attendance/filter', data=form_fields, headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/attendance/monthly-sheet', methods=['POST'])
def api_attendance_monthly():
    import requests as req_lib
    month = request.form.get('month')
    year  = request.form.get('year')
    data = {}
    if month: data['month'] = month
    if year:  data['year']  = year
    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/admin/attendance/monthly-sheet',
            data=data,
            headers=get_auth_headers(),
            timeout=15
        )
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/attendance/monthly-sheet/export', methods=['POST'])
def api_attendance_monthly_export():
    import requests as req_lib
    month = request.form.get('month')
    year  = request.form.get('year')
    data  = {}
    if month: data['month'] = month
    if year:  data['year']  = year
    try:
        resp = req_lib.post(
            'http://103.73.190.182:8080/admin/attendance/monthly-sheet/export',
            data=data,
            headers=get_auth_headers(),
            timeout=30
        )
        from flask import Response
        return Response(
            resp.content,
            status=resp.status_code,
            content_type=resp.headers.get('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            headers={
                'Content-Disposition': resp.headers.get('Content-Disposition', 'attachment; filename="attendance.xlsx"')
            }
        )
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/locations/<emp_id>', methods=['GET'])
def api_get_locations(emp_id):
    import requests as req_lib
    try:
        resp = req_lib.get(f'http://103.73.190.182:8080/admin/locations/{emp_id}', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/locations/add', methods=['POST'])
def api_add_location():
    import requests as req_lib
    form_fields = {
        'employee_id':   request.form.get('employee_id', ''),
        'location_type': request.form.get('location_type', ''),
        'location_name': request.form.get('location_name', ''),
        'latitude':      request.form.get('latitude', ''),
        'longitude':     request.form.get('longitude', ''),
        'radius_meters': request.form.get('radius_meters', ''),
        'address':       request.form.get('address', ''),
    }
    try:
        resp = req_lib.post('http://103.73.190.182:8080/admin/locations/add', data=form_fields, headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/locations/<int:loc_id>/edit', methods=['PUT'])
def api_edit_location(loc_id):
    import requests as req_lib
    form_fields = {
        'location_name': request.form.get('location_name', ''),
        'latitude':      request.form.get('latitude', ''),
        'longitude':     request.form.get('longitude', ''),
        'radius_meters': request.form.get('radius_meters', ''),
    }
    try:
        resp = req_lib.put(f'http://103.73.190.182:8080/admin/locations/{loc_id}/edit', data=form_fields, headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/locations/<int:loc_id>/delete', methods=['DELETE'])
def api_delete_location(loc_id):
    import requests as req_lib
    try:
        resp = req_lib.delete(f'http://103.73.190.182:8080/admin/locations/{loc_id}', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/holidays', methods=['GET'])
def api_get_holidays():
    import requests as req_lib
    try:
        resp = req_lib.get('http://103.73.190.182:8080/admin/holidays', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/holidays/add', methods=['POST'])
def api_add_holiday():
    import requests as req_lib
    form_fields = {
        'holiday_date': request.form.get('holiday_date', ''),
        'holiday_name': request.form.get('holiday_name', ''),
    }
    try:
        resp = req_lib.post('http://103.73.190.182:8080/admin/holidays/add', data=form_fields, headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/holidays/<int:hol_id>', methods=['PUT'])
def api_edit_holiday(hol_id):
    import requests as req_lib
    form_fields = {}
    if request.form.get('holiday_date'):
        form_fields['holiday_date'] = request.form.get('holiday_date')
    if request.form.get('holiday_name'):
        form_fields['holiday_name'] = request.form.get('holiday_name')
    try:
        resp = req_lib.put(f'http://103.73.190.182:8080/admin/holidays/{hol_id}', data=form_fields, headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/holidays/<int:hol_id>', methods=['DELETE'])
def api_delete_holiday(hol_id):
    import requests as req_lib
    try:
        resp = req_lib.delete(f'http://103.73.190.182:8080/admin/holidays/{hol_id}', headers=get_auth_headers(), timeout=10)
        return jsonify(resp.json()), resp.status_code
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/recognize', methods=['POST'])
def api_recognize():
    """
    Expects JSON: { "image": "<base64 string>" }
    Returns mock match. Replace body with real face recognition API call later.
    """
    data = request.get_json()
    if not data or 'image' not in data:
        return jsonify({'success': False, 'message': 'No image received'}), 400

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
        status = 'Absent'

    return jsonify({
        'success': True,
        'employee_id': emp['id'],
        'name': emp['name'],
        'department': emp['department'],
        'entry_time': entry_time,
        'status': status,
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5001)