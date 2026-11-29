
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
    const result = await apiRequest("/api/employees", { method: "GET" });
    employees = Array.isArray(result.employees) ? result.employees : [];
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
        if (error.status !== 401) $("loginError").textContent = error.message || "Tidak dapat terhubung ke server.";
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
        if (!currentUser) throw new Error("Login gagal. Periksa username dan password.");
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

    if (page === "users" && currentUser?.role !== "admin") {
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
        attendance: "Absensi",
        leave: "Pengajuan Cuti",
        profile: "Profil Saya",
        settings: "Pengaturan"
    })[page] || "Dashboard";

    $("sidebar").classList.remove("open");

    if (page === "employees") renderEmployees();
    if (page === "attendance") loadAttendancePage().catch(error => showToast(error.message || "Gagal memuat absensi."));
    if (page === "leave") loadLeavePage().catch(error => showToast(error.message || "Gagal memuat pengajuan cuti."));
    if (page === "users") loadUsers().catch(error => showToast(error.message || "Gagal memuat akun pengguna."));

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
            <td><button class="action-btn" data-edit-user="${escapeHTML(account.id)}">Kelola</button></td>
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
    $("accountUsername").readOnly = Boolean(account);
    $("accountRole").value = account?.role || "user";
    $("accountActive").value = account?.isActive ? "1" : "0";
    $("accountActive").disabled = !account;
    $("accountPassword").value = "";
    $("accountPassword").required = !account;
    $("accountPassword").placeholder = account ? "Kosongkan jika tidak ingin mengubah password" : "Minimal 12 karakter";
    $("passwordHint").textContent = account
        ? "Opsional saat edit. Isi minimal 12 karakter jika ingin mengganti password."
        : "Wajib diisi, minimal 12 karakter.";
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

$("userTable").addEventListener("click", event => {
    const button = event.target.closest("[data-edit-user]");
    if (!button || currentUser?.role !== "admin") return;
    const account = managedUsers.find(item => item.id === button.dataset.editUser);
    if (account) openUserModal(account);
});

$("userForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (currentUser?.role !== "admin") return showToast("Akses hanya untuk Admin.");

    const id = $("userEditId").value;
    const password = $("accountPassword").value;
    if ((!id && password.length < 12) || (password && password.length < 12)) {
        $("userFormError").textContent = "Password harus minimal 12 karakter.";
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

    $("employeeModal").hidden = false;
    document.body.style.overflow = "hidden";

    $("nik").focus();
}

function closeModal() {
    $("employeeModal").hidden = true;
    document.body.style.overflow = "";
}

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
        ["NIK", employee.nik],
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
        showToast("NIK karyawan belum diisi!");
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
            width: 240,
            height: 240,
            correctLevel: QRCode.CorrectLevel.M
        });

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
    const imageURL = canvas ? canvas.toDataURL("image/png") : image?.src;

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

$("employeeModal").addEventListener("click", e => {
    if (e.target === $("employeeModal")) {
        closeModal();
    }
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
            "NIK sudah digunakan. Masukkan NIK yang berbeda.";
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
        closeModal();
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
        "NIK",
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


/* ======================================
   CAMERA ATTENDANCE — USER ROLE
====================================== */
let attendanceCameraStream = null;
let attendanceCapturedPhoto = "";
let attendanceRecords = [];

function jakartaToday() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${v.year}-${v.month}-${v.day}`;
}
function jakartaMonth() { return jakartaToday().slice(0, 7); }

function stopAttendanceCamera() {
    if (attendanceCameraStream) attendanceCameraStream.getTracks().forEach(track => track.stop());
    attendanceCameraStream = null;
    const video = $("attendanceVideo");
    if (video) { video.srcObject = null; video.hidden = true; }
}
async function startAttendanceCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
        showToast("Browser tidak mendukung akses kamera. Gunakan browser terbaru melalui HTTPS.");
        return;
    }
    try {
        stopAttendanceCamera();
        attendanceCameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 960 } }
        });
        const video = $("attendanceVideo");
        video.srcObject = attendanceCameraStream;
        video.hidden = false;
        $("attendanceCameraPlaceholder").hidden = true;
        $("attendanceCapturedPreview").hidden = true;
        $("captureAttendancePhoto").disabled = false;
        $("startAttendanceCamera").textContent = "Ganti / Aktifkan Ulang Kamera";
        attendanceCapturedPhoto = "";
        updatePunchButtons();
    } catch (error) {
        showToast(error.name === "NotAllowedError" ? "Izin kamera ditolak. Aktifkan izin kamera pada browser." : "Kamera tidak dapat diakses: " + error.message);
    }
}
function captureAttendancePhoto() {
    const video = $("attendanceVideo");
    if (!attendanceCameraStream || !video.videoWidth) return showToast("Aktifkan kamera terlebih dahulu.");
    const canvas = $("attendanceCaptureCanvas");
    const maxWidth = 640, scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    attendanceCapturedPhoto = canvas.toDataURL("image/jpeg", 0.72);
    $("attendanceCapturedPreview").src = attendanceCapturedPhoto;
    $("attendanceCapturedPreview").hidden = false;
    video.hidden = true;
    $("captureAttendancePhoto").disabled = true;
    $("retakeAttendancePhoto").hidden = false;
    stopAttendanceCamera();
    updatePunchButtons();
}
function updatePunchButtons() {
    const today = attendanceRecords.find(item => item.attendanceDate === jakartaToday());
    const hasIn = Boolean(today?.checkIn);
    const hasOut = Boolean(today?.checkOut);
    $("submitCheckIn").disabled = !attendanceCapturedPhoto || hasIn;
    $("submitCheckOut").disabled = !attendanceCapturedPhoto || !hasIn || hasOut;
    if (hasOut) $("attendancePunchMessage").textContent = "Absensi hari ini sudah lengkap.";
    else if (hasIn) $("attendancePunchMessage").textContent = "Check-in tercatat pukul " + today.checkIn + ". Ambil foto baru untuk check-out.";
    else $("attendancePunchMessage").textContent = "Silakan ambil foto untuk melakukan check-in.";
}
async function loadAttendancePage() {
    if (!currentUser) return;
    const month = currentUser.role === "user" ? jakartaMonth() : ($("attendanceMonth")?.value || jakartaMonth());
    if ($("attendanceMonth") && !$("attendanceMonth").value) $("attendanceMonth").value = month;
    if ($("attendanceTodayLabel")) $("attendanceTodayLabel").textContent = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(new Date());
    const result = await apiRequest("/api/attendance?month=" + encodeURIComponent(month), { method: "GET" });
    attendanceRecords = Array.isArray(result.attendance) ? result.attendance : [];
    if (currentUser.role === "user") {
        $("userAttendanceRows").innerHTML = attendanceRecords.length ? attendanceRecords.map(item => `
            <tr><td>${formatDate(item.attendanceDate)}</td><td><span class="attendance-status status-hadir">Hadir</span></td>
            <td>${escapeHTML(item.checkIn || "—")}</td><td>${escapeHTML(item.checkOut || "—")}</td>
            <td>${item.hasCheckInPhoto ? '<a href="/api/attendance/'+item.id+'/photo/check-in" target="_blank" rel="noopener">Check-in</a>' : "—"} ${item.hasCheckOutPhoto ? ' / <a href="/api/attendance/'+item.id+'/photo/check-out" target="_blank" rel="noopener">Check-out</a>' : ""}</td></tr>
        `).join("") : '<tr><td colspan="5" class="empty-state">Belum ada absensi pada bulan ini.</td></tr>';
        updatePunchButtons();
        return;
    }
    const rows = attendanceRecords;
    $("attendanceTotal").textContent = rows.length;
    $("attendancePresent").textContent = rows.filter(x => x.status === "Hadir").length;
    $("attendancePermit").textContent = rows.filter(x => x.status === "Izin").length;
    $("attendanceSick").textContent = rows.filter(x => x.status === "Sakit").length;
    $("attendanceAbsent").textContent = rows.filter(x => x.status === "Alpha").length;
    $("attendancePeriodLabel").textContent = "Periode " + month;
    $("attendanceRows").innerHTML = rows.length ? rows.map(item => `
      <tr><td>${formatDate(item.attendanceDate)}</td><td>${escapeHTML(item.nik)}</td><td>${escapeHTML(item.name)}</td>
      <td>${escapeHTML(item.department || "—")}</td><td><span class="attendance-status status-${String(item.status).toLowerCase()}">${escapeHTML(item.status)}</span></td>
      <td>${escapeHTML(item.checkIn || "—")}</td><td>${escapeHTML(item.checkOut || "—")}</td><td>${escapeHTML(item.notes || "—")}<div class="leave-actions">${item.hasCheckInPhoto?'<a class="action-btn" href="/api/attendance/'+item.id+'/photo/check-in" target="_blank" rel="noopener">Foto Masuk</a>':""}${item.hasCheckOutPhoto?'<a class="action-btn" href="/api/attendance/'+item.id+'/photo/check-out" target="_blank" rel="noopener">Foto Pulang</a>':""}</div></td><td>—</td></tr>
    `).join("") : '<tr><td colspan="9">Belum ada catatan absensi pada periode ini.</td></tr>';
}
async function submitAttendancePunch(action) {
    if (!attendanceCapturedPhoto) return showToast("Ambil foto melalui kamera terlebih dahulu.");
    const button = action === "check-in" ? $("submitCheckIn") : $("submitCheckOut");
    button.disabled = true;
    button.textContent = "Menyimpan...";
    try {
        const result = await apiRequest("/api/attendance/punch", {
            method: "POST",
            body: JSON.stringify({ action, photo: attendanceCapturedPhoto })
        });
        attendanceCapturedPhoto = "";
        $("attendanceCapturedPreview").removeAttribute("src");
        $("attendanceCapturedPreview").hidden = true;
        $("retakeAttendancePhoto").hidden = true;
        $("captureAttendancePhoto").disabled = true;
        $("attendanceCameraPlaceholder").hidden = false;
        $("attendanceCameraPlaceholder").innerHTML = "<span>📷</span><strong>Foto berhasil dikirim</strong><small>Aktifkan kamera kembali untuk absensi berikutnya.</small>";
        $("attendancePunchMessage").textContent = result.message + " " + formatDate(result.date) + " · " + result.time + " WIB";
        await loadAttendancePage();
        showToast(result.message);
    } catch (error) {
        showToast(error.message || "Gagal menyimpan absensi.");
        updatePunchButtons();
    } finally {
        button.textContent = action === "check-in" ? "Check-in" : "Check-out";
        button.disabled = !attendanceCapturedPhoto;
    }
}
if ($("startAttendanceCamera")) $("startAttendanceCamera").addEventListener("click", startAttendanceCamera);
if ($("captureAttendancePhoto")) $("captureAttendancePhoto").addEventListener("click", captureAttendancePhoto);
if ($("retakeAttendancePhoto")) $("retakeAttendancePhoto").addEventListener("click", () => {
    attendanceCapturedPhoto = "";
    $("attendanceCapturedPreview").hidden = true;
    $("retakeAttendancePhoto").hidden = true;
    startAttendanceCamera();
});
if ($("submitCheckIn")) $("submitCheckIn").addEventListener("click", () => submitAttendancePunch("check-in"));
if ($("submitCheckOut")) $("submitCheckOut").addEventListener("click", () => submitAttendancePunch("check-out"));
if ($("attendanceRefresh")) $("attendanceRefresh").addEventListener("click", () => loadAttendancePage().catch(e => showToast(e.message)));
window.addEventListener("pagehide", stopAttendanceCamera);


/* ======================================
   ANNUAL LEAVE MODULE
====================================== */
function leaveStatusLabel(status) {
    return ({pending:"Menunggu",approved:"Disetujui",rejected:"Ditolak",cancelled:"Dibatalkan"})[status] || status;
}
async function loadLeavePage() {
    if (!currentUser) return;
    const yearSelect = $("leaveYear");
    const currentYear = new Date().getFullYear();
    if (yearSelect && !yearSelect.options.length) {
        for (let year=currentYear-1; year<=currentYear+1; year++) {
            const option=document.createElement("option");option.value=String(year);option.textContent=String(year);yearSelect.appendChild(option);
        }
        yearSelect.value=String(currentYear);
    }
    $("leaveEmployeeWrap").hidden = !canManageEmployees;
    if (canManageEmployees) {
        $("leaveEmployee").innerHTML='<option value="">Pilih karyawan</option>'+employees.map(e=>'<option value="'+escapeHTML(e.id)+'">'+escapeHTML(e.name)+' · '+escapeHTML(e.nik)+'</option>').join("");
    }
    const year=yearSelect?.value||String(currentYear);
    const result=await apiRequest("/api/leave-requests?year="+encodeURIComponent(year),{method:"GET"});
    const balances=result.balances||[];
    $("leaveBalanceCards").innerHTML=balances.map(item=>`
      <article class="stat-card leave-balance-card"><div class="stat-label">${escapeHTML(item.name||"Kuota Cuti")}</div>
      <div class="stat-value">${item.remaining}<small> / ${item.quota} hari tersisa</small></div>
      <div class="leave-progress"><i style="width:${item.quota?Math.max(0,Math.min(100,(item.approved/item.quota)*100)):0}%"></i></div>
      <div class="leave-eligibility">${item.eligible?"Kuota tahunan 12 hari · Disetujui: "+item.approved+" · Menunggu: "+item.pending:"Belum memenuhi masa kerja lebih dari 1 tahun."}</div></article>
    `).join("")||'<div class="notice">Data karyawan belum terhubung dengan akun ini.</div>';
    const rows=result.requests||[];
    $("leaveRows").innerHTML=rows.length?rows.map(item=>`
      <tr><td>${escapeHTML(item.name||"—")}<span class="leave-sub">${escapeHTML(item.nik||"")}</span></td>
      <td>${formatDate(item.startDate)} – ${formatDate(item.endDate)}</td><td>${Number(item.days)||0}</td>
      <td>${escapeHTML(item.reason||"")}</td><td><span class="leave-status leave-${escapeHTML(item.status)}">${leaveStatusLabel(item.status)}</span></td>
      <td>${escapeHTML(item.decisionNote||"—")}</td>
      <td>${canManageEmployees&&item.status==="pending"?'<div class="leave-actions"><button class="action-btn" data-leave-decision="approved" data-leave-id="'+escapeHTML(item.id)+'">Setujui</button><button class="action-btn delete" data-leave-decision="rejected" data-leave-id="'+escapeHTML(item.id)+'">Tolak</button></div>':"—"}</td></tr>
    `).join(""):'<tr><td colspan="7">Belum ada pengajuan cuti pada tahun ini.</td></tr>';
}
if ($("leaveYear")) $("leaveYear").addEventListener("change",()=>loadLeavePage().catch(e=>showToast(e.message)));
if ($("leaveForm")) $("leaveForm").addEventListener("submit",async event=>{
    event.preventDefault();
    $("leaveFormMessage").textContent="";
    const button=$("leaveForm").querySelector('button[type="submit"]');
    button.disabled=true;button.textContent="Mengirim...";
    try{
      const payload={startDate:$("leaveStart").value,endDate:$("leaveEnd").value,reason:$("leaveReason").value.trim()};
      if(canManageEmployees)payload.employeeId=$("leaveEmployee").value;
      const result=await apiRequest("/api/leave-requests",{method:"POST",body:JSON.stringify(payload)});
      $("leaveForm").reset();
      $("leaveFormMessage").textContent=result.message;
      await loadLeavePage();
      showToast(result.message);
    }catch(error){$("leaveFormMessage").textContent=error.message||"Pengajuan cuti gagal dikirim.";}
    finally{button.disabled=false;button.textContent="Kirim Pengajuan";}
});
if ($("leaveRows")) $("leaveRows").addEventListener("click",async event=>{
    const button=event.target.closest("[data-leave-decision]");
    if(!button||!canManageEmployees)return;
    button.disabled=true;
    try{
      const result=await apiRequest("/api/leave-requests/"+encodeURIComponent(button.dataset.leaveId),{
        method:"PUT",body:JSON.stringify({status:button.dataset.leaveDecision})
      });
      showToast(result.message);await loadLeavePage();
    }catch(error){showToast(error.message||"Keputusan cuti gagal disimpan.");button.disabled=false;}
});

// ======================================
// INISIALISASI APLIKASI
// ======================================

initializeApplication();
