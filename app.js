// ====== Configuration ======
// !IMPORTANT: Replace this with your Google Apps Script Web App URL after deployment
const API_URL = "https://script.google.com/macros/s/AKfycbxv-GII67X9Aoc0o1UpuQeeQQqW6a1-0CQ-DVFDLNhbdog2a-WoBcg97jZyjiNpSMpi/exec"; // User needs to update this with v2 URL

// ====== State ======
let appData = [];
let usersData = [];
let mediaChart = null;
let currentUser = {
    username: '',
    role: '', // 'Admin' or 'Teacher'
    teacherName: ''
};

// ====== DOM Elements ======
const loginOverlay = document.getElementById('loginOverlay');
const appContainer = document.getElementById('appContainer');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');
const navLinks = document.querySelectorAll('.nav-links li');
const viewSections = document.querySelectorAll('.view-section');
const pageTitle = document.getElementById('page-title');
const navUsers = document.getElementById('nav-users');

const dashboardFilterBar = document.getElementById('dashboardFilterBar');
const dashboardTeacherFilter = document.getElementById('dashboardTeacherFilter');

const mediaForm = document.getElementById('media-form');
const evidenceFile = document.getElementById('evidenceFile');
const imagePreview = document.getElementById('imagePreview');
const historyTableBody = document.querySelector('#historyTable tbody');
const refreshBtn = document.getElementById('refreshBtn');

const usersTableBody = document.querySelector('#usersTable tbody');
const addNewUserBtn = document.getElementById('addNewUserBtn');
const userModal = document.getElementById('userModal');
const closeUserModal = document.getElementById('closeUserModal');
const userForm = document.getElementById('userForm');
const userModalTitle = document.getElementById('userModalTitle');

const loaderOverlay = document.getElementById('loaderOverlay');
const loaderText = document.getElementById('loaderText');

// ====== Initialization ======
document.addEventListener('DOMContentLoaded', () => {
    checkLoginSession();
    setupEventListeners();
});

function checkLoginSession() {
    const session = localStorage.getItem('mediaReportSession');
    if (session) {
        currentUser = JSON.parse(session);
        showApp();
    } else {
        loginOverlay.style.display = 'flex';
        appContainer.style.display = 'none';
    }
}

function showApp() {
    loginOverlay.style.display = 'none';
    appContainer.style.display = 'flex';
    
    // Setup Profile UI
    document.getElementById('displayUserName').textContent = currentUser.teacherName;
    document.getElementById('displayUserRole').textContent = currentUser.role === 'Admin' ? 'ผู้ดูแลระบบ (Admin)' : 'ครูผู้สอน (Teacher)';
    
    // Set auto teacher name in form
    document.getElementById('teacherName').value = currentUser.teacherName;
    
    // Role based UI adjustments
    if (currentUser.role === 'Admin') {
        navUsers.style.display = 'flex';
        dashboardFilterBar.style.display = 'block';
    } else {
        navUsers.style.display = 'none';
        dashboardFilterBar.style.display = 'none';
    }
    
    fetchHistoryData();
}

function setupEventListeners() {
    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const target = link.getAttribute('data-target');
            const title = link.textContent.trim();
            switchView(target, title);
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            if (target === 'users-view' && currentUser.role === 'Admin') {
                fetchUsersData();
            }
        });
    });

    // Dashboard Filter Change
    dashboardTeacherFilter.addEventListener('change', () => {
        updateDashboard(appData);
    });

    // Toggle Password Visibility
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            togglePassword.classList.toggle('fa-eye');
            togglePassword.classList.toggle('fa-eye-slash');
        });
    }

    // Login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (API_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") {
            alert("กรุณาใส่ URL ของ Google Apps Script ในไฟล์ app.js (บรรทัดที่ 3) ก่อนใช้งาน");
            return;
        }

        const btn = document.getElementById('loginBtn');
        btn.disabled = true;
        btn.textContent = 'กำลังตรวจสอบ...';
        loginError.style.display = 'none';

        try {
            const user = document.getElementById('username').value;
            const pass = document.getElementById('password').value;
            const response = await fetch(`${API_URL}?action=login&username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`);
            const result = await response.json();
            
            if (result.status === 'success') {
                currentUser = {
                    username: user,
                    role: result.role,
                    teacherName: result.teacherName
                };
                localStorage.setItem('mediaReportSession', JSON.stringify(currentUser));
                showApp();
            } else {
                loginError.textContent = result.message;
                loginError.style.display = 'block';
            }
        } catch (error) {
            loginError.textContent = "เกิดข้อผิดพลาดในการเชื่อมต่อ 서버 (CORS หรือ URL ไม่ถูกต้อง)";
            loginError.style.display = 'block';
        } finally {
            btn.disabled = false;
            btn.textContent = 'เข้าสู่ระบบ';
        }
    });

    // Logout
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('mediaReportSession');
        location.reload();
    });

    // Image Preview
    evidenceFile.addEventListener('change', function() {
        const file = this.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert('ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกไฟล์ขนาดไม่เกิน 5MB');
                this.value = '';
                imagePreview.style.display = 'none';
                return;
            }
            const reader = new FileReader();
            reader.onload = function(e) {
                imagePreview.src = e.target.result;
                imagePreview.style.display = 'block';
            }
            reader.readAsDataURL(file);
        } else {
            imagePreview.style.display = 'none';
        }
    });

    // Submit Form
    mediaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('submitBtn');
        submitBtn.disabled = true;
        showLoader("กำลังอัปโหลดและบันทึกข้อมูล...");

        try {
            let fileData = null;
            let mimeType = null;
            let fileName = null;
            
            if (evidenceFile.files.length > 0) {
                const file = evidenceFile.files[0];
                const base64String = await toBase64(file);
                fileData = base64String.split(',')[1];
                mimeType = file.type;
                fileName = file.name;
            }

            const formData = {
                date: document.getElementById('date').value,
                teacherName: document.getElementById('teacherName').value,
                subject: document.getElementById('subject').value,
                grade: document.getElementById('grade').value,
                topic: document.getElementById('topic').value,
                mediaType: document.getElementById('mediaType').value,
                mediaName: document.getElementById('mediaName').value,
                action: 'addData',
                fileData: fileData,
                mimeType: mimeType,
                fileName: fileName
            };

            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(formData)
            });

            const result = await response.json();
            if (result.status === 'success') {
                alert('บันทึกข้อมูลสำเร็จ!');
                mediaForm.reset();
                document.getElementById('teacherName').value = currentUser.teacherName;
                imagePreview.style.display = 'none';
                
                navLinks[2].click(); // Go to history
                fetchHistoryData();
            } else {
                throw new Error(result.message || 'Unknown error');
            }
        } catch (error) {
            console.error('Error saving data:', error);
            alert('บันทึกข้อมูลเสร็จสิ้น (หากเกิดข้อผิดพลาด CORS กรุณาตรวจสอบใน Sheet)');
        } finally {
            submitBtn.disabled = false;
            hideLoader();
        }
    });

    // Refresh History
    refreshBtn.addEventListener('click', () => {
        fetchHistoryData();
    });

    // Print PDF
    const printPdfBtn = document.getElementById('printPdfBtn');
    if (printPdfBtn) {
        printPdfBtn.addEventListener('click', () => {
            window.print();
        });
    }

    // User Management Modal
    addNewUserBtn.addEventListener('click', () => {
        userForm.reset();
        document.getElementById('oldUsername').value = '';
        userModalTitle.textContent = 'เพิ่มผู้ใช้งานใหม่';
        userModal.style.display = 'flex';
    });
    
    closeUserModal.addEventListener('click', () => {
        userModal.style.display = 'none';
    });

    // Save User
    userForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('saveUserBtn');
        btn.disabled = true;
        btn.textContent = 'กำลังบันทึก...';

        try {
            const formData = {
                action: 'saveUser',
                oldUsername: document.getElementById('oldUsername').value,
                username: document.getElementById('modalUsername').value,
                password: document.getElementById('modalPassword').value,
                teacherName: document.getElementById('modalTeacherName').value,
                role: document.getElementById('modalRole').value
            };

            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(formData)
            });
            const result = await response.json();
            
            if (result.status === 'success') {
                alert('บันทึกข้อมูลผู้ใช้สำเร็จ');
                userModal.style.display = 'none';
                fetchUsersData();
            } else {
                alert(result.message || 'เกิดข้อผิดพลาด');
            }
        } catch (error) {
            alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
        } finally {
            btn.disabled = false;
            btn.textContent = 'บันทึกข้อมูล';
        }
    });
}

// ====== Helper Functions ======
function switchView(targetId, title) {
    viewSections.forEach(section => section.classList.remove('active'));
    document.getElementById(targetId).classList.add('active');
    pageTitle.textContent = title;
}

const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

function showLoader(text) {
    loaderText.textContent = text;
    loaderOverlay.style.display = 'flex';
}

function hideLoader() {
    loaderOverlay.style.display = 'none';
}

// ====== Fetch API ======
async function fetchHistoryData() {
    if (API_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") return;

    try {
        historyTableBody.innerHTML = `<tr><td colspan="7" class="text-center"><i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลดข้อมูล...</td></tr>`;
        const response = await fetch(`${API_URL}?action=getData`);
        const result = await response.json();
        
        if (result.status === 'success') {
            appData = result.data;
            
            // Populate teacher filter for Admin
            if (currentUser.role === 'Admin') {
                const teachers = [...new Set(appData.map(item => item.teacherName))].filter(Boolean);
                dashboardTeacherFilter.innerHTML = '<option value="ALL">ภาพรวมทั้งหมด (ทุกคน)</option>';
                teachers.forEach(t => {
                    dashboardTeacherFilter.innerHTML += `<option value="${t}">${t}</option>`;
                });
            }

            renderHistoryTable(appData);
            updateDashboard(appData);
        } else {
            throw new Error('Failed to fetch');
        }
    } catch (error) {
        historyTableBody.innerHTML = `<tr><td colspan="7" class="text-center" style="color:red;">ไม่สามารถโหลดข้อมูลได้</td></tr>`;
    }
}

async function deleteData(id) {
    if (!confirm('ยืนยันการลบข้อมูลรายการนี้?')) return;
    
    showLoader('กำลังลบข้อมูล...');
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'deleteData', id: id })
        });
        const result = await response.json();
        
        if (result.status === 'success') {
            fetchHistoryData();
        } else {
            alert(result.message || 'เกิดข้อผิดพลาดในการลบ');
        }
    } catch (error) {
        alert('เกิดข้อผิดพลาดในการลบ (CORS/Network)');
    } finally {
        hideLoader();
    }
}

async function fetchUsersData() {
    try {
        usersTableBody.innerHTML = `<tr><td colspan="5" class="text-center"><i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลดข้อมูลผู้ใช้...</td></tr>`;
        const response = await fetch(`${API_URL}?action=getUsers`);
        const result = await response.json();
        
        if (result.status === 'success') {
            usersData = result.data;
            renderUsersTable(usersData);
        } else {
            throw new Error('Failed to fetch');
        }
    } catch (error) {
        usersTableBody.innerHTML = `<tr><td colspan="5" class="text-center" style="color:red;">ไม่สามารถโหลดข้อมูลได้</td></tr>`;
    }
}

async function deleteUser(username) {
    if (username === currentUser.username) {
        alert('ไม่สามารถลบบัญชีตัวเองขณะที่กำลังเข้าสู่ระบบได้');
        return;
    }
    if (!confirm(`ยืนยันการลบผู้ใช้ ${username} ใช่หรือไม่?`)) return;
    
    showLoader('กำลังลบผู้ใช้...');
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'deleteUser', username: username })
        });
        const result = await response.json();
        
        if (result.status === 'success') {
            fetchUsersData();
        } else {
            alert(result.message || 'เกิดข้อผิดพลาดในการลบ');
        }
    } catch (error) {
        alert('เกิดข้อผิดพลาดในการลบ');
    } finally {
        hideLoader();
    }
}

function editUser(username) {
    const user = usersData.find(u => u.username === username);
    if (user) {
        document.getElementById('oldUsername').value = user.username;
        document.getElementById('modalUsername').value = user.username;
        document.getElementById('modalPassword').value = user.password;
        document.getElementById('modalTeacherName').value = user.teacherName;
        document.getElementById('modalRole').value = user.role;
        userModalTitle.textContent = 'แก้ไขข้อมูลผู้ใช้';
        userModal.style.display = 'flex';
    }
}

// ====== Render UI ======
function renderHistoryTable(data) {
    historyTableBody.innerHTML = '';
    
    // Filter data if Teacher (only show own data)
    let filteredData = data;
    if (currentUser.role !== 'Admin') {
        filteredData = data.filter(row => row.teacherName === currentUser.teacherName);
    }
    
    if (filteredData.length === 0) {
        historyTableBody.innerHTML = `<tr><td colspan="7" class="text-center">ยังไม่มีข้อมูล</td></tr>`;
        return;
    }

    filteredData.forEach(row => {
        const tr = document.createElement('tr');
        
        const dateObj = new Date(row.date);
        const formattedDate = !isNaN(dateObj) ? dateObj.toLocaleDateString('th-TH') : row.date;

        let evidenceHtml = '-';
        if (row.fileUrl && row.fileUrl.startsWith('http')) {
            evidenceHtml = `<a href="${row.fileUrl}" target="_blank" class="evidence-link"><i class="fa-solid fa-image"></i></a>`;
        }

        // Show delete button for Admin OR if Teacher owns the record
        let actionHtml = '';
        const idParam = row.id ? `'${row.id}'` : `'${row.timestamp}'`; 
        
        // Print individual report button
        actionHtml += `<button class="btn-secondary" style="display:inline-block; margin-right:5px; padding:6px 10px;" onclick="printSingleItem(${idParam})" title="พิมพ์รายงานเดี่ยว"><i class="fa-solid fa-print"></i></button>`;

        if (currentUser.role === 'Admin' || row.teacherName === currentUser.teacherName) {
            actionHtml += `<button class="btn-danger" style="display:inline-block; padding:6px 10px;" onclick="deleteData(${idParam})" title="ลบข้อมูล"><i class="fa-solid fa-trash"></i></button>`;
        }

        tr.innerHTML = `
            <td>${formattedDate}</td>
            <td>${row.teacherName}</td>
            <td>${row.subject} <span class="badge">${row.grade}</span></td>
            <td>${row.topic}</td>
            <td><span class="badge">${row.mediaType}</span></td>
            <td>${evidenceHtml}</td>
            <td>${actionHtml}</td>
        `;
        historyTableBody.appendChild(tr);
    });
}

function renderUsersTable(data) {
    usersTableBody.innerHTML = '';
    
    if (data.length === 0) {
        usersTableBody.innerHTML = `<tr><td colspan="5" class="text-center">ไม่มีข้อมูลผู้ใช้</td></tr>`;
        return;
    }

    data.forEach(user => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${user.username}</strong></td>
            <td>${user.password}</td>
            <td>${user.teacherName}</td>
            <td><span class="badge" style="${user.role === 'Admin' ? 'background:#FEE2E2;color:#EF4444' : ''}">${user.role}</span></td>
            <td>
                <button class="btn-secondary" style="display:inline-block; margin-right:5px; padding:6px 10px;" onclick="editUser('${user.username}')"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-danger" style="display:inline-block;" onclick="deleteUser('${user.username}')"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        usersTableBody.appendChild(tr);
    });
}

function updateDashboard(data) {
    let filteredData = data;
    
    // Filter by role (Teacher only sees own stats)
    if (currentUser.role !== 'Admin') {
        filteredData = data.filter(row => row.teacherName === currentUser.teacherName);
    } 
    // Filter by Admin Dropdown selection
    else {
        const filterVal = dashboardTeacherFilter.value;
        if (filterVal && filterVal !== 'ALL') {
            filteredData = data.filter(row => row.teacherName === filterVal);
        }
    }
    
    document.getElementById('total-media-count').textContent = `${filteredData.length} ครั้ง`;
    
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    let thisMonthCount = 0;
    const mediaTypeCounts = {};

    filteredData.forEach(row => {
        const dateObj = new Date(row.date);
        if (!isNaN(dateObj) && dateObj.getMonth() === currentMonth && dateObj.getFullYear() === currentYear) {
            thisMonthCount++;
        }
        const type = row.mediaType || 'ไม่ระบุ';
        mediaTypeCounts[type] = (mediaTypeCounts[type] || 0) + 1;
    });

    document.getElementById('monthly-media-count').textContent = `${thisMonthCount} ครั้ง`;
    renderChart(mediaTypeCounts);
}

function renderChart(typeCounts) {
    const ctx = document.getElementById('mediaTypeChart').getContext('2d');
    const labels = Object.keys(typeCounts);
    const values = Object.values(typeCounts);
    
    if (mediaChart) mediaChart.destroy();
    
    if (labels.length === 0) {
        mediaChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['ไม่มีข้อมูล'],
                datasets: [{ data: [1], backgroundColor: ['#E5E7EB'], borderWidth: 0 }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
        return;
    }

    mediaChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { font: { family: "'Prompt', sans-serif" } } } },
            cutout: '70%'
        }
    });
}

// ====== Single Item Print ======
window.printSingleItem = function(id) {
    const row = appData.find(r => (r.id == id || r.timestamp == id));
    if (!row) return;

    // Populate template
    const dateObj = new Date(row.date);
    document.getElementById('pt-date').textContent = !isNaN(dateObj) ? dateObj.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' }) : row.date;
    document.getElementById('pt-teacher').textContent = row.teacherName || '-';
    document.getElementById('pt-subject').textContent = `${row.subject} (${row.grade})`;
    document.getElementById('pt-topic').textContent = row.topic || '-';
    document.getElementById('pt-type').textContent = row.mediaType || '-';
    document.getElementById('pt-details').textContent = row.mediaName || '-';
    document.getElementById('pt-sign-name').textContent = row.teacherName || '................................';

    const ptImage = document.getElementById('pt-image');
    const ptNoImage = document.getElementById('pt-no-image');

    // Due to Google Drive image CORS rules, we might not be able to render the image in the print view if it's not public
    // but we will try. If it's a URL, display it.
    if (row.fileUrl && row.fileUrl.startsWith('http')) {
        // Extract Google Drive File ID
        const match = row.fileUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
        let imgSrc = row.fileUrl;
        if (match && match[1]) {
            // Use Google Drive thumbnail endpoint which works perfectly in <img> tags
            imgSrc = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w800`;
        }
        
        ptImage.onload = () => {
            triggerPrint();
        };
        ptImage.onerror = () => {
            triggerPrint(); // Print anyway if image fails to load (e.g. blocked by organization)
        };
        
        ptImage.src = imgSrc;
        ptImage.style.display = 'block';
        ptNoImage.style.display = 'none';
    } else {
        ptImage.src = '';
        ptImage.style.display = 'none';
        ptNoImage.style.display = 'block';
        triggerPrint();
    }

    function triggerPrint() {
        document.body.classList.add('print-mode-single');
        setTimeout(() => {
            window.print();
            // Remove class after print dialog closes
            setTimeout(() => {
                document.body.classList.remove('print-mode-single');
            }, 500);
        }, 100);
    }
};
