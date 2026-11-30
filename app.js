
let employees = [];
let currentUser = null;
let detailEmployeeId = null;
let canManageEmployees = false;

const $ = (id) => document.getElementById(id);

const fields = [
    "nik",
    "name",
    "gender",
    "birthPlace",
    "birthDate",
    "religion",
    "office",
    "phone",
    "email",
    "address",
    "education",
    "department",
    "position",
    "joinDate",
    "status"
];

let myIdCardEmployee = null;
let myIdCardPhotoReady = false;
let myIdCardQrToken = "";

function showMyIdCardError(message) {
    $("myIdCardLoading").hidden = true;
    $("myIdCardError").textContent = message;
    $("downloadMyIdCard").disabled = true;
}

function loadCardImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Gambar tidak dapat dimuat."));
        img.src = src;
    });
}

function drawIdCardCover(ctx, img, x, y, w, h) {
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale, sh = h / scale;
    const sx = (img.width - sw) / 2, sy = Math.max(0, (img.height - sh) * 0.18);
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawIdCardText(ctx, text, y, font, color, maxWidth = 1040) {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let value = String(text || "—");
    while (ctx.measureText(value).width > maxWidth && value.length > 4) value = value.slice(0, -2) + "…";
    ctx.fillText(value, 600, y);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}

async function loadMyIdCard() {
    $("myIdCardLoading").hidden = false;
    $("myIdCardError").textContent = "";
    $("myIdCardPreview").hidden = true;
    $("downloadMyIdCard").disabled = true;
    const result = await apiRequest("/api/my-id-card", { method: "GET" });
    myIdCardEmployee = result.employee;
    myIdCardQrToken = result.employee.qrToken || "";
    const e = myIdCardEmployee;
    $("myIdCardName").textContent = e.name || "—";
    $("myIdCardNik").textContent = e.nik || "—";
    $("myIdCardPosition").textContent = e.position || "—";
    $("myIdCardDepartment").textContent = e.department || "—";
    $("myIdCardInitials").textContent = initials(e.name || "HR");
    const photo = $("myIdCardPhoto");
    photo.hidden = true;
    $("myIdCardInitials").hidden = false;
    myIdCardPhotoReady = false;
    photo.onload = () => { myIdCardPhotoReady = true; photo.hidden = false; $("myIdCardInitials").hidden = true; };
    photo.onerror = () => { myIdCardPhotoReady = false; photo.hidden = true; $("myIdCardInitials").hidden = false; };
    photo.removeAttribute("src");
    if (e.photoDataUrl) photo.src = e.photoDataUrl;
    $("myIdCardLoading").hidden = true;
    $("myIdCardPreview").hidden = false;
    const qrBox = $("myIdCardQr");
    qrBox.innerHTML = "";
    if (myIdCardQrToken && typeof QRCode !== "undefined") {
        new QRCode(qrBox, {
            text: new URL(`/profile.html?token=${encodeURIComponent(myIdCardQrToken)}`, window.location.origin).toString(),
            width: 150,
            height: 150,
            correctLevel: QRCode.CorrectLevel.H
        });
    }
    $("downloadMyIdCard").disabled = false;
}

$("downloadMyIdCard").addEventListener("click", async () => {
    if (!myIdCardEmployee || !currentUser) return;
    const button = $("downloadMyIdCard");
    button.disabled = true; button.textContent = "Menyiapkan gambar...";
    try {
        const e = myIdCardEmployee;
        const canvas = document.createElement("canvas");
        canvas.width = 1200; canvas.height = 1800;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#f3f6fb"; ctx.fillRect(0, 0, 1200, 1800);
        const x = 35, y = 35, w = 1130, h = 1730, radius = 34;
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#e5eaf2"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
        try {
            const watermark = await loadCardImage("/api/public-company-logo");
            ctx.globalAlpha = .045; ctx.drawImage(watermark, 350, 690, 500, 500);
        } catch (error) {}
        ctx.globalAlpha = 1; ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, w, 245);
        try {
            const logo = await loadCardImage("/api/public-company-logo");
            ctx.drawImage(logo, 600 - 59, 75, 118, 118);
        } catch (error) {}
        drawIdCardText(ctx, "PT PUTRANATA ADI MANDIRI", 235, "bold 38px Arial", "#24344d", 1050);
        drawIdCardText(ctx, "Employee Profile", 282, "28px Arial", "#8793a6");
        ctx.strokeStyle = "#edf0f5"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(85, 330); ctx.lineTo(1115, 330); ctx.stroke();
        drawIdCardText(ctx, "EMPLOYEE INFORMATION", 410, "bold 28px Arial", "#8793a6", 1050);
        const photoW = 360, photoH = 480, photoX = 420, photoY = 465;
        ctx.fillStyle = "#eaf0ff"; ctx.fillRect(photoX, photoY, photoW, photoH);
        const photoSource = e.photoDataUrl || "";
        if (photoSource) {
            try {
                const photo = await loadCardImage(photoSource);
                drawIdCardCover(ctx, photo, photoX, photoY, photoW, photoH);
            } catch (error) {
                ctx.fillStyle = "#3569e8"; ctx.font = "bold 72px Arial"; ctx.textAlign = "center";
                ctx.fillText(initials(e.name || "HR"), 600, 720); ctx.textAlign = "left";
            }
        } else {
            ctx.fillStyle = "#3569e8"; ctx.font = "bold 72px Arial"; ctx.textAlign = "center";
            ctx.fillText(initials(e.name || "HR"), 600, 720); ctx.textAlign = "left";
        }
        drawIdCardText(ctx, e.name, 1010, "bold 48px Arial", "#24344d", 1050);
        drawIdCardText(ctx, "Employee ID: " + (e.nik || "—"), 1075, "30px Arial", "#7b8799", 1050);
        ctx.strokeStyle = "#edf0f5"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(100, 1140); ctx.lineTo(1100, 1140); ctx.stroke();
        drawIdCardText(ctx, "Position", 1215, "26px Arial", "#7b8799");
        drawIdCardText(ctx, e.position, 1270, "bold 36px Arial", "#263752", 1050);
        ctx.strokeStyle = "#edf0f5"; ctx.beginPath(); ctx.moveTo(100, 1325); ctx.lineTo(1100, 1325); ctx.stroke();
        drawIdCardText(ctx, "Division", 1320, "26px Arial", "#7b8799");
        drawIdCardText(ctx, e.department, 1370, "bold 36px Arial", "#263752", 1050);
        if (myIdCardQrToken && typeof QRCode !== "undefined") {
            const qrHolder = document.createElement("div");
            new QRCode(qrHolder, {
                text: new URL(`/profile.html?token=${encodeURIComponent(myIdCardQrToken)}`, window.location.origin).toString(),
                width: 180,
                height: 180,
                correctLevel: QRCode.CorrectLevel.H
            });
            const qrCanvas = qrHolder.querySelector("canvas");
            if (qrCanvas) {
                const qrSize = 150;
                const qrX = (1200 - qrSize) / 2;
                const qrY = 1430;
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
                ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
            }
        }
        ctx.fillStyle = "#fbfcfe"; ctx.fillRect(x, 1635, w, 130);
        drawIdCardText(ctx, "Scan QR Code to View Employee Profile", 1680, "22px Arial", "#7b8799", 1050);
        drawIdCardText(ctx, "PT Putranata Adi Mandiri", 1720, "20px Arial", "#9aa5b5", 1050);
        ctx.restore();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("Gagal membuat file gambar.");
        const url = URL.createObjectURL(blob), link = document.createElement("a");
        link.href = url;
        link.download = "Employee-Profile-" + String(e.nik || e.id || "employee").replace(/[^a-z0-9_-]/gi, "_") + ".png";
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (error) {
        showToast(error.message || "Gagal mengunduh ID Card.");
    } finally {
        button.disabled = false; button.textContent = "Download ID Card (PNG)";
    }
});

// ======================================
// API CLOUDFLARE WORKER + D1
// ======================================

async function apiRequest(path, options = {}) {
    const response = await fetch(path, {
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(result.message || "Permintaan ke server gagal.");
        error.status = response.status;
        throw error;
    }
    return result;
}

async function loadEmployees() {
    if (currentUser?.role === "user") {
        // Akun User hanya mengambil profil miliknya sendiri dari endpoint terautentikasi.
        const result = await apiRequest("/api/my-employee", { method: "GET" });
        employees = result.employee ? [result.employee] : [];
    } else {
        const result = await apiRequest("/api/employees", { method: "GET" });
        employees = Array.isArray(result.employees) ? result.employees : [];
    }
    refresh();
}

async function loadUsers() {
    if (currentUser?.role !== "admin") {
        throw new Error("Hanya Admin yang dapat mengakses manajemen pengguna.");
    }
    const result = await apiRequest("/api/users", { method: "GET" });
    renderUsers(Array.isArray(result.users) ? result.users : []);
}

async function loadCurrentUser() {
    const result = await apiRequest("/api/me", { method: "GET" });
    currentUser = result.user;
    canManageEmployees = ["admin", "hr"].includes(currentUser.role);
    const name = currentUser.fullName || currentUser.username || "User";
    $("userName").textContent = name;
    $("userRole").textContent = String(currentUser.role || "user").toUpperCase();
    $("userAvatar").textContent = initials(name);
    document.querySelectorAll("[data-manage-only]").forEach(el => el.hidden = !canManageEmployees);
    document.querySelectorAll("[data-user-only]").forEach(el => el.hidden = currentUser.role !== "user");
    document.querySelectorAll("[data-admin-only]").forEach(el => el.hidden = currentUser.role !== "admin");
    const employeeNav = document.querySelector('.nav-item[data-page="employees"]');
    if (employeeNav) employeeNav.lastChild.textContent = currentUser.role === "user"
        ? " Karyawan Saya"
        : " Daftar Karyawan";
    $("storageStatus").textContent = "Cloudflare D1";
}

const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
const SESSION_HEARTBEAT_MS = 5 * 60 * 1000;
let idleTimeoutId = null;
let sessionHeartbeatId = null;
let lastUserActivity = 0;

const activityEvents = ["pointerdown", "keydown", "mousemove", "scroll", "touchstart"];

function stopSessionMonitoring() {
    if (idleTimeoutId) clearTimeout(idleTimeoutId);
    if (sessionHeartbeatId) clearInterval(sessionHeartbeatId);
    idleTimeoutId = null;
    sessionHeartbeatId = null;
    activityEvents.forEach(eventName =>
        document.removeEventListener(eventName, registerUserActivity)
    );
}

function scheduleIdleTimeout() {
    if (idleTimeoutId) clearTimeout(idleTimeoutId);
    idleTimeoutId = setTimeout(expireIdleSession, IDLE_TIMEOUT_MS);
}

function registerUserActivity() {
    if (!currentUser) return;
    lastUserActivity = Date.now();
    scheduleIdleTimeout();
}

async function expireIdleSession() {
    stopSessionMonitoring();
    try {
        await apiRequest("/api/logout", { method: "POST", body: "{}" });
    } catch (error) {
        console.warn("Idle logout:", error);
    }

    currentUser = null;
    employees = [];
    canManageEmployees = false;
    document.body.classList.remove("authenticated");
    document.body.classList.add("auth-pending");
    $("loginPassword").value = "";
    $("loginError").textContent = "Sesi berakhir karena tidak ada aktivitas selama 20 menit. Silakan login kembali.";
}

function startSessionMonitoring() {
    stopSessionMonitoring();
    lastUserActivity = Date.now();
    scheduleIdleTimeout();

    activityEvents.forEach(eventName =>
        document.addEventListener(eventName, registerUserActivity, { passive: true })
    );

    // Memperpanjang sesi di server selama pengguna masih aktif.
    sessionHeartbeatId = setInterval(async () => {
        if (!currentUser) return;
        if (Date.now() - lastUserActivity >= IDLE_TIMEOUT_MS) {
            await expireIdleSession();
            return;
        }
        if (document.visibilityState !== "visible") return;

        try {
            await apiRequest("/api/me", { method: "GET" });
        } catch (error) {
            if (error.status === 401) {
                stopSessionMonitoring();
                currentUser = null;
                employees = [];
                document.body.classList.remove("authenticated");
                document.body.classList.add("auth-pending");
                $("loginPassword").value = "";
                $("loginError").textContent = "Sesi login telah berakhir. Silakan login kembali.";
            }
        }
    }, SESSION_HEARTBEAT_MS);
}

async function initializeApplication() {
    document.body.classList.add("auth-pending");
    try {
        await loadCurrentUser();
        await loadEmployees();
        document.body.classList.remove("auth-pending");
        document.body.classList.add("authenticated");
        showPage(currentUser.role === "user" ? "attendance" : "dashboard");
        startSessionMonitoring();
        if (birthdayNotificationTimer) clearInterval(birthdayNotificationTimer);
        birthdayNotificationTimer = setInterval(renderBirthdayReminders, 60000);
    } catch (error) {
        stopSessionMonitoring();
        currentUser = null;
        document.body.classList.remove("authenticated");
        document.body.classList.add("auth-pending");
        $("loginError").textContent = error.status === 401
            ? `Sesi tidak dapat diverifikasi oleh server: ${error.message || "Silakan login kembali."}`
            : (error.message || "Tidak dapat terhubung ke server.");
    }
}

$("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    $("loginError").textContent = "";
    $("loginSubmit").disabled = true;
    $("loginSubmit").textContent = "Memproses...";
    try {
        await apiRequest("/api/login", {
            method: "POST",
            body: JSON.stringify({ username: $("loginUsername").value.trim(), password: $("loginPassword").value })
        });
        $("loginForm").reset();
        await initializeApplication();
        if (!currentUser) {
            throw new Error($("loginError").textContent || "Login gagal saat memuat sesi pengguna.");
        }
    } catch (error) {
        $("loginError").textContent = error.message || "Login gagal.";
    } finally {
        $("loginSubmit").disabled = false;
        $("loginSubmit").textContent = "Masuk ke PeopleDesk";
    }
});

$("logoutButton").addEventListener("click", async () => {
    stopSessionMonitoring();
    if (birthdayNotificationTimer) clearInterval(birthdayNotificationTimer);
    birthdayNotificationTimer = null;
    try { await apiRequest("/api/logout", { method: "POST", body: "{}" }); }
    catch (error) { console.error("Logout:", error); }
    currentUser = null;
    employees = [];
    canManageEmployees = false;
    document.body.classList.remove("authenticated");
    document.body.classList.add("auth-pending");
    $("loginPassword").value = "";
    $("loginError").textContent = "Anda telah keluar dari aplikasi.";
});

// ======================================
// FUNGSI BANTUAN
// ======================================

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

function initials(name = "") {
    return name.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0] || "")
        .join("")
        .toUpperCase() || "?";
}

function formatDate(value) {
    if (!value) return "—";

    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
}

function statusClass(status) {
    return status === "Tetap"
        ? "status-tetap"
        : status === "Kontrak"
            ? "status-kontrak"
            : "status-magang";
}

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

// ======================================
// NAVIGASI HALAMAN
// ======================================

function showPage(page) {
    document.querySelectorAll(".page").forEach(el => {
        el.classList.remove("active");
    });

    const targetPage = $(page + "Page");

    if (!targetPage) return;

    targetPage.classList.add("active");

    document.querySelectorAll(".nav-item").forEach(el => {
        el.classList.toggle("active", el.dataset.page === page);
    });

    if (["users", "audit"].includes(page) && currentUser?.role !== "admin") {
        showPage("attendance");
        return;
    }
    if (!canManageEmployees && ["dashboard", "departments", "calendar", "reports"].includes(page)) {
        showPage("attendance");
        return;
    }

    $("pageTitle").textContent = ({
        dashboard: "Dashboard",
        employees: "Daftar Karyawan",
        users: "Manajemen Pengguna",
        audit: "Audit Log Aktivitas",
        attendance: "Absensi",
        leave: "Pengajuan Cuti",
        profile: "Profil Saya",
        idcard: "ID Card Saya",
        settings: "Pengaturan"
    })[page] || "Dashboard";

    $("sidebar").classList.remove("open");

    if (page === "employees") {
        if (currentUser?.role === "user") {
            const ownEmployee = employees[0];
            if (ownEmployee) {
                $("pageTitle").textContent = "Karyawan Saya";
                openDetail(ownEmployee);
            } else {
                showToast("Data karyawan belum terhubung dengan akun Anda. Hubungi Admin/HR.");
            }
        } else {
            renderEmployees();
        }
    }
    if (page === "users") loadUsers().catch(error => showToast(error.message || "Gagal memuat akun pengguna."));
    if (page === "audit") loadAuditLogs().catch(error => showToast(error.message || "Gagal memuat Audit Log."));
    if (page === "idcard") loadMyIdCard().catch(error => showMyIdCardError(error.message || "Gagal memuat ID Card."));

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
        showPage(btn.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(btn => {
    btn.addEventListener("click", () => {
        showPage(btn.dataset.go);
    });
});

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

// ======================================
// MANAJEMEN PENGGUNA (ADMIN)
// ======================================

let managedUsers = [];

function renderUsers(users) {
    managedUsers = users;
    $("userTableCount").textContent = `${users.length} akun terdaftar`;
    $("emptyUsersState").hidden = users.length !== 0;
    $("userTable").innerHTML = users.map(account => `
        <tr>
            <td><div class="person-cell"><div class="person-avatar">${escapeHTML(initials(account.fullName))}</div>${escapeHTML(account.fullName)}</div></td>
            <td>${escapeHTML(account.username)}</td>
            <td><span class="role-chip role-${escapeHTML(account.role)}">${escapeHTML(account.role.toUpperCase())}</span></td>
            <td><span class="account-status ${account.isActive ? "is-active" : "is-inactive"}">${account.isActive ? "Aktif" : "Nonaktif"}</span></td>
            <td><div class="actions"><button class="action-btn" data-edit-user="${escapeHTML(account.id)}">Kelola</button><button class="action-btn delete" data-delete-user="${escapeHTML(account.id)}">Hapus</button></div></td>
        </tr>
    `).join("");
}

function openUserModal(account = null) {
    $("userForm").reset();
    $("userFormError").textContent = "";
    $("userEditId").value = account?.id || "";
    $("userModalTitle").textContent = account ? "Edit Akun Pengguna" : "Tambah Pengguna";
    $("saveUserBtn").textContent = account ? "Simpan Perubahan" : "Buat Akun";
    $("accountFullName").value = account?.fullName || "";
    $("accountUsername").value = account?.username || "";
    $("accountUsername").readOnly = false;
    $("accountRole").value = account?.role || "user";
    $("accountActive").value = account?.isActive ? "1" : "0";
    $("accountActive").disabled = !account;
    $("accountPassword").value = "";
    $("accountPassword").required = !account;
    $("accountPassword").placeholder = account ? "Kosongkan jika tidak ingin mengubah password" : "Minimal 6 karakter";
    $("passwordHint").textContent = account
        ? "Opsional saat edit. Isi minimal 6 karakter jika ingin mengganti password."
        : "Wajib diisi, minimal 6 karakter.";
    $("userModal").hidden = false;
    document.body.style.overflow = "hidden";
}

function closeUserModal() {
    $("userModal").hidden = true;
    document.body.style.overflow = "";
}

$("addUserBtn").addEventListener("click", () => {
    if (currentUser?.role !== "admin") return showToast("Akses hanya untuk Admin.");
    openUserModal();
});

["closeUserModal", "cancelUserModal"].forEach(id => {
    $(id).addEventListener("click", closeUserModal);
});

$("userModal").addEventListener("click", event => {
    if (event.target === $("userModal")) closeUserModal();
});

$("userTable").addEventListener("click", async event => {
    if (currentUser?.role !== "admin") return;
    const deleteButton = event.target.closest("[data-delete-user]");
    if (deleteButton) {
        const account = managedUsers.find(item => item.id === deleteButton.dataset.deleteUser);
        if (!account) return;
        if (String(account.id) === String(currentUser.id)) {
            return showToast("Anda tidak dapat menghapus akun yang sedang digunakan.");
        }
        const confirmed = window.confirm(
            `Hapus akun "${account.fullName}" (username: ${account.username})?\\n\\nAkun tidak dapat digunakan lagi untuk login. Data karyawan dan riwayat absensi tidak ikut dihapus.`
        );
        if (!confirmed) return;
        deleteButton.disabled = true;
        deleteButton.textContent = "Menghapus...";
        try {
            const result = await apiRequest(`/api/users/${encodeURIComponent(account.id)}`, { method: "DELETE" });
            await loadUsers();
            showToast(result.message || "Akun berhasil dihapus.");
        } catch (error) {
            showToast(error.message || "Gagal menghapus akun.");
            deleteButton.disabled = false;
            deleteButton.textContent = "Hapus";
        }
        return;
    }
    const editButton = event.target.closest("[data-edit-user]");
    if (!editButton) return;
    const account = managedUsers.find(item => item.id === editButton.dataset.editUser);
    if (account) openUserModal(account);
});

$("userForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (currentUser?.role !== "admin") return showToast("Akses hanya untuk Admin.");

    const id = $("userEditId").value;
    const password = $("accountPassword").value;
    if ((!id && password.length < 6) || (password && password.length < 6)) {
        $("userFormError").textContent = "Password harus minimal 6 karakter.";
        return;
    }

    const payload = {
        fullName: $("accountFullName").value.trim(),
        username: $("accountUsername").value.trim(),
        password,
        role: $("accountRole").value
    };

    if (id) {
        payload.isActive = $("accountActive").value === "1";
    }

    $("saveUserBtn").disabled = true;
    $("saveUserBtn").textContent = "Menyimpan...";
    $("userFormError").textContent = "";

    try {
        const result = await apiRequest(id ? `/api/users/${encodeURIComponent(id)}` : "/api/users", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });
        closeUserModal();
        await loadUsers();
        showToast(result.message || "Akun berhasil disimpan.");
    } catch (error) {
        $("userFormError").textContent = error.message || "Gagal menyimpan akun.";
    } finally {
        $("saveUserBtn").disabled = false;
        $("saveUserBtn").textContent = id ? "Simpan Perubahan" : "Buat Akun";
    }
});

// ======================================
// DASHBOARD
// ======================================


/* PENGINGAT ULANG TAHUN KARYAWAN */
let birthdayNotificationTimer = null;
function localDateKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function getBirthdayReminders() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return employees.filter(employee => /^\d{4}-\d{2}-\d{2}$/.test(employee.birthDate || ""))
        .map(employee => {
            const parts = employee.birthDate.split("-");
            const month = Number(parts[1]), day = Number(parts[2]);
            let nextBirthday = new Date(today.getFullYear(), month - 1, day);
            if (Date.UTC(nextBirthday.getFullYear(), nextBirthday.getMonth(), nextBirthday.getDate()) < todayUtc) {
                nextBirthday = new Date(today.getFullYear() + 1, month - 1, day);
            }
            const birthdayUtc = Date.UTC(nextBirthday.getFullYear(), nextBirthday.getMonth(), nextBirthday.getDate());
            return { ...employee, nextBirthday, daysUntil: Math.round((birthdayUtc - todayUtc) / 86400000) };
        })
        .filter(item => item.daysUntil <= 30)
        .sort((a, b) => a.daysUntil - b.daysUntil || (a.name || "").localeCompare(b.name || ""));
}
function renderBirthdayReminders() {
    const reminders = getBirthdayReminders();
    const todayCount = reminders.filter(item => item.daysUntil === 0).length;
    const h3Count = reminders.filter(item => item.daysUntil === 3).length;
    $("birthdaySummary").textContent = todayCount || h3Count
        ? todayCount + " ulang tahun hari ini · " + h3Count + " ulang tahun dalam 3 hari"
        : "Tidak ada ulang tahun hari ini atau dalam 3 hari ke depan.";
    $("birthdayList").innerHTML = reminders.length ? reminders.map(item => {
        const dateText = item.nextBirthday.toLocaleDateString("id-ID", { day: "2-digit", month: "long" });
        const label = item.daysUntil === 0 ? "Hari ini" : item.daysUntil === 3 ? "H-3" : "H-" + item.daysUntil;
        const tagClass = item.daysUntil === 0 ? "birthday-today" : item.daysUntil === 3 ? "birthday-h3" : "";
        return '<div class="birthday-row"><div class="birthday-avatar">' + escapeHTML(initials(item.name)) +
            '</div><div class="birthday-person"><strong>' + escapeHTML(item.name || "Tanpa nama") +
            '</strong><small>' + escapeHTML(item.department || item.position || "Karyawan") + ' · ' + dateText +
            '</small></div><span class="birthday-tag ' + tagClass + '">' + label + '</span></div>';
    }).join("") : '<div class="birthday-empty">Belum ada tanggal lahir atau tidak ada ulang tahun dalam 30 hari ke depan.</div>';
    if ("Notification" in window && Notification.permission === "granted") {
        reminders.filter(item => item.daysUntil === 0 || item.daysUntil === 3).forEach(item => {
            const kind = item.daysUntil === 0 ? "today" : "h3";
            const key = "birthday-" + localDateKey(new Date()) + "-" + item.id + "-" + kind;
            if (sessionStorage.getItem(key)) return;
            const title = item.daysUntil === 0 ? "Ulang tahun karyawan hari ini 🎂" : "Pengingat ulang tahun H-3 🎂";
            const body = item.daysUntil === 0 ? "Hari ini " + item.name + " berulang tahun." : item.name + " akan berulang tahun 3 hari lagi.";
            const notification = new Notification(title, { body, tag: key });
            notification.onclick = () => { window.focus(); notification.close(); };
            sessionStorage.setItem(key, "sent");
        });
    }
}
$("enableBirthdayNotifications").addEventListener("click", async () => {
    if (!("Notification" in window)) return showToast("Browser ini belum mendukung notifikasi.");
    try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
            showToast("Notifikasi ulang tahun berhasil diaktifkan.");
            renderBirthdayReminders();
        } else showToast("Izin notifikasi belum diberikan. Periksa pengaturan browser.");
    } catch (error) { showToast("Tidak dapat mengaktifkan notifikasi browser."); }
});

function renderDashboard() {
    $("totalEmployees").textContent = employees.length;

    $("permanentEmployees").textContent =
        employees.filter(e => e.status === "Tetap").length;

    $("contractEmployees").textContent =
        employees.filter(e => e.status === "Kontrak").length;

    $("internEmployees").textContent = employees.filter(e => e.status === "Magang").length;

    $("departmentCount").textContent =
        new Set(
            employees
                .map(e => (e.department || "").trim().toLowerCase())
                .filter(Boolean)
        ).size;

    const latest = [...employees]
        .sort((a, b) =>
            (b.createdAt || "").localeCompare(a.createdAt || "")
        )
        .slice(0, 5);

    $("recentTable").innerHTML = latest.length
        ? latest.map(e => `
            <tr>
                <td>
                    <div class="person-cell">
                        <div class="person-avatar">
                            ${escapeHTML(initials(e.name))}
                        </div>
                        ${escapeHTML(e.name)}
                    </div>
                </td>
                <td>${escapeHTML(e.nik)}</td>
                <td>${escapeHTML(e.department)}</td>
                <td>${escapeHTML(e.position)}</td>
                <td>
                    <span class="badge-status ${statusClass(e.status)}">
                        ${escapeHTML(e.status)}
                    </span>
                </td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5" style="text-align:center;padding:30px;color:#98a3b4">
                    Belum ada data karyawan.
                </td>
            </tr>
        `;
}

// ======================================
// DAFTAR KARYAWAN
// ======================================

function renderEmployees() {
    const search = $("searchInput").value.trim().toLowerCase();
    const dept = $("departmentFilter").value;
    const status = $("statusFilter").value;

    const filtered = employees.filter(e =>
        (e.name || "").toLowerCase().includes(search) &&
        (!dept || e.department === dept) &&
        (!status || e.status === status)
        ||
        (e.nik || "").toLowerCase().includes(search) &&
        (!dept || e.department === dept) &&
        (!status || e.status === status)
    );

    $("tableCount").textContent =
        `Menampilkan ${filtered.length} dari ${employees.length} karyawan`;

    $("employeeTable").innerHTML = filtered.map(e => `
        <tr>
            <td>
                <div class="person-cell">
                    <div class="person-avatar">
                        ${escapeHTML(initials(e.name))}
                    </div>
                    ${escapeHTML(e.name)}
                </div>
            </td>
            <td>${escapeHTML(e.nik)}</td>
            <td>${escapeHTML(e.department)}</td>
            <td>${escapeHTML(e.position)}</td>
            <td>${formatDate(e.joinDate)}</td>
            <td>
                <span class="badge-status ${statusClass(e.status)}">
                    ${escapeHTML(e.status)}
                </span>
            </td>
            <td>
                <div class="actions">
                    <button class="action-btn detail"
                        data-detail="${escapeHTML(e.id)}">Detail Karyawan</button>
                    ${canManageEmployees ? `
                    <button class="action-btn" data-edit="${escapeHTML(e.id)}">Edit</button>
                    <button class="action-btn delete" data-delete="${escapeHTML(e.id)}">Hapus</button>
                    ` : ""}
                </div>
            </td>
        </tr>
    `).join("");

    const actionHeading = $("employeeActionHeading");
    if (actionHeading) actionHeading.textContent = canManageEmployees ? "Aksi" : "Detail";

    $("emptyState").hidden = filtered.length !== 0;

    $("employeeTable").parentElement.style.display =
        filtered.length ? "" : "none";

    updateDepartmentFilter();
}

function updateDepartmentFilter() {
    const select = $("departmentFilter");
    const current = select.value;

    const departments = [
        ...new Set(
            employees
                .map(e => e.department)
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b));

    select.innerHTML =
        '<option value="">Semua Departemen</option>' +
        departments.map(d => `
            <option value="${escapeHTML(d)}">
                ${escapeHTML(d)}
            </option>
        `).join("");

    select.value = departments.includes(current) ? current : "";
}

function refresh() {
    renderDashboard();
    renderEmployees();
    renderBirthdayReminders();
}

// ======================================
// FORM TAMBAH DAN EDIT KARYAWAN
// ======================================

let employeeFormDirty = false;

function openModal(employee = null) {
    $("employeeForm").reset();
    $("photoInput").value = "";
    $("photoPreview").hidden = true;
    $("photoPreview").removeAttribute("src");
    $("formError").textContent = "";

    $("editId").value = employee?.id || "";

    $("modalTitle").textContent = employee
        ? "Edit Data Karyawan"
        : "Tambah Karyawan";

    fields.forEach(field => {
        $(field).value = employee?.[field] || "";
    });

    employeeFormDirty = false;
    $("employeeModal").hidden = false;
    document.body.style.overflow = "hidden";

    $("nik").focus();
}

function closeModal(force = false) {
    if (!force && employeeFormDirty && !confirm("Form berisi perubahan yang belum disimpan. Yakin ingin menutup form?")) return;
    $("employeeModal").hidden = true;
    document.body.style.overflow = "";
    employeeFormDirty = false;
}

$("employeeForm").addEventListener("input", () => { employeeFormDirty = true; });
$("employeeForm").addEventListener("change", () => { employeeFormDirty = true; });

async function compressEmployeePhoto(file) {
    if (!file) return null;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format foto harus JPG, PNG, atau WebP.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Ukuran file asli maksimal 8 MB.");
    const source = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error("Gagal membaca foto.")); reader.readAsDataURL(file); });
    const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("Foto tidak dapat dibuka.")); img.src = source; });
    const scale = Math.min(1, 640 / Math.max(image.width, image.height)); const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale)); canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    let quality = 0.82, dataUrl = canvas.toDataURL("image/jpeg", quality); while (dataUrl.length > 600000 && quality > 0.45) { quality -= 0.08; dataUrl = canvas.toDataURL("image/jpeg", quality); }
    if (dataUrl.length > 650000) throw new Error("Foto masih terlalu besar setelah kompresi. Pilih foto lain."); return dataUrl;
}
$("photoInput").addEventListener("change", async () => { const file = $("photoInput").files?.[0]; if (!file) { $("photoPreview").hidden = true; return; } try { $("photoPreview").src = await compressEmployeePhoto(file); $("photoPreview").hidden = false; } catch (error) { $("photoInput").value = ""; $("photoPreview").hidden = true; $("formError").textContent = error.message; } });

function readForm() {
    const data = {};

    fields.forEach(field => {
        data[field] = $(field).value.trim();
    });

    return data;
}

// ======================================
// DETAIL KARYAWAN
// ======================================

function openDetail(employee) {
    detailEmployeeId = employee.id;

    const detailAvatar = $("detailAvatar");
    const detailInitials = $("detailInitials");
    const detailPhoto = $("detailPhoto");
    detailInitials.textContent = initials(employee.name);
    detailAvatar.classList.remove("has-photo");
    detailPhoto.hidden = true;
    detailPhoto.onload = () => {
        detailAvatar.classList.add("has-photo");
        detailPhoto.hidden = false;
    };
    detailPhoto.onerror = () => {
        detailAvatar.classList.remove("has-photo");
        detailPhoto.hidden = true;
    };
    detailPhoto.removeAttribute("src");
    if (employee.photoUrl) detailPhoto.src = employee.photoUrl + "?v=" + encodeURIComponent(employee.updatedAt || employee.id);

    const rows = [
        ["Nama", employee.name],
        ["ID Employee", employee.nik],
        ["Jenis Kelamin", employee.gender],
        [
            "Tempat, Tgl. Lahir",
            [
                employee.birthPlace,
                formatDate(employee.birthDate)
            ].filter(v => v && v !== "—").join(", ")
        ],
        ["Agama", employee.religion],
        ["Office", employee.office],
        ["Alamat", employee.address],
        ["Email", employee.email],
        ["No. HP", employee.phone]
    ];

    $("detailFields").innerHTML = rows.map(([label, value]) => `
        <div class="detail-row">
            <dt>${escapeHTML(label)}</dt>
            <dd>${escapeHTML(value || "—")}</dd>
        </div>
    `).join("");

    $("detailDepartment").textContent =
        employee.department || "—";

    $("detailPosition").textContent =
        employee.position || "—";

    $("detailExtra").textContent = [
        employee.education
            ? `Pendidikan: ${employee.education}`
            : "",
        employee.joinDate
            ? `Tanggal Masuk: ${formatDate(employee.joinDate)}`
            : "",
        employee.status
            ? `Status: ${employee.status}`
            : ""
    ].filter(Boolean).join(" • ");

    $("qrcodePanel").hidden = true;
    $("employeeQRCode").innerHTML = "";
    $("editFromDetail").hidden = !canManageEmployees;

    $("detailModal").hidden = false;
    document.body.style.overflow = "hidden";
}

function closeDetail() {
    $("detailModal").hidden = true;
    document.body.style.overflow = "";
    detailEmployeeId = null;
}

["closeDetail", "closeDetailBottom"].forEach(id => {
    $(id).addEventListener("click", closeDetail);
});

$("detailModal").addEventListener("click", e => {
    if (e.target === $("detailModal")) {
        closeDetail();
    }
});

$("editFromDetail").addEventListener("click", () => {
    if (!canManageEmployees) return showToast("Anda tidak memiliki izin untuk mengedit data.");
    const employee = employees.find(
        emp => emp.id === detailEmployeeId
    );

    if (employee) {
        closeDetail();
        openModal(employee);
    }
});

// ======================================
// GENERATE QR CODE KARYAWAN
// ======================================

async function generateEmployeeQRCode() {
    const employee = employees.find(emp => emp.id === detailEmployeeId);

    if (!employee) {
        showToast("Data karyawan tidak ditemukan!");
        return;
    }
    if (!employee.nik) {
        showToast("ID Employee belum diisi!");
        return;
    }
    if (typeof QRCode === "undefined") {
        showToast("Library QR Code belum termuat!");
        return;
    }

    const generateButton = $("generateQRCode");
    generateButton.disabled = true;
    generateButton.textContent = "Membuat QR Code...";

    try {
        // Token acak dibuat oleh server dan disimpan dalam bentuk hash di D1.
        const result = await apiRequest(
            `/api/employees/${encodeURIComponent(employee.id)}/qr-token`,
            { method: "POST", body: "{}" }
        );

        const profileUrl = new URL(
            `/profile.html?token=${encodeURIComponent(result.token)}`,
            window.location.origin
        ).toString();

        const qrContainer = $("employeeQRCode");
        qrContainer.innerHTML = "";

        new QRCode(qrContainer, {
            text: profileUrl,
            width: 400,
            height: 400,
            // High error correction helps keep the QR readable with a centered logo.
            correctLevel: QRCode.CorrectLevel.H
        });

        // Tempatkan logo resmi perusahaan di tengah QR dengan latar putih.
        // Gunakan fillRect agar kompatibel dengan browser yang belum mendukung roundRect.
        const qrCanvas = qrContainer.querySelector("canvas");
        if (qrCanvas) {
            try {
                const logo = new Image();
                logo.crossOrigin = "anonymous";
                const logoLoaded = new Promise((resolve, reject) => {
                    logo.onload = resolve;
                    logo.onerror = () => reject(new Error("Logo perusahaan tidak dapat dimuat."));
                });
                logo.src = "/api/public-company-logo";
                await logoLoaded;

                const ctx = qrCanvas.getContext("2d");
                if (!ctx) throw new Error("Canvas QR tidak dapat diakses.");

                const logoSize = 32;
                const padding = 6;
                const centerX = qrCanvas.width / 2;
                const centerY = qrCanvas.height / 2;
                const boxSize = logoSize + padding * 2;

                ctx.save();
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(
                    centerX - boxSize / 2,
                    centerY - boxSize / 2,
                    boxSize,
                    boxSize
                );
                ctx.drawImage(
                    logo,
                    centerX - logoSize / 2,
                    centerY - logoSize / 2,
                    logoSize,
                    logoSize
                );
                ctx.restore();
            } catch (logoError) {
                console.error("Logo tidak dapat ditambahkan ke QR:", logoError);
                showToast("QR dibuat, tetapi logo gagal dimuat. Periksa endpoint logo.");
            }
        } else {
            console.error("Canvas QR tidak ditemukan; logo tidak dapat ditempelkan.");
        }

        $("qrcodeNumber").textContent = employee.nik;
        $("qrcodeName").textContent = employee.name;
        $("qrcodePanel").hidden = false;
        $("qrcodePanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
        showToast("QR Code profil karyawan berhasil dibuat.");
    } catch (error) {
        showToast(error.message || "Gagal membuat QR Code.");
    } finally {
        generateButton.disabled = false;
        generateButton.textContent = "▦ Generate QR Code";
    }
}

$("generateQRCode").addEventListener("click", generateEmployeeQRCode);

$("hideQRCode").addEventListener("click", () => {
    $("qrcodePanel").hidden = true;
});

$("downloadQRCode").addEventListener("click", () => {
    const qrContainer = $("employeeQRCode");
    const canvas = qrContainer.querySelector("canvas");
    const image = qrContainer.querySelector("img");
    let imageURL = image?.src || "";
    if (canvas) {
        try {
            imageURL = canvas.toDataURL("image/png");
        } catch (error) {
            showToast("QR Code tidak dapat disiapkan untuk diunduh.");
            return;
        }
    }

    if (!imageURL) {
        showToast("Generate QR Code terlebih dahulu!");
        return;
    }

    const link = document.createElement("a");
    link.href = imageURL;
    link.download = "QR_Karyawan_" + $("qrcodeNumber").textContent + ".png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("QR Code berhasil diunduh!");
});

// ======================================
// TOMBOL TAMBAH KARYAWAN
// ======================================

["addFromDashboard", "addEmployeeBtn", "emptyAddBtn"].forEach(id => {
    const button = $(id);
    if (button) button.addEventListener("click", () => {
        if (!canManageEmployees) return showToast("Hanya Admin atau HR yang dapat menambah karyawan.");
        openModal();
    });
});

// ======================================
// TOMBOL TUTUP FORM
// ======================================

["closeModal", "cancelModal"].forEach(id => {
    $(id).addEventListener("click", closeModal);
});

// Klik pada area gelap di luar form tidak menutup modal secara otomatis.
$("employeeModal").addEventListener("click", e => {
    if (e.target === $("employeeModal")) e.preventDefault();
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        if (!$("employeeModal").hidden) {
            closeModal();
        }

        if (!$("detailModal").hidden) {
            closeDetail();
        }
    }
});

// ======================================
// SIMPAN DATA KARYAWAN
// ======================================

$("employeeForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!canManageEmployees) return showToast("Akun User tidak memiliki izin untuk mengubah data karyawan.");

    const data = readForm();
    const id = $("editId").value;

    const duplicate = employees.some(emp =>
        emp.nik.toLowerCase() === data.nik.toLowerCase() &&
        emp.id !== id
    );

    if (duplicate) {
        $("formError").textContent =
            "ID Employee sudah digunakan. Masukkan ID Employee yang berbeda.";
        return;
    }

    if (
        data.joinDate &&
        data.birthDate &&
        data.joinDate < data.birthDate
    ) {
        $("formError").textContent =
            "Tanggal masuk kerja tidak boleh sebelum tanggal lahir.";
        return;
    }

    if (
        data.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
    ) {
        $("formError").textContent =
            "Format email tidak valid.";
        return;
    }

    if (!canManageEmployees) return showToast("Anda tidak memiliki izin untuk mengubah data.");
    try {
        const result = await apiRequest(id ? `/api/employees/${encodeURIComponent(id)}` : "/api/employees", {
            method: id ? "PUT" : "POST", body: JSON.stringify(data)
        });
        const selectedPhoto = $("photoInput").files?.[0];
        let photoWarning = "";
        if (selectedPhoto) {
            const employeeId = id || result.id;
            try {
                await apiRequest(`/api/employees/${encodeURIComponent(employeeId)}/photo`, { method: "POST", body: JSON.stringify({ dataUrl: await compressEmployeePhoto(selectedPhoto) }) });
            } catch (photoError) { photoWarning = " Data karyawan tersimpan, tetapi foto gagal disimpan: " + photoError.message; }
        }
        closeModal(true);
        await loadEmployees();
        showToast((result.message || "Data karyawan berhasil disimpan.") + photoWarning);
    } catch (error) {
        $("formError").textContent = error.message || "Gagal menyimpan data.";
    }
});

// ======================================
// DETAIL, EDIT, DAN HAPUS
// ======================================

$("employeeTable").addEventListener("click", e => {
    const detail = e.target.closest("[data-detail]");
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-delete]");

    if ((edit || del) && !canManageEmployees) {
        return showToast("Akun User hanya memiliki akses untuk melihat data karyawan.");
    }

    if (detail) {
        const employee = employees.find(
            emp => emp.id === detail.dataset.detail
        );

        if (employee) openDetail(employee);
    }

    if (edit) {
        const employee = employees.find(
            emp => emp.id === edit.dataset.edit
        );

        if (employee) openModal(employee);
    }

    if (del) {
        const employee = employees.find(
            emp => emp.id === del.dataset.delete
        );

        if (!canManageEmployees) return showToast("Anda tidak memiliki izin untuk menghapus data.");
        if (employee && confirm(`Hapus data karyawan ${employee.name}?`)) {
            apiRequest(`/api/employees/${encodeURIComponent(del.dataset.delete)}`, { method: "DELETE" })
                .then(async result => { await loadEmployees(); showToast(result.message || "Data karyawan berhasil dihapus."); })
                .catch(error => showToast(error.message || "Gagal menghapus data."));
        }
    }
});

// ======================================
// PENCARIAN DAN FILTER
// ======================================

["searchInput", "departmentFilter", "statusFilter"].forEach(id => {
    $(id).addEventListener(
        id === "searchInput" ? "input" : "change",
        renderEmployees
    );
});

// ======================================
// EXPORT DATA CSV
// ======================================

$("exportBtn").addEventListener("click", () => {
    if (!employees.length) {
        showToast("Belum ada data untuk diekspor.");
        return;
    }

    const headers = [
        "ID Employee",
        "Nama Lengkap",
        "Jenis Kelamin",
        "Tempat Lahir",
        "Tanggal Lahir",
        "Nomor Telepon",
        "Email",
        "Alamat",
        "Pendidikan",
        "Departemen",
        "Jabatan",
        "Tanggal Masuk",
        "Status"
    ];

    const rows = employees.map(e => [
        e.nik,
        e.name,
        e.gender,
        e.birthPlace,
        e.birthDate,
        e.phone,
        e.email,
        e.address,
        e.education,
        e.department,
        e.position,
        e.joinDate,
        e.status
    ]);

    const csv = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download =
        `data_karyawan_${new Date().toISOString().slice(0, 10)}.csv`;

    a.click();

    URL.revokeObjectURL(url);

    showToast("File CSV berhasil dibuat.");
});


// ======================================
// INISIALISASI APLIKASI
// ======================================

initializeApplication();
