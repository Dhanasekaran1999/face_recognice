const video       = document.getElementById('video');
const canvas      = document.getElementById('canvas');
const captureBtn  = document.getElementById('capture-btn');
const camStatus   = document.getElementById('cam-status');
const loadingWrap = document.getElementById('loading-wrap');
const resultModal = document.getElementById('result-modal');
const errorModal  = document.getElementById('error-modal');
const errorMsg    = document.getElementById('error-msg');

// Modal close events
document.getElementById('result-btn-close').onclick = () => resultModal.classList.remove('open');
document.getElementById('result-btn-ok').onclick = () => resultModal.classList.remove('open');
document.getElementById('error-btn-close').onclick = () => errorModal.classList.remove('open');
document.getElementById('error-btn-ok').onclick = () => errorModal.classList.remove('open');
const locBar      = document.getElementById('loc-bar');

// ── Global Fetch Interceptor for 401 Unauthorized ────────────────
const originalFetch = window.fetch;
window.fetch = async function(...args) {
  const response = await originalFetch.apply(this, args);
  if (response.status === 401) {
    let isTokenError = true;
    try {
      const clone = response.clone();
      const data = await clone.json();
      const msg = (data.message || '').toLowerCase();
      // If message is explicitly about unauthorized person or face, do not logout
      if (msg.includes('unauthorized') || msg.includes('face') || msg.includes('recognize')) {
        isTokenError = false;
      }
      if (!msg.includes('token') && !msg.includes('expir') && !msg.includes('invalid')) {
        isTokenError = false;
      }
    } catch (e) {}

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

let userLatitude  = null;
let userLongitude = null;
let locationReady = false;
let cameraReady   = false;

// LOCATION
function getLocation() {
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLatitude  = pos.coords.latitude;
      userLongitude = pos.coords.longitude;
      locationReady = true;
      locBar.style.background = 'rgba(63,185,80,0.10)';
      locBar.style.color      = '#276749';
      locBar.innerHTML      = `<i class="ph ph-map-pin"></i> Location detected (±${Math.round(pos.coords.accuracy)}m)`;
      checkReady();
    },
    () => {
      locBar.style.background = 'rgba(248,81,73,0.10)';
      locBar.style.color      = '#c62828';
      locBar.textContent      = '<i class="ph ph-x-circle"></i> Location access denied — please allow location';
    },
    { enableHighAccuracy: true }
  );
}

// CAMERA
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    video.srcObject = stream;
    video.onloadedmetadata = () => {
      camStatus.textContent = 'Camera ready. Position your face and click Check In.';
      cameraReady = true;
      checkReady();
    };
  } catch (err) {
    camStatus.textContent = 'Camera access denied. Please allow camera permission.';
    camStatus.style.color = '#c62828';
  }
}

function checkReady() {
  if (locationReady && cameraReady) {
    captureBtn.disabled = false;
  }
}

// CHECK IN
captureBtn.addEventListener('click', async () => {
  if (!userLatitude || !userLongitude) {
    showError('Location not detected. Please allow location access and reload.');
    return;
  }

  const confirmed = await showAppConfirm("Do you want to proceed with check-in/check-out?");
  if (!confirmed) return;

  captureBtn.disabled = true;
  loadingWrap.style.display = 'block';

  canvas.width  = video.videoWidth  || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext('2d').drawImage(video, 0, 0);

  canvas.toBlob(async (blob) => {
    const formData = new FormData();
    formData.append('latitude',   userLatitude);
    formData.append('longitude',  userLongitude);
    formData.append('face_image', blob, 'face.jpg');
    // ← No logged_in_employee_id needed — backend auto-identifies face

    try {
      const res  = await fetch('/api/face-login', { method: 'POST', body: formData });
      const data = await res.json();
      loadingWrap.style.display = 'none';

      if (data.success) {
        const emp = data.employee || {};
        let actionLabel = '';
        if (data.action === 'check_in')               actionLabel = '<i class="ph ph-check-circle"></i> Checked IN';
        else if (data.action === 'check_out')         actionLabel = '<i class="ph ph-hand-waving"></i> Checked OUT';
        else if (data.action === 'already_completed') actionLabel = '<i class="ph ph-info"></i> Already completed today';

        document.getElementById('res-id').textContent          = emp.employee_id || '—';
        document.getElementById('res-name').textContent        = emp.name        || '—';
        document.getElementById('res-designation').textContent = emp.designation || '—';
        document.getElementById('res-time').textContent        = data.time       || '—';
        document.getElementById('res-status').innerHTML        = `<span class="badge">${actionLabel || data.action || '—'}</span>`;

        const locEl = document.getElementById('res-loc');
        if (locEl) {
          const typeStr = data.location_type ? `${data.location_type} — ` : '';
          locEl.textContent = typeStr + (data.location || '—');
        }

        const hoursEl = document.getElementById('res-hours');
        if (hoursEl) {
          hoursEl.textContent = data.hours_worked ? data.hours_worked + 'h' : '—';
        }

        resultModal.classList.add('open');
      } else {
        showError(data.message || 'Face not recognized. Please try again.');
      }
    } catch {
      loadingWrap.style.display = 'none';
      showError('Server error. Please try again.');
    }
    captureBtn.disabled = false;
  }, 'image/jpeg');
});

function showError(msg) {
  errorMsg.textContent = msg;
  errorModal.classList.add('open');
}

getLocation();
startCamera();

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
    function onNo()  { cleanup(); resolve(false); }

    btnYes.addEventListener('click', onYes);
    btnCancel.addEventListener('click', onNo);
    btnClose.addEventListener('click', onNo);
  });
}