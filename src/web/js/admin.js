// PhotoTime Admin Dashboard
(function () {
    'use strict';

    const API = '';
    let currentPage = 'dashboard';
    let refreshTimer = null;

    // ============ NAVIGATION ============
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            switchPage(page);
        });
    });

    function switchPage(page) {
        currentPage = page;
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        document.querySelector(`[data-page="${page}"]`).classList.add('active');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

        const titles = { dashboard: 'แดชบอร์ด', checkins: 'รายการลงเวลา', employees: 'จัดการพนักงาน', settings: 'ตั้งค่า' };
        document.getElementById('pageTitle').textContent = titles[page] || page;

        const pageEl = document.getElementById('page' + page.charAt(0).toUpperCase() + page.slice(1));
        if (pageEl) pageEl.classList.add('active');

        if (page === 'dashboard') loadDashboard();
        else if (page === 'checkins') loadCheckins();
        else if (page === 'employees') loadEmployees();
        else if (page === 'settings') loadSettings();

        // Close mobile sidebar
        document.getElementById('sidebar').classList.remove('open');
    }

    // Mobile menu toggle
    document.getElementById('menuToggle').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });

    // ============ CLOCK ============
    function updateClock() {
        const now = new Date();
        document.getElementById('clockTime').textContent = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
        document.getElementById('clockDate').textContent = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    setInterval(updateClock, 1000);
    updateClock();

    // ============ DASHBOARD ============
    async function loadDashboard() {
        const dateInput = document.getElementById('filterDate');
        if (!dateInput.value) dateInput.value = todayStr();

        await loadStats(dateInput.value);
        await loadRecentCheckins(dateInput.value);
    }

    document.getElementById('btnFilterDate').addEventListener('click', () => {
        const date = document.getElementById('filterDate').value;
        loadStats(date);
        loadRecentCheckins(date);
    });

    document.getElementById('btnToday').addEventListener('click', () => {
        document.getElementById('filterDate').value = todayStr();
        loadStats(todayStr());
        loadRecentCheckins(todayStr());
    });

    async function loadStats(date) {
        try {
            const url = date ? `${API}/api/stats?date=${date}` : `${API}/api/stats`;
            const res = await fetch(url);
            const data = await res.json();
            document.getElementById('statTotal').textContent = data.total;
            document.getElementById('statOnTime').textContent = data.on_time;
            document.getElementById('statLate').textContent = data.late;
            document.getElementById('statAbsent').textContent = data.absent;
        } catch (e) {
            console.error('โหลดสถิติผิดพลาด:', e);
        }
    }

    async function loadRecentCheckins(date) {
        try {
            const url = date ? `${API}/api/checkins?date=${date}` : `${API}/api/checkins`;
            const res = await fetch(url);
            const data = await res.json();
            const tbody = document.getElementById('recentCheckinsBody');
            if (data.checkins.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color:var(--text-muted);padding:24px;">ไม่มีข้อมูลในวันนี้</td></tr>';
                return;
            }
            tbody.innerHTML = data.checkins.map(c => `
                <tr>
                    <td>${formatTime(c.timestamp)}</td>
                    <td>${esc(c.name)}</td>
                    <td><span class="badge-${c.check_type}">${c.check_type === 'in' ? 'เข้างาน' : 'ออกงาน'}</span></td>
                    <td>${c.check_type === 'in' ? (c.is_late ? '<span class="badge-late">สาย</span>' : '<span class="badge-ontime">ตรงเวลา</span>') : '-'}</td>
                    <td>${c.photo ? `<img src="/photos/${esc(c.photo)}" class="photo-thumb" onclick="showPhoto('/photos/${esc(c.photo)}')" alt="รูป">` : '-'}</td>
                </tr>
            `).join('');
        } catch (e) {
            console.error('โหลดรายการผิดพลาด:', e);
        }
    }

    // ============ CHECKINS PAGE ============
    async function loadCheckins() {
        const dateInput = document.getElementById('checkinFilterDate');
        if (!dateInput.value) dateInput.value = todayStr();
        await loadAllCheckins(dateInput.value);
    }

    document.getElementById('btnCheckinFilter').addEventListener('click', () => {
        loadAllCheckins(document.getElementById('checkinFilterDate').value);
    });

    async function loadAllCheckins(date) {
        try {
            const url = date ? `${API}/api/checkins?date=${date}` : `${API}/api/checkins`;
            const res = await fetch(url);
            const data = await res.json();
            const tbody = document.getElementById('allCheckinsBody');
            if (data.checkins.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" class="text-center" style="color:var(--text-muted);padding:24px;">ไม่มีข้อมูล</td></tr>';
                return;
            }
            tbody.innerHTML = data.checkins.map((c, i) => `
                <tr>
                    <td>${data.checkins.length - i}</td>
                    <td>${formatTime(c.timestamp)}</td>
                    <td>${esc(c.name)}</td>
                    <td><span class="badge-${c.check_type}">${c.check_type === 'in' ? 'เข้างาน' : 'ออกงาน'}</span></td>
                    <td>${c.check_type === 'in' ? (c.is_late ? '<span class="badge-late">สาย</span>' : '<span class="badge-ontime">ตรงเวลา</span>') : '-'}</td>
                    <td>${esc(c.source)}</td>
                    <td>${c.photo ? `<img src="/photos/${esc(c.photo)}" class="photo-thumb" onclick="showPhoto('/photos/${esc(c.photo)}')" alt="รูป">` : '-'}</td>
                </tr>
            `).join('');
        } catch (e) {
            console.error('โหลดรายการผิดพลาด:', e);
        }
    }

    // ============ EMPLOYEES ============
    async function loadEmployees() {
        try {
            const res = await fetch(API + '/api/employees');
            const data = await res.json();
            const tbody = document.getElementById('employeesBody');
            if (!data.employees || !Array.isArray(data.employees) || data.employees.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">ไม่พบข้อมูลหรือดึงข้อมูลล้มเหลว</td></tr>';
                // ลอง console.log ดูว่าหน้าตาข้อมูลที่ได้มาจริงๆ คืออะไร
                console.log("ข้อมูลที่ได้จาก API:", data);
                return;
            }
            tbody.innerHTML = data.employees.map(emp => `
                <tr>
                    <td><strong>${esc(emp.employee_code)}</strong></td>
                    <td>${esc(emp.name)}</td>
                    <td>${esc(emp.department)}</td>
                    <td>
                        <button class="btn-icon-sm" onclick="editEmployee(${emp.id},'${esc(emp.name)}','${esc(emp.employee_code)}','${esc(emp.department)}')" title="แก้ไข">✏️</button>
                        <button class="btn-icon-sm" onclick="deleteEmployee(${emp.id},'${esc(emp.name)}')" title="ลบ">🗑️</button>
                    </td>
                </tr>
            `).join('');
        } catch (e) {
            console.error('โหลดพนักงานผิดพลาด:', e);
        }
    }

    // Add Employee
    document.getElementById('btnAddEmployee').addEventListener('click', () => {
        document.getElementById('modalTitle').textContent = 'เพิ่มพนักงาน';
        document.getElementById('editEmployeeId').value = '';
        document.getElementById('empName').value = '';
        document.getElementById('empCode').value = '';
        document.getElementById('empDept').value = '';
        document.getElementById('employeeModal').style.display = 'flex';
    });

    document.getElementById('btnCloseModal').addEventListener('click', closeModal);
    document.getElementById('btnCancelModal').addEventListener('click', closeModal);

    function closeModal() {
        document.getElementById('employeeModal').style.display = 'none';
    }

    document.getElementById('btnSaveEmployee').addEventListener('click', async () => {
        const editId = document.getElementById('editEmployeeId').value;
        const name = document.getElementById('empName').value.trim();
        const code = document.getElementById('empCode').value.trim();
        const dept = document.getElementById('empDept').value.trim();

        if (!name || !code) {
            alert('กรุณากรอกชื่อและรหัสพนักงาน');
            return;
        }

        try {
            let url = API + '/api/employees';
            let body = { name, employee_code: code, department: dept };

            if (editId) {
                url = API + '/api/employees/update';
                body.id = parseInt(editId);
            }

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            const result = await res.json();
            if (result.success || result.id) {
                closeModal();
                loadEmployees();
            } else {
                alert(result.error || 'เกิดข้อผิดพลาด');
            }
        } catch (e) {
            alert('เชื่อมต่อไม่ได้');
        }
    });

    // Global functions
    window.editEmployee = function (id, name, code, dept) {
        document.getElementById('modalTitle').textContent = 'แก้ไขพนักงาน';
        document.getElementById('editEmployeeId').value = id;
        document.getElementById('empName').value = name;
        document.getElementById('empCode').value = code;
        document.getElementById('empDept').value = dept;
        document.getElementById('employeeModal').style.display = 'flex';
    };

    window.deleteEmployee = async function (id, name) {
        if (!confirm(`ต้องการลบพนักงาน "${name}" ใช่หรือไม่?`)) return;
        try {
            const res = await fetch(API + '/api/employees/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const result = await res.json();
            if (result.success) loadEmployees();
            else alert(result.error || 'ลบไม่สำเร็จ');
        } catch (e) {
            alert('เชื่อมต่อไม่ได้');
        }
    };

    // ============ SETTINGS ============
    async function loadSettings() {
        try {
            const res = await fetch(API + '/api/settings');
            const data = await res.json();
            if (data.work_start_time) document.getElementById('settingStartTime').value = data.work_start_time;
            if (data.late_threshold_minutes) document.getElementById('settingThreshold').value = data.late_threshold_minutes;

            // Show connection info
            const host = window.location.hostname;
            const port = window.location.port || '8080';
            const url = `http://${host}:${port}`;
            document.getElementById('mobileUrl').textContent = url;
            document.getElementById('serverIp').textContent = `${host}:${port}`;
        } catch (e) {
            console.error('โหลดตั้งค่าผิดพลาด:', e);
        }
    }

    document.getElementById('btnSaveSettings').addEventListener('click', async () => {
        const startTime = document.getElementById('settingStartTime').value;
        const threshold = document.getElementById('settingThreshold').value;

        try {
            const res = await fetch(API + '/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    work_start_time: startTime,
                    late_threshold_minutes: threshold
                })
            });
            const result = await res.json();
            if (result.success) {
                alert('บันทึกการตั้งค่าเรียบร้อยแล้ว');
            }
        } catch (e) {
            alert('บันทึกไม่สำเร็จ');
        }
    });

    // ============ PHOTO MODAL ============
    window.showPhoto = function (url) {
        document.getElementById('photoPreview').src = url;
        document.getElementById('photoModal').style.display = 'flex';
    };
    document.getElementById('btnClosePhoto').addEventListener('click', () => {
        document.getElementById('photoModal').style.display = 'none';
    });

    // ============ UTILITIES ============
    function todayStr() {
        const now = new Date();
        return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function formatTime(ts) {
        if (!ts) return '-';
        // ts format: "2026-04-22 09:15:30"
        const parts = ts.split(' ');
        return parts.length > 1 ? parts[1] : ts;
    }

    function esc(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // ============ AUTO REFRESH (Fast Polling) ============
    refreshTimer = setInterval(() => {
        if (currentPage === 'dashboard') loadDashboard();
        else if (currentPage === 'checkins') loadCheckins();
    }, 2000); // refresh every 2 seconds for near real-time feel

    // ============ INIT ============
    loadDashboard();
    loadSettings();
})();
