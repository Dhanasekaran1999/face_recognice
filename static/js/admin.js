let currentFilter = 'daily';
let allRecords = [];

// ── Global Fetch Interceptor for 401 Unauthorized ────────────────
const originalFetch = window.fetch;
window.fetch = async function (...args) {
  const response = await originalFetch.apply(this, args);
  if (response.status === 401) {
    let isTokenError = true;
    try {
      const clone = response.clone();
      const data = await clone.json();
      const msg = (data.message || '').toLowerCase();
      if (msg.includes('unauthorized') || msg.includes('face') || msg.includes('recognize')) {
        isTokenError = false;
      }
      if (!msg.includes('token') && !msg.includes('expir') && !msg.includes('invalid')) {
        isTokenError = false;
      }
    } catch (e) { }

    if (isTokenError) {
      const modal = document.getElementById('confirm-modal');
      if (modal) {
        document.getElementById('confirm-message').textContent = "Token expired please login again";
        document.getElementById('confirm-btn-cancel').style.display = 'none';
        const yesBtn = document.getElementById('confirm-btn-yes');
        yesBtn.textContent = 'Login';
        yesBtn.onclick = () => window.location.href = '/logout';
        document.getElementById('confirm-btn-close').onclick = () => window.location.href = '/logout';
        modal.classList.add('open');
      } else {
        alert("Token expired please login again");
        window.location.href = '/logout';
      }
    }
  }
  return response;
};

// ── Sidebar Toggle ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('admin-sidebar');
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }
  if (sidebar) sidebar.classList.add('open');
  openGroupForTab('attendance');
});

// ── Navigation Tabs ───────────────────────────────────────────
function switchTab(tabId) {
  openGroupForTab(tabId);
  document.getElementById('tab-attendance').classList.toggle('active', tabId === 'attendance');
  document.getElementById('tab-employee').classList.toggle('active', tabId === 'employee');
  document.getElementById('tab-location').classList.toggle('active', tabId === 'location');
  document.getElementById('tab-holiday') && document.getElementById('tab-holiday').classList.toggle('active', tabId === 'holiday');
  const tabMonthly = document.getElementById('tab-monthly');
  if (tabMonthly) tabMonthly.classList.toggle('active', tabId === 'monthly');
  const tabSettings = document.getElementById('tab-settings');
  if (tabSettings) tabSettings.classList.toggle('active', tabId === 'settings');

  document.getElementById('view-attendance').style.display = tabId === 'attendance' ? 'block' : 'none';
  document.getElementById('view-employee').style.display = tabId === 'employee' ? 'block' : 'none';
  document.getElementById('view-location').style.display = tabId === 'location' ? 'block' : 'none';
  document.getElementById('view-holiday') && (document.getElementById('view-holiday').style.display = tabId === 'holiday' ? 'block' : 'none');
  const viewMonthly = document.getElementById('view-monthly');
  if (viewMonthly) viewMonthly.style.display = tabId === 'monthly' ? 'block' : 'none';
  const viewSettings = document.getElementById('view-settings');
  if (viewSettings) viewSettings.style.display = tabId === 'settings' ? 'block' : 'none';

  if (tabId === 'location') loadLocEmpList();
  if (tabId === 'holiday') loadHolidays();
  if (tabId === 'monthly' && !window.monthlySheetLoaded) {
    window.monthlySheetLoaded = true;
    initMonthlySheet();
  }
}
let modalStream = null;
let capturedPhotoBase64 = null;

// ── Toast Notifications ───────────────────────────────────────
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = type === 'success' ? `<i class="ph ph-check-circle"></i> ${message}` : `<i class="ph ph-x-circle"></i> ${message}`;
  container.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ── Attendance ────────────────────────────────────────────────
async function loadAttendance(filter) {
  const tbody = document.getElementById('attendance-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="7"><div class="spinner" style="margin:auto"></div></td></tr>';
  document.getElementById('record-count').textContent = 'Loading...';
  try {
    const res = await fetch(`/api/attendance?filter=${filter}`);
    const data = await res.json();
    if (data.success) {
      allRecords = data.attendance || [];
      allRecords.forEach(r => r.date = data.date);
      renderTable(allRecords);
      updateStats(data.summary);
    } else {
      tbody.innerHTML = '<tr><td colspan="7" class="no-data">Failed to load data. </div></tr>';
    }
  } catch {
    tbody.innerHTML = '<tr><td colspan="7" class="no-data">Failed to load data. </div></tr>';
  }
}

function renderTable(records) {
  const tbody = document.getElementById('attendance-body');
  if (!records.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="no-data">No records found. </div></tr>';
    document.getElementById('record-count').textContent = '0 records';
    return;
  }
  tbody.innerHTML = records.map(r => `
    <tr>
      <td>${escapeHtml(r.employee_id)}</div>
      <td>${escapeHtml(r.name)}</div>
      <td class="nowrap">${escapeHtml(r.date || '—')}</div>
      <td>${escapeHtml(r.check_in || '—')}</div>
      <td>${escapeHtml(r.check_out || '—')}</div>
      <td>${(r.hours_worked !== null && r.hours_worked !== undefined) ? r.hours_worked + 'h' : '—'}</div>
      <td>${escapeHtml(r.location_type || '—')}</div>
    </tr>
  `).join('');
  document.getElementById('record-count').textContent = `${records.length} record${records.length !== 1 ? 's' : ''}`;
}

function updateStats(summary) {
  if (!summary) return;
  document.getElementById('stat-total').textContent = summary.total_employees !== undefined ? summary.total_employees : '—';
  document.getElementById('stat-present').textContent = summary.present_today !== undefined ? summary.present_today : '—';
  document.getElementById('stat-absent').textContent = summary.absent_today !== undefined ? summary.absent_today : '—';
}

function setFilter(filter) {
  currentFilter = filter;
  document.getElementById('btn-daily').classList.toggle('active', filter === 'daily');
  const btnFilterToggle = document.getElementById('btn-filter-toggle');
  if (btnFilterToggle) btnFilterToggle.classList.toggle('active', filter === 'custom');
  const customInputs = document.getElementById('custom-filter-inputs');
  if (customInputs) customInputs.style.display = filter === 'custom' ? 'flex' : 'none';
  if (filter === 'daily') loadAttendance(filter);
}

function toggleCustomFilterView() {
  setFilter('custom');
}

async function applyCustomFilter() {
  const fromDate = document.getElementById('filter-from-date').value;
  const toDate = document.getElementById('filter-to-date').value;
  const empId = document.getElementById('filter-emp-id').value.trim();
  if (!fromDate || !toDate) {
    showToast('Both from_date and to_date are required (YYYY-MM-DD).', 'error');
    return;
  }
  setFilter('custom');
  const tbody = document.getElementById('attendance-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="7"><div class="spinner" style="margin:auto"></div> </div></tr>';
  document.getElementById('record-count').textContent = 'Loading...';
  try {
    const formData = new FormData();
    formData.append('from_date', fromDate);
    formData.append('to_date', toDate);
    if (empId) formData.append('employee_id', empId);
    const res = await fetch('/api/attendance/filter', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
      allRecords = data.records || [];
      renderTable(allRecords);
      const summary = {
        total_employees: data.summary ? data.summary.total_records : '—',
        present_today: data.summary ? data.summary.present : '—',
        absent_today: data.summary ? data.summary.late : '—'
      };
      updateStats(summary);
    } else {
      showToast(data.message || 'Failed to load filter data.', 'error');
      tbody.innerHTML = '<tr><td colspan="7" class="no-data">Failed to load data.</div></td>';
      document.getElementById('record-count').textContent = '0 records';
    }
  } catch (err) {
    showToast('Error applying filter', 'error');
    tbody.innerHTML = '<td><td colspan="7" class="no-data">Failed to load data.</div></tr>';
    document.getElementById('record-count').textContent = '0 records';
  }
}

document.getElementById('search-box').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  const filtered = allRecords.filter(r =>
    r.name.toLowerCase().includes(q) || r.department.toLowerCase().includes(q) || r.employee_id.toLowerCase().includes(q)
  );
  renderTable(filtered);
});

// ── Employee Management ───────────────────────────────────────
async function loadEmployees() {
  const tbody = document.getElementById('emp-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="4"><div class="spinner" style="margin:auto"></div> </div></tr>';
  try {
    const res = await fetch('/api/employees');
    const data = await res.json();
    if (data.employees) {
      const uniqueEmps = [];
      const seen = new Set();
      for (const e of data.employees) {
        if (!seen.has(e.employee_id)) {
          seen.add(e.employee_id);
          uniqueEmps.push(e);
        }
      }
      renderEmployees(uniqueEmps);
    } else {
      renderEmployees([]);
    }
  } catch {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">Failed to load employees.</div></tr>';
  }
}

function renderEmployees(employees) {
  const tbody = document.getElementById('emp-body');
  document.getElementById('emp-count').textContent = `${employees.length} employee${employees.length !== 1 ? 's' : ''}`;
  if (!employees.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">No employees found.</div></tr>';
    return;
  }
  tbody.innerHTML = employees.map(e => `
    <tr>
      <td>${escapeHtml(e.employee_id)}</div>
      <td>${escapeHtml(e.name)}</div>
      <td>${escapeHtml(e.designation || '—')}</div>
      <td style="display:flex;gap:0.5rem;">
        <button class="btn-edit" title="Edit" onclick='openModal("edit", ${JSON.stringify(e)})'><i class="ph ph-pencil-simple"></i></button>
        <button class="btn-edit" title="Password" style="background:var(--orange);" onclick='openPwdModal("${e.employee_id}")'><i class="ph ph-key"></i></button>
        <button class="btn-edit" title="Delete" style="background:var(--red);" onclick='deleteEmployee("${e.employee_id}")'><i class="ph ph-trash"></i></button>
      </div>
    </tr>
  `).join('');
}

async function deleteEmployee(empId) {
  const confirmed = await showAppConfirm(`Are you sure you want to permanently delete employee ${empId}?`);
  if (!confirmed) return;
  try {
    const res = await fetch(`/api/employees/${empId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Successfully deleted employee', 'success');
      loadEmployees();
    } else {
      showToast(data.message || 'Failed to delete', 'error');
    }
  } catch (err) {
    showToast('Error deleting employee', 'error');
  }
}

// ── Password Modal ────────────────────────────────────────────
function openPwdModal(empId) {
  document.getElementById('pwd-emp-id').value = empId;
  document.getElementById('f-new-password').value = '';
  document.getElementById('pwd-modal-alert').innerHTML = '';
  document.getElementById('pwd-modal').classList.add('open');
}

function closePwdModal() {
  document.getElementById('pwd-modal').classList.remove('open');
}

async function submitChangePassword() {
  const empId = document.getElementById('pwd-emp-id').value;
  const newPassword = document.getElementById('f-new-password').value.trim();
  const alertBox = document.getElementById('pwd-modal-alert');
  const btn = document.getElementById('btn-save-pwd');
  if (newPassword.length < 6) {
    alertBox.innerHTML = '<div class="alert alert-error">Password must be at least 6 characters long.</div>';
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Saving...';
  alertBox.innerHTML = '';
  try {
    const formData = new FormData();
    formData.append('employee_id', empId);
    formData.append('new_password', newPassword);
    const res = await fetch('/api/employees/password', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
      closePwdModal();
      showToast(data.message || 'Password changed successfully', 'success');
    } else {
      alertBox.innerHTML = `<div class="alert alert-error">${data.message || 'Failed to change password'}</div>`;
    }
  } catch {
    alertBox.innerHTML = '<div class="alert alert-error">Server error. Check Flask server.</div>';
  }
  btn.disabled = false;
  btn.textContent = 'Change Password';
}

// ── Modal ─────────────────────────────────────────────────────
function openModal(mode, emp = null) {
  document.getElementById('modal-mode').value = mode;
  document.getElementById('modal-title').textContent = mode === 'add' ? 'Add Employee' : 'Edit Employee';
  document.getElementById('modal-alert').innerHTML = '';
  capturedPhotoBase64 = null;
  document.getElementById('add-fields').style.display = mode === 'add' ? 'block' : 'none';
  document.getElementById('edit-fields').style.display = mode === 'edit' ? 'block' : 'none';
  document.getElementById('photo-req').style.display = mode === 'add' ? 'inline' : 'none';
  document.getElementById('modal-video').style.display = 'none';
  document.getElementById('modal-photo-preview').style.display = 'none';
  document.getElementById('btn-open-cam').style.display = 'inline-flex';
  document.getElementById('btn-take-photo').style.display = 'none';
  document.getElementById('btn-retake').style.display = 'none';
  document.getElementById('modal-photo-status').textContent = 'No photo taken yet.';
  document.getElementById('modal-photo-status').className = 'photo-status';
  if (mode === 'add') {
    document.getElementById('f-requester-id').value = '';
    document.getElementById('f-emp-id').value = '';
    document.getElementById('f-name').value = '';
    document.getElementById('f-email').value = '';
    document.getElementById('f-designation').value = '';
    document.getElementById('f-dept').value = '';
    document.getElementById('f-phone').value = '';
    document.getElementById('f-user-type').value = '';
    document.getElementById('f-password').value = '';
    document.getElementById('modal-emp-id-original').value = '';
  } else {
    document.getElementById('f-name-edit').value = emp.name || '';
    document.getElementById('f-designation-edit').value = emp.designation || '';
    document.getElementById('f-phone-edit').value = emp.phone || '';
    document.getElementById('f-active-edit').value = emp.is_active ? 'true' : 'false';
    const userTypeEditElem = document.getElementById('f-user-type-edit');
    if (userTypeEditElem) {
      const uType = emp.user_type ? emp.user_type.charAt(0).toUpperCase() + emp.user_type.slice(1).toLowerCase() : 'User';
      userTypeEditElem.value = uType;
    }
    document.getElementById('modal-emp-id-original').value = emp.employee_id;
    document.getElementById('modal-photo-status').textContent = 'Photo on file. Take a new photo to update it.';
  }
  document.getElementById('emp-modal').classList.add('open');
}

function closeModal() {
  stopModalCamera();
  document.getElementById('emp-modal').classList.remove('open');
}

async function openModalCamera() {
  try {
    modalStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    const video = document.getElementById('modal-video');
    video.srcObject = modalStream;
    video.style.display = 'block';
    document.getElementById('btn-open-cam').style.display = 'none';
    document.getElementById('btn-take-photo').style.display = 'inline-flex';
    document.getElementById('modal-photo-preview').style.display = 'none';
    document.getElementById('btn-retake').style.display = 'none';
  } catch {
    showModalAlert('Camera access denied. Please allow camera permission.');
  }
}

function takeModalPhoto() {
  const video = document.getElementById('modal-video');
  const canvas = document.getElementById('modal-canvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext('2d').drawImage(video, 0, 0);
  capturedPhotoBase64 = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  const preview = document.getElementById('modal-photo-preview');
  preview.src = 'data:image/jpeg;base64,' + capturedPhotoBase64;
  preview.style.display = 'block';
  video.style.display = 'none';
  stopModalCamera();
  document.getElementById('btn-take-photo').style.display = 'none';
  document.getElementById('btn-retake').style.display = 'inline-flex';
  document.getElementById('btn-open-cam').style.display = 'none';
  const status = document.getElementById('modal-photo-status');
  status.textContent = 'Photo captured successfully.';
  status.className = 'photo-status taken';
}

function retakePhoto() {
  capturedPhotoBase64 = null;
  document.getElementById('modal-photo-preview').style.display = 'none';
  document.getElementById('btn-retake').style.display = 'none';
  document.getElementById('modal-photo-status').textContent = 'No photo taken yet.';
  document.getElementById('modal-photo-status').className = 'photo-status';
  openModalCamera();
}

function stopModalCamera() {
  if (modalStream) {
    modalStream.getTracks().forEach(t => t.stop());
    modalStream = null;
  }
  document.getElementById('modal-video').style.display = 'none';
}

async function saveEmployee() {
  const mode = document.getElementById('modal-mode').value;
  const origId = document.getElementById('modal-emp-id-original').value;
  const saveBtn = document.getElementById('btn-save');
  if (mode === 'add') {
    await saveAddEmployee(saveBtn);
  } else {
    await saveEditEmployee(saveBtn, origId);
  }
}

async function saveAddEmployee(saveBtn) {
  const requesterId = document.getElementById('f-requester-id').value.trim();
  const empId = document.getElementById('f-emp-id').value.trim();
  const name = document.getElementById('f-name').value.trim();
  const email = document.getElementById('f-email').value.trim();
  const designation = document.getElementById('f-designation').value.trim();
  const dept = document.getElementById('f-dept').value.trim();
  const phone = document.getElementById('f-phone').value.trim();
  const userType = document.getElementById('f-user-type').value;
  const password = document.getElementById('f-password').value;
  if (!requesterId || !empId || !name || !email || !designation || !dept || !phone || !userType || !password) {
    showModalAlert('Please fill in all required fields.');
    return;
  }
  if (!capturedPhotoBase64) {
    showModalAlert('Please take a face photo for recognition.');
    return;
  }
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  try {
    const photoBlob = await fetch(`data:image/jpeg;base64,${capturedPhotoBase64}`).then(r => r.blob());
    const formData = new FormData();
    formData.append('requester_id', requesterId);
    formData.append('employee_id', empId);
    formData.append('name', name);
    formData.append('email', email);
    formData.append('designation', designation);
    formData.append('department', dept);
    formData.append('phone', phone);
    formData.append('user_type', userType);
    formData.append('password', password);
    formData.append('face_image', photoBlob, 'face.jpg');
    const res = await fetch('/api/employees', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast('Successfully added new employee', 'success');
      loadEmployees();
    } else {
      showModalAlert(data.message || 'Failed to add employee. Try again.');
      showToast('Failed to add employee', 'error');
    }
  } catch {
    showModalAlert('Server error. Check Flask server.');
    showToast('Server error', 'error');
  }
  saveBtn.disabled = false;
  saveBtn.textContent = 'Save Employee';
}

async function saveEditEmployee(saveBtn, origId) {
  const name = document.getElementById('f-name-edit').value.trim();
  const designation = document.getElementById('f-designation-edit').value.trim();
  const phone = document.getElementById('f-phone-edit').value.trim();
  const active = document.getElementById('f-active-edit').value;
  const userTypeElem = document.getElementById('f-user-type-edit');
  const userType = userTypeElem ? userTypeElem.value : 'User';
  if (!name || !designation || !phone) {
    showModalAlert('Please fill in all fields.');
    return;
  }
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  try {
    const formData = new FormData();
    formData.append('name', name);
    formData.append('designation', designation);
    formData.append('phone', phone);
    formData.append('active', active);
    formData.append('user_type', userType);
    if (capturedPhotoBase64) {
      const photoBlob = await fetch(`data:image/jpeg;base64,${capturedPhotoBase64}`).then(r => r.blob());
      formData.append('face_image', photoBlob, 'face.jpg');
    }
    const res = await fetch(`/api/employees/${origId}`, { method: 'PUT', body: formData });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast('Successfully updated employee details', 'success');
      loadEmployees();
      loadAttendance(currentFilter);
    } else {
      showModalAlert(data.message || 'Failed to update. Try again.');
      showToast('Failed to update employee', 'error');
    }
  } catch {
    showModalAlert('Server error. Check Flask server.');
    showToast('Server error', 'error');
  }
  saveBtn.disabled = false;
  saveBtn.textContent = 'Save Employee';
}

function showModalAlert(msg) {
  document.getElementById('modal-alert').innerHTML = `<div class="alert alert-error">${msg}</div>`;
}

document.getElementById('emp-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('emp-modal')) closeModal();
});
document.getElementById('pwd-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('pwd-modal')) closePwdModal();
});

// ── Init ──────────────────────────────────────────────────────
loadAttendance('daily');
loadEmployees();

// ── Admin Self Check-In Modal ─────────────────────────────────
let adminLatitude = null;
let adminLongitude = null;
let adminLocReady = false;
let adminCamReady = false;
let adminStream = null;

function openCheckinModal() {
  document.getElementById('checkin-modal').classList.add('open');
  adminGetLocation();
  adminStartCamera();
}

function closeCheckinModal() {
  if (adminStream) { adminStream.getTracks().forEach(t => t.stop()); adminStream = null; }
  document.getElementById('checkin-modal').classList.remove('open');
  document.getElementById('admin-loading').style.display = 'none';
  document.getElementById('admin-capture-btn').disabled = true;
  document.getElementById('admin-cam-status').textContent = 'Starting camera...';
  adminLocReady = false; adminCamReady = false;
}

document.getElementById('checkin-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('checkin-modal')) closeCheckinModal();
});
document.getElementById('admin-result-btn-close').onclick = () => document.getElementById('admin-result-modal').classList.remove('open');
document.getElementById('admin-result-btn-ok').onclick = () => document.getElementById('admin-result-modal').classList.remove('open');
document.getElementById('admin-error-btn-close').onclick = () => document.getElementById('admin-error-modal').classList.remove('open');
document.getElementById('admin-error-btn-ok').onclick = () => document.getElementById('admin-error-modal').classList.remove('open');
document.getElementById('admin-result-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('admin-result-modal')) document.getElementById('admin-result-modal').classList.remove('open');
});
document.getElementById('admin-error-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('admin-error-modal')) document.getElementById('admin-error-modal').classList.remove('open');
});

function adminGetLocation() {
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      adminLatitude = pos.coords.latitude;
      adminLongitude = pos.coords.longitude;
      adminLocReady = true;
      const bar = document.getElementById('admin-loc-bar');
      bar.style.background = 'rgba(63,185,80,0.10)';
      bar.style.color = '#276749';
      bar.innerHTML = `<i class="ph ph-map-pin"></i> Location detected (±${Math.round(pos.coords.accuracy)}m)`;
      adminCheckReady();
    },
    () => {
      const bar = document.getElementById('admin-loc-bar');
      bar.style.background = 'rgba(248,81,73,0.10)';
      bar.style.color = '#c62828';
      bar.innerHTML = '<i class="ph ph-x-circle"></i> Location access denied — please allow location';
    },
    { enableHighAccuracy: true }
  );
}

async function adminStartCamera() {
  try {
    adminStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    const video = document.getElementById('admin-video');
    video.srcObject = adminStream;
    video.onloadedmetadata = () => {
      document.getElementById('admin-cam-status').textContent = 'Camera ready. Position your face and click Scan.';
      adminCamReady = true;
      adminCheckReady();
    };
  } catch {
    document.getElementById('admin-cam-status').textContent = 'Camera access denied. Please allow camera permission.';
    document.getElementById('admin-cam-status').style.color = '#c62828';
  }
}

function adminCheckReady() {
  if (adminLocReady && adminCamReady) {
    document.getElementById('admin-capture-btn').disabled = false;
  }
}

async function adminCheckIn() {
  if (!adminLatitude || !adminLongitude) {
    adminShowError('Location not detected. Please allow location access and try again.');
    return;
  }
  const confirmed = await showAppConfirm("Do you want to proceed with check-in/check-out?");
  if (!confirmed) return;
  const btn = document.getElementById('admin-capture-btn');
  const video = document.getElementById('admin-video');
  const canvas = document.getElementById('admin-canvas');
  btn.disabled = true;
  document.getElementById('admin-loading').style.display = 'block';
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext('2d').drawImage(video, 0, 0);
  canvas.toBlob(async (blob) => {
    const formData = new FormData();
    formData.append('latitude', adminLatitude);
    formData.append('longitude', adminLongitude);
    formData.append('face_image', blob, 'face.jpg');
    try {
      const res = await fetch('/api/face-login', { method: 'POST', body: formData });
      const data = await res.json();
      document.getElementById('admin-loading').style.display = 'none';
      if (data.success) {
        const emp = data.employee || {};
        let actionLabel = '';
        if (data.action === 'check_in') actionLabel = '<i class="ph ph-check-circle"></i> Checked IN';
        else if (data.action === 'check_out') actionLabel = '<i class="ph ph-hand-waving"></i> Checked OUT';
        else if (data.action === 'already_completed') actionLabel = '<i class="ph ph-info"></i> Already completed today';
        closeCheckinModal();
        document.getElementById('admin-res-id-popup').textContent = emp.employee_id || data.employee_id || '—';
        document.getElementById('admin-res-name-popup').textContent = emp.name || data.name || '—';
        document.getElementById('admin-res-dept-popup').textContent = emp.department || data.department || '—';
        document.getElementById('admin-res-time-popup').textContent = data.time || data.entry_time || '—';
        const statusText = actionLabel || data.action || data.status || '—';
        document.getElementById('admin-res-status-popup').innerHTML = `<span class="badge">${statusText}</span>`;
        const locEl = document.getElementById('admin-res-loc-popup');
        if (locEl) {
          const locStr = data.location || '—';
          const typeStr = data.location_type ? `${data.location_type} - ` : '';
          locEl.textContent = typeStr + locStr;
        }
        document.getElementById('admin-result-modal').classList.add('open');
      } else {
        adminShowError(data.message || 'Face not recognized. Please try again.');
      }
    } catch {
      document.getElementById('admin-loading').style.display = 'none';
      adminShowError('Server error. Please try again.');
    }
    btn.disabled = false;
  }, 'image/jpeg');
}

function adminShowError(msg) {
  closeCheckinModal();
  document.getElementById('admin-error-msg-popup').textContent = msg;
  document.getElementById('admin-error-modal').classList.add('open');
}

function showAppConfirm(message) {
  return new Promise((resolve) => {
    const modal = document.getElementById('confirm-modal');
    const msgEl = document.getElementById('confirm-message');
    const btnYes = document.getElementById('confirm-btn-yes');
    const btnCancel = document.getElementById('confirm-btn-cancel');
    const btnClose = document.getElementById('confirm-btn-close');
    msgEl.textContent = message;
    modal.classList.add('open');
    function cleanup() {
      modal.classList.remove('open');
      btnYes.removeEventListener('click', onYes);
      btnCancel.removeEventListener('click', onNo);
      btnClose.removeEventListener('click', onNo);
    }
    function onYes() { cleanup(); resolve(true); }
    function onNo() { cleanup(); resolve(false); }
    btnYes.addEventListener('click', onYes);
    btnCancel.addEventListener('click', onNo);
    btnClose.addEventListener('click', onNo);
  });
}

// ── Employee Location Management ──────────────────────────────
let currentLocEmpId = null;
let allLocEmps = [];

async function loadLocEmpList() {
  const tbody = document.getElementById('loc-emp-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="4"><div class="spinner" style="margin:auto"></div> </div></tr>';
  document.getElementById('loc-emp-count').textContent = 'Loading...';
  closeLocDetail();
  try {
    const res = await fetch('/api/employees');
    const data = await res.json();
    if (data.employees) {
      const seen = new Set();
      allLocEmps = [];
      for (const e of data.employees) {
        if (!seen.has(e.employee_id)) { seen.add(e.employee_id); allLocEmps.push(e); }
      }
      renderLocEmpList(allLocEmps);
    } else {
      renderLocEmpList([]);
    }
  } catch {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">Failed to load employees.</div></tr>';
    document.getElementById('loc-emp-count').textContent = 'Error';
  }
}

function renderLocEmpList(employees) {
  const tbody = document.getElementById('loc-emp-body');
  document.getElementById('loc-emp-count').textContent = `${employees.length} employee${employees.length !== 1 ? 's' : ''} — click a row to view locations`;
  if (!employees.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">No employees found.</div></tr>';
    return;
  }
  tbody.innerHTML = employees.map(e => `
    <tr id="loc-emp-row-${e.employee_id}" onclick="viewEmpLocations('${e.employee_id}','${e.name}')" style="cursor:pointer;" title="Click to view locations">
      <td>${escapeHtml(e.employee_id)}</div>
      <td>${escapeHtml(e.name)}</div>
      <td>${escapeHtml(e.designation || '—')}</div>
      <td style="display:flex;gap:0.5rem;">
        <button class="btn-edit" title="Add Location" onclick="event.stopPropagation(); openLocModal('add'); document.getElementById('loc-f-emp-id').value='${e.employee_id}';"><i class="ph ph-plus"></i></button>
        <button class="btn-edit" title="Edit / Delete" style="background:linear-gradient(135deg,#6366f1,#0ea5e9);" onclick="event.stopPropagation(); viewEmpLocations('${e.employee_id}','${e.name}')"><i class="ph ph-pencil-simple"></i></button>
      </div>
    </tr>
  `).join('');
}

function filterLocEmpTable(q) {
  const filtered = allLocEmps.filter(e =>
    e.name.toLowerCase().includes(q.toLowerCase()) ||
    e.employee_id.toLowerCase().includes(q.toLowerCase()) ||
    (e.designation || '').toLowerCase().includes(q.toLowerCase())
  );
  renderLocEmpList(filtered);
}

async function viewEmpLocations(empId, empName) {
  currentLocEmpId = empId;
  document.getElementById('loc-detail-title').innerHTML = `<i class="ph ph-map-pin"></i> Locations — ${empName} (${empId})`;
  document.getElementById('loc-detail-panel').style.display = 'block';
  document.getElementById('loc-detail-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  await loadLocations();
}

function closeLocDetail() {
  document.getElementById('loc-detail-panel').style.display = 'none';
  currentLocEmpId = null;
}

async function loadLocations() {
  if (!currentLocEmpId) return;
  const tbody = document.getElementById('loc-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="7"><div class="spinner" style="margin:auto"></div> </div></tr>';
  document.getElementById('loc-count').textContent = 'Loading...';
  try {
    const res = await fetch(`/api/locations/${currentLocEmpId}`);
    const data = await res.json();
    if (data.success) {
      renderLocations(data.locations || [], data.employee_name || currentLocEmpId);
    } else {
      tbody.innerHTML = `<tr><td colspan="7" class="no-data">${escapeHtml(data.message || 'No locations found.')}</div></tr>`;
      document.getElementById('loc-count').textContent = '0 locations';
    }
  } catch (error) {
    console.error('Error loading locations:', error);
    tbody.innerHTML = '<tr><td colspan="7" class="no-data">Failed to load locations.</div></tr>';
    document.getElementById('loc-count').textContent = 'Error';
  }
}

function renderLocations(locations, empName) {
  const tbody = document.getElementById('loc-body');
  const locCountEl = document.getElementById('loc-count');
  if (locCountEl) {
    locCountEl.textContent = locations.length + ' location' + (locations.length !== 1 ? 's' : '') + ' for ' + empName;
  }
  if (!locations.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="no-data">No locations registered for this employee.</div></tr>';
    return;
  }
  tbody.innerHTML = locations.map(loc => `
    <tr>
      <td>${escapeHtml(loc.location_name)}</div>
      <td>${escapeHtml(loc.location_type || '—')}</div>
      <td style="max-width:200px;font-size:0.85rem;">${escapeHtml(loc.address || '—')}</div>
      <td>${escapeHtml(loc.latitude)}</div>
      <td>${escapeHtml(loc.longitude)}</div>
      <td>${escapeHtml(loc.radius_meters)}</div>
      <td style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button class="btn-edit" title="Edit" onclick='openLocModal("edit", ${JSON.stringify(loc)})'><i class="ph ph-pencil-simple"></i></button>
        <button class="btn-edit" title="Delete" style="background:var(--red);" onclick='deleteLocation(${loc.id})'><i class="ph ph-trash"></i></button>
      </div>
    </tr>
  `).join('');
}

function openLocModal(mode, loc = null) {
  document.getElementById('loc-modal-mode').value = mode;
  document.getElementById('loc-modal-title').textContent = mode === 'add' ? 'Add Location' : 'Edit Location';
  document.getElementById('loc-modal-alert').innerHTML = '';
  const addFields = document.getElementById('loc-add-fields');
  const addrGroup = document.getElementById('loc-add-address-group');
  if (mode === 'add') {
    addFields.style.display = 'block';
    addrGroup.style.display = 'block';
    document.getElementById('loc-f-emp-id').value = currentLocEmpId || '';
    document.getElementById('loc-f-type').value = '';
    document.getElementById('loc-f-name').value = '';
    document.getElementById('loc-f-lat').value = '';
    document.getElementById('loc-f-lng').value = '';
    document.getElementById('loc-f-radius').value = '';
    document.getElementById('loc-f-address').value = '';
    document.getElementById('loc-modal-loc-id').value = '';
  } else {
    addFields.style.display = 'none';
    addrGroup.style.display = 'none';
    document.getElementById('loc-edit-address-group').style.display = 'block';
    document.getElementById('loc-f-name').value = loc.location_name || '';
    document.getElementById('loc-f-lat').value = loc.latitude || '';
    document.getElementById('loc-f-lng').value = loc.longitude || '';
    document.getElementById('loc-f-radius').value = loc.radius_meters || '';
    document.getElementById('loc-f-address-edit').value = loc.address || '';
    document.getElementById('loc-modal-loc-id').value = loc.id;
  }
  document.getElementById('loc-modal').classList.add('open');
}

function closeLocModal() {
  document.getElementById('loc-modal').classList.remove('open');
  document.getElementById('loc-edit-address-group').style.display = 'none';
}

document.getElementById('loc-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('loc-modal')) closeLocModal();
});

async function saveLocation() {
  const mode = document.getElementById('loc-modal-mode').value;
  const saveBtn = document.getElementById('btn-loc-save');
  const alertBox = document.getElementById('loc-modal-alert');
  const showErr = msg => alertBox.innerHTML = `<div class="alert alert-error">${msg}</div>`;
  if (mode === 'add') {
    const empId = document.getElementById('loc-f-emp-id').value.trim();
    const locType = document.getElementById('loc-f-type').value;
    const locName = document.getElementById('loc-f-name').value.trim();
    const address = document.getElementById('loc-f-address').value.trim();
    if (!empId) { showErr('Employee ID is required.'); return; }
    if (!locType) { showErr('Location Type is required.'); return; }
    if (!locName) { showErr('Location Name is required.'); return; }
    if (!address) { showErr('Address is required.'); return; }
    const formData = new FormData();
    formData.append('employee_id', empId);
    formData.append('location_type', locType);
    formData.append('location_name', locName);
    formData.append('latitude', document.getElementById('loc-f-lat').value);
    formData.append('longitude', document.getElementById('loc-f-lng').value);
    formData.append('radius_meters', document.getElementById('loc-f-radius').value);
    formData.append('address', address);
    saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
    try {
      const res = await fetch('/api/locations/add', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success) {
        closeLocModal();
        showToast(data.message || 'Location added successfully!', 'success');
        currentLocEmpId = empId;
        await viewEmpLocations(empId, empId);
      } else {
        showErr(data.message || 'Failed to add location.');
      }
    } catch (error) {
      console.error('Error adding location:', error);
      showErr('Server error. Please try again.');
    }
    saveBtn.disabled = false; saveBtn.textContent = 'Save Location';
  } else {
    const locId = document.getElementById('loc-modal-loc-id').value;
    const locName = document.getElementById('loc-f-name').value.trim();
    if (!locName) { showErr('Location Name is required.'); return; }
    const formData = new FormData();
    formData.append('location_name', locName);
    formData.append('latitude', document.getElementById('loc-f-lat').value);
    formData.append('longitude', document.getElementById('loc-f-lng').value);
    formData.append('radius_meters', document.getElementById('loc-f-radius').value);
    formData.append('address', document.getElementById('loc-f-address-edit').value);
    saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
    try {
      const res = await fetch(`/api/locations/${locId}/edit`, { method: 'PUT', body: formData });
      const data = await res.json();
      if (data.success) {
        closeLocModal();
        showToast(data.message || 'Location updated successfully!', 'success');
        loadLocations();
      } else {
        showErr(data.message || 'Failed to update location.');
      }
    } catch (error) {
      console.error('Error updating location:', error);
      showErr('Server error. Please try again.');
    }
    saveBtn.disabled = false; saveBtn.textContent = 'Save Location';
  }
}

async function deleteLocation(locId) {
  const confirmed = await showAppConfirm(`Are you sure you want to permanently delete location ID ${locId}?`);
  if (!confirmed) return;
  try {
    const res = await fetch(`/api/locations/${locId}/delete`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Location deleted successfully!', 'success');
      loadLocations();
    } else {
      showToast(data.message || 'Failed to delete location.', 'error');
    }
  } catch (error) {
    console.error('Error deleting location:', error);
    showToast('Server error. Please try again.', 'error');
  }
}

// ── Monthly Sheet Logic ───────────────────────────────────────
function monthlyStatusBadge(status) {
  if (!status || status === '-') return `<span class="badge badge-dash">—</span>`;
  const map = { 'P': 'P', 'A': 'A', 'H': 'H', 'WFH': 'WH' };
  const cls = map[status] || 'dash';
  const label = (status === 'W') ? 'W/H' : status;
  return `<span class="badge badge-${cls}">${label}</span>`;
}

function renderMonthlyTable(data) {
  const headerRow = document.getElementById('monthly-header-row');
  const tbody = document.getElementById('monthly-sheet-body');
  const totalDays = data.total_days;
  headerRow.innerHTML = `
    <th class="sticky-sno col-sno hdr-sno" style="min-width:48px; width:48px; position:sticky; left:0; z-index:30; background:#f8fafc;">
      <div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:center;">S.NO</div>
    </th>
    <th class="sticky-name col-name hdr-name" style="min-width:190px; width:190px; position:sticky; left:48px; z-index:30; background:#fce7f3; color:#9d174d;">
      <div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:flex-start;">NAME</div>
    </th>
  `;
  for (let d = 1; d <= totalDays; d++) {
    const th = document.createElement('th');
    th.className = 'col-day hdr-day';
    th.innerHTML = `<div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:center;">${d}</div>`;
    headerRow.appendChild(th);
  }
  const sumCols = ['PRESENT', 'WFH', 'ABSENT', 'HOLIDAY', 'WORKING DAYS', 'DAYS WORKED', 'TOTAL', 'HRS WORKED'];
  sumCols.forEach(col => {
    const th = document.createElement('th');
    th.className = 'col-sum hdr-sum';
    th.innerHTML = `<div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:center;">${col}</div>`;
    headerRow.appendChild(th);
  });
  tbody.innerHTML = '';
  if (!data.sheet || data.sheet.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${2 + totalDays + 9}" style="padding:4rem 2rem; text-align:center; color:#666;">No attendance records found for this period.</div></tr>`;
    return;
  }
  data.sheet.forEach(emp => {
    const tr = document.createElement('tr');
    const s = emp.summary;
    let html = `
      <td class="sticky-sno col-sno" style="color:#6b7280; font-size:0.72rem; font-weight:600; background:#fff; position:sticky; left:0; z-index:5;">
        <div style="padding:0.55rem 0.65rem; display:flex; align-items:center; justify-content:center; min-height:38px;">${emp.sno}</div>
       </div>
      <td class="sticky-name col-name" style="background:#fff; position:sticky; left:48px; z-index:5;">
        <div style="padding:0.45rem 0.75rem; display:flex; flex-direction:column; align-items:flex-start; min-height:38px;">
          <div style="font-size:0.82rem; font-weight:700; color:#0d1117; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:150px;" title="${emp.name}">${escapeHtml(emp.name)}</div>
          <div style="font-size:0.68rem; font-weight:500; color:#6b7280; font-family:monospace; margin-top:1px;">${escapeHtml(emp.employee_id)}</div>
        </div>
       </div>
    `;
    for (let d = 1; d <= totalDays; d++) {
      const dayData = emp.daily_status[d] || emp.daily_status[String(d)] || {};
      const code = dayData.code || '-';
      const hrs = dayData.hours_worked;
      const hrsHtml = (hrs !== null && hrs !== undefined)
        ? `<span style="font-size:0.6rem;color:#6b7280;font-family:monospace;margin-top:1px;">${hrs}h</span>`
        : '';
      html += `<td class="col-day"><div style="padding:0.55rem 0.65rem; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:38px;">${monthlyStatusBadge(code)}${hrsHtml}</div>`;
    }
    const sumVals = [
        { val: s.present_days,           color: '#16a34a' },
        { val: s.wfh_days || 0,          color: '#7c3aed' },
        { val: s.absent_days,            color: '#dc2626' },
        { val: s.holidays,               color: '#2563eb' },
        { val: s.working_days,           color: 'inherit' },
        { val: s.days_worked,            color: 'inherit' },
        { val: s.total_days,             color: 'inherit' },
        { val: (s.total_hours_worked || 0).toFixed(2) + 'h', color: 'inherit' },
    ];
    sumVals.forEach(({ val, color }) => {
      html += `<td class="col-sum"><div style="padding:0.55rem 0.65rem; display:flex; align-items:center; justify-content:center; min-height:38px; font-size:0.82rem; font-weight:700; color:${color};">${val}</div>`;
    });
    tr.innerHTML = html;
    tbody.appendChild(tr);
  });
  document.getElementById('monthly-meta-month-name').textContent = data.month_name || `Month ${data.month}`;
  document.getElementById('monthly-meta-emp').textContent = data.total_employees ?? data.sheet.length;
  document.getElementById('monthly-meta-days').textContent = data.total_days;
  document.getElementById('monthly-meta-row').style.display = 'flex';
  document.getElementById('monthly-legend-row').style.display = 'flex';
  document.getElementById('monthly-subtitle').textContent = `${data.month_name || ''} · ${data.sheet.length} employee${data.sheet.length !== 1 ? 's' : ''}`;
}

async function loadMonthlySheet(month, year) {
  const tbody = document.getElementById('monthly-sheet-body');
  document.getElementById('monthly-meta-row').style.display = 'none';
  document.getElementById('monthly-legend-row').style.display = 'none';
  document.getElementById('monthly-subtitle').textContent = 'Loading attendance data…';
  document.getElementById('monthly-header-row').innerHTML = `
    <th class="sticky-sno col-sno hdr-sno" style="min-width:48px; width:48px; position:sticky; left:0; z-index:30; background:#f8fafc;">
      <div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:center;">S.NO</div>
    </th>
    <th class="sticky-name col-name hdr-name" style="min-width:190px; width:190px; position:sticky; left:48px; z-index:30; background:#fce7f3; color:#9d174d;">
      <div style="padding:0.6rem 0.65rem; display:flex; align-items:center; justify-content:flex-start;">NAME</div>
    </th>
  `;
  tbody.innerHTML = `<tr><td colspan="40" style="padding:4rem 2rem; text-align:center; color:#6b7280; font-size:0.9rem;">
    <div style="width:32px; height:32px; border:3px solid #e5e7eb; border-top-color:#6366f1; border-radius:50%; animation:spin .7s linear infinite; margin:0 auto 1rem;"></div>
    Fetching attendance data…
  </div></tr>`;
  try {
    const fd = new FormData();
    if (month) fd.append('month', month);
    if (year) fd.append('year', year);
    const res = await fetch('/api/attendance/monthly-sheet', { method: 'POST', body: fd });
    const data = await res.json();
    if (!data.success) {
      tbody.innerHTML = `<tr><td colspan="40" style="padding:4rem 2rem; text-align:center; color:#dc2626;">Error: ${escapeHtml(data.message || 'Failed to load data.')}</div></td>`;
      document.getElementById('monthly-subtitle').textContent = 'Error loading data';
      return;
    }
    renderMonthlyTable(data);
  } catch (err) {
    console.error('Error loading monthly sheet:', err);
    tbody.innerHTML = `<tr><td colspan="40" style="padding:4rem 2rem; text-align:center; color:#dc2626;">Connection error. Please check your network and try again.</div></tr>`;
    document.getElementById('monthly-subtitle').textContent = 'Connection error';
  }
}

function applyMonthlyFilter() {
  const month = document.getElementById('monthly-sel-month').value;
  const year = document.getElementById('monthly-inp-year').value;
  loadMonthlySheet(month, year);
}

function initMonthlySheet() {
  const now = new Date();
  document.getElementById('monthly-sel-month').value = now.getMonth() + 1;
  document.getElementById('monthly-inp-year').value = now.getFullYear();
  loadMonthlySheet();
}

async function exportMonthlySheet() {
  const month = document.getElementById('monthly-sel-month').value;
  const year = document.getElementById('monthly-inp-year').value;
  const btn = document.querySelector('button[onclick="exportMonthlySheet()"]');
  const oldText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '&#128190; Exporting...';
  try {
    const fd = new FormData();
    if (month) fd.append('month', month);
    if (year) fd.append('year', year);
    const res = await fetch('/api/attendance/monthly-sheet/export', { method: 'POST', body: fd });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.message || 'Export failed. Please try again.', 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    const filename = match ? match[1].replace(/['"]/g, '') : `attendance_${year}_${month}.xlsx`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Export error:', err);
    showToast('Export failed. Please check your connection.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = oldText;
  }
}

// ── Holiday Management ────────────────────────────────────────
async function loadHolidays() {
  const tbody = document.getElementById('holiday-body');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="4"><div class="spinner" style="margin:auto"></div> </div></tr>';
  document.getElementById('holiday-count').textContent = 'Loading...';
  try {
    const res = await fetch('/api/holidays');
    const data = await res.json();
    if (data.success) {
      renderHolidays(data.holidays || []);
    } else {
      tbody.innerHTML = '<tr><td colspan="4" class="no-data">Failed to load holidays.</div></tr>';
      document.getElementById('holiday-count').textContent = 'Error';
    }
  } catch {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">Failed to load holidays.</div></tr>';
    document.getElementById('holiday-count').textContent = 'Error';
  }
}

function renderHolidays(holidays) {
  const tbody = document.getElementById('holiday-body');
  document.getElementById('holiday-count').textContent = `${holidays.length} holiday${holidays.length !== 1 ? 's' : ''}`;
  if (!holidays.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="no-data">No holidays found.</div></tr>';
    return;
  }
  tbody.innerHTML = holidays.map((h, index) => `
    <tr>
      <td>${index + 1}</div>
      <td>${escapeHtml(h.holiday_name)}</div>
      <td>${escapeHtml(h.holiday_date)}</div>
      <td style="display:flex; gap:0.5rem;">
        <button class="btn-edit" title="Edit" onclick='openHolidayModal("edit", ${JSON.stringify(h)})'><i class="ph ph-pencil-simple"></i></button>
        <button class="btn-edit" title="Delete" style="background:var(--red);" onclick='deleteHoliday(${h.id}, "${h.holiday_name}")'><i class="ph ph-trash"></i></button>
      </div>
    </tr>
  `).join('');
}

function openHolidayModal(mode, holiday = null) {
  document.getElementById('holiday-modal-mode').value = mode;
  document.getElementById('holiday-modal-title').textContent = mode === 'add' ? 'Add Holiday' : 'Edit Holiday';
  document.getElementById('holiday-modal-alert').innerHTML = '';
  if (mode === 'add') {
    document.getElementById('f-holiday-name').value = '';
    document.getElementById('f-holiday-date').value = '';
    document.getElementById('holiday-modal-id').value = '';
  } else {
    document.getElementById('f-holiday-name').value = holiday.holiday_name || '';
    document.getElementById('f-holiday-date').value = holiday.holiday_date || '';
    document.getElementById('holiday-modal-id').value = holiday.id;
  }
  document.getElementById('holiday-modal').classList.add('open');
}

function closeHolidayModal() {
  document.getElementById('holiday-modal').classList.remove('open');
}

document.getElementById('holiday-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('holiday-modal')) closeHolidayModal();
});

async function saveHoliday() {
  const mode = document.getElementById('holiday-modal-mode').value;
  const id = document.getElementById('holiday-modal-id').value;
  const name = document.getElementById('f-holiday-name').value.trim();
  const date = document.getElementById('f-holiday-date').value.trim();
  const alertBox = document.getElementById('holiday-modal-alert');
  const saveBtn = document.getElementById('btn-holiday-save');
  const showErr = msg => alertBox.innerHTML = `<div class="alert alert-error">${msg}</div>`;
  if (mode === 'add') {
    if (!name) { showErr('Holiday name is required.'); return; }
    if (!date) { showErr('Holiday date is required.'); return; }
  }
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  alertBox.innerHTML = '';
  try {
    const fd = new FormData();
    if (name) fd.append('holiday_name', name);
    if (date) fd.append('holiday_date', date);
    let res;
    if (mode === 'add') {
      res = await fetch('/api/holidays/add', { method: 'POST', body: fd });
    } else {
      res = await fetch(`/api/holidays/${id}`, { method: 'PUT', body: fd });
    }
    const data = await res.json();
    if (data.success) {
      closeHolidayModal();
      showToast(data.message || `Holiday ${mode === 'add' ? 'added' : 'updated'} successfully!`, 'success');
      loadHolidays();
    } else {
      showErr(data.message || 'Failed to save holiday.');
    }
  } catch {
    showErr('Server error. Please try again.');
  }
  saveBtn.disabled = false;
  saveBtn.textContent = 'Save Holiday';
}

async function deleteHoliday(id, name) {
  const confirmed = await showAppConfirm(`Are you sure you want to delete holiday "${name}"?`);
  if (!confirmed) return;
  try {
    const res = await fetch(`/api/holidays/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Holiday deleted successfully!', 'success');
      loadHolidays();
    } else {
      showToast(data.message || 'Failed to delete holiday.', 'error');
    }
  } catch {
    showToast('Server error. Please try again.', 'error');
  }
}

// ── Sidebar Accordion ─────────────────────────────────────────
function toggleGroup(groupId) {
  const items = document.getElementById(`items-${groupId}`);
  const caret = document.getElementById(`caret-${groupId}`);
  const isOpen = items.classList.contains('open');
  ['dashboard', 'master', 'transaction'].forEach(id => {
    document.getElementById(`items-${id}`).classList.remove('open');
    document.getElementById(`caret-${id}`).classList.remove('open');
  });
  if (!isOpen) {
    items.classList.add('open');
    caret.classList.add('open');
  }
}

function openGroupForTab(tabId) {
  const dashboardTabs = ['attendance'];
  const masterTabs = ['employee', 'location', 'holiday'];
  const transactionTabs = ['monthly'];
  ['dashboard', 'master', 'transaction'].forEach(id => {
    document.getElementById(`items-${id}`).classList.remove('open');
    document.getElementById(`caret-${id}`).classList.remove('open');
  });
  if (dashboardTabs.includes(tabId)) {
    document.getElementById('items-dashboard').classList.add('open');
    document.getElementById('caret-dashboard').classList.add('open');
  } else if (masterTabs.includes(tabId)) {
    document.getElementById('items-master').classList.add('open');
    document.getElementById('caret-master').classList.add('open');
  } else if (transactionTabs.includes(tabId)) {
    document.getElementById('items-transaction').classList.add('open');
    document.getElementById('caret-transaction').classList.add('open');
  }
}

// ── Helper: Escape HTML to prevent XSS ────────────────────────
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}