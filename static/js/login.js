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
      // Backend returns user_type: 'Admin' or 'User'
      // ── Save session info to localStorage (Test UI Concept) ──
      localStorage.setItem('logged_in_employee_id', data.employee_id || '');
      localStorage.setItem('logged_in_name', data.name || '');
      localStorage.setItem('token', data.token || '');

      window.location.href = '/admin';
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