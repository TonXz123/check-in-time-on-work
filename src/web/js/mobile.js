// PhotoTime Mobile Check-in
(function() {
    'use strict';

    const API = '';
    let stream = null;
    let capturedPhoto = null;
    let checkType = 'in';

    // DOM
    const video = document.getElementById('cameraPreview');
    const canvas = document.getElementById('cameraCanvas');
    const overlay = document.getElementById('cameraOverlay');
    const capturedImg = document.getElementById('capturedImage');
    const btnCapture = document.getElementById('btnCapture');
    const btnRetake = document.getElementById('btnRetake');
    const btnSubmit = document.getElementById('btnSubmit');
    const employeeSelect = document.getElementById('employeeSelect');
    const statusSection = document.getElementById('statusSection');
    const statusCard = document.getElementById('statusCard');
    const statusIcon = document.getElementById('statusIcon');
    const statusText = document.getElementById('statusText');
    const statusDetail = document.getElementById('statusDetail');
    const btnCheckIn = document.getElementById('btnCheckIn');
    const btnCheckOut = document.getElementById('btnCheckOut');
    const clock = document.getElementById('clock');
    const dateDisplay = document.getElementById('dateDisplay');

    // ============ CLOCK ============
    function updateClock() {
        const now = new Date();
        clock.textContent = now.toLocaleTimeString('th-TH', { hour12: false });
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        dateDisplay.textContent = now.toLocaleDateString('th-TH', options);
    }
    setInterval(updateClock, 1000);
    updateClock();

    // ============ LOAD EMPLOYEES ============
    async function loadEmployees() {
        try {
            const res = await fetch(API + '/api/public/employees');
            const data = await res.json();
            employeeSelect.innerHTML = '<option value="">-- เลือกชื่อพนักงาน --</option>';
            data.employees.forEach(emp => {
                const opt = document.createElement('option');
                opt.value = emp.id;
                opt.textContent = `${emp.name} (${emp.employee_code})`;
                employeeSelect.appendChild(opt);
            });
        } catch (e) {
            console.error('โหลดรายชื่อผิดพลาด:', e);
        }
    }
    loadEmployees();

    // ============ CAMERA ============
    const cameraWrapper = document.getElementById('cameraWrapper');
    cameraWrapper.addEventListener('click', openCamera);

    async function openCamera() {
        if (stream) return;
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error("HTTPS Required for WebRTC");
            }
            stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
                audio: false
            });
            video.srcObject = stream;
            video.style.display = 'block';
            overlay.classList.add('hidden');
            btnCapture.style.display = 'inline-flex';
            capturedImg.style.display = 'none';
            btnRetake.style.display = 'none';
        } catch (e) {
            console.log('Falling back to native camera app:', e);
            document.getElementById('cameraInput').click();
        }
    }

    document.getElementById('cameraInput').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                // Resize if too large
                const MAX_WIDTH = 640;
                const scale = Math.min(MAX_WIDTH / img.width, 1);
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                
                capturedPhoto = canvas.toDataURL('image/jpeg', 0.7);
                capturedImg.src = capturedPhoto;
                capturedImg.style.display = 'block';
                video.style.display = 'none';
                overlay.classList.add('hidden');
                btnCapture.style.display = 'none';
                btnRetake.style.display = 'inline-flex';
                
                updateSubmitState();
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });

    btnCapture.addEventListener('click', () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        capturedPhoto = canvas.toDataURL('image/jpeg', 0.7);

        capturedImg.src = capturedPhoto;
        capturedImg.style.display = 'block';
        video.style.display = 'none';
        btnCapture.style.display = 'none';
        btnRetake.style.display = 'inline-flex';

        updateSubmitState();
    });

    btnRetake.addEventListener('click', () => {
        capturedPhoto = null;
        capturedImg.style.display = 'none';
        video.style.display = 'block';
        btnCapture.style.display = 'inline-flex';
        btnRetake.style.display = 'none';
        updateSubmitState();
    });

    // ============ CHECK TYPE ============
    btnCheckIn.addEventListener('click', () => setCheckType('in'));
    btnCheckOut.addEventListener('click', () => setCheckType('out'));

    function setCheckType(type) {
        checkType = type;
        document.querySelectorAll('.check-type-btn').forEach(b => b.classList.remove('active'));
        if (type === 'in') btnCheckIn.classList.add('active');
        else btnCheckOut.classList.add('active');
    }

    // ============ SUBMIT ============
    employeeSelect.addEventListener('change', updateSubmitState);

    function updateSubmitState() {
        btnSubmit.disabled = !(employeeSelect.value && capturedPhoto);
    }

    btnSubmit.addEventListener('click', async () => {
        if (btnSubmit.disabled) return;

        const empId = parseInt(employeeSelect.value);
        const empName = employeeSelect.options[employeeSelect.selectedIndex].textContent;
        
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<span class="loading"></span> กำลังส่ง...';

        try {
            const res = await fetch(API + '/api/checkin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    employee_id: empId,
                    photo: capturedPhoto,
                    check_type: checkType
                })
            });

            const result = await res.json();

            if (result.success) {
                showStatus('success', 
                    result.is_late ? '⚠️' : '✅',
                    result.is_late ? 'ลงเวลาสำเร็จ (สาย)' : 'ลงเวลาสำเร็จ!',
                    `${empName} - ${checkType === 'in' ? 'เข้างาน' : 'ออกงาน'} เวลา ${new Date().toLocaleTimeString('th-TH', {hour12: false})}`,
                    result.is_late ? 'late' : 'success'
                );

                // Reset form
                setTimeout(() => {
                    capturedPhoto = null;
                    capturedImg.style.display = 'none';
                    video.style.display = 'block';
                    btnCapture.style.display = 'inline-flex';
                    btnRetake.style.display = 'none';
                    employeeSelect.value = '';
                    updateSubmitState();
                }, 3000);
            } else {
                showStatus('error', '❌', 'ลงเวลาไม่สำเร็จ', result.error || 'เกิดข้อผิดพลาด', 'error');
            }
        } catch (e) {
            showStatus('error', '❌', 'เชื่อมต่อไม่ได้', 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้', 'error');
        }

        btnSubmit.innerHTML = '<span class="btn-icon">✅</span> ลงเวลา';
        updateSubmitState();
    });

    function showStatus(type, icon, text, detail, cardClass) {
        statusSection.style.display = 'block';
        statusIcon.textContent = icon;
        statusText.textContent = text;
        statusDetail.textContent = detail;
        statusCard.className = 'status-card ' + cardClass;

        setTimeout(() => {
            statusSection.style.display = 'none';
        }, 5000);
    }
})();
