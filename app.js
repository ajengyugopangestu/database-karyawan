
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
    "status",
    "contractEndDate"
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
        img.crossOrigin = "anonymous";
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

function drawCardFitText(ctx,text,x,y,max,font,color,align="left"){
 let v=String(text||"—");ctx.font=font;while(ctx.measureText(v).width>max&&v.length>4)v=v.slice(0,-2)+"…";
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(v,x,y);ctx.textAlign="left";ctx.textBaseline="alphabetic";
}
function drawCompanyLogo(ctx,img,x,y,size){
 ctx.save();ctx.fillStyle="#fff";ctx.beginPath();ctx.roundRect(x,y,size,size,Math.round(size*.22));ctx.fill();
 if(img){ctx.drawImage(img,x+size*.12,y+size*.12,size*.76,size*.76);}
 else throw new Error("Logo PT Yura Elektrik tidak berhasil dimuat.");
 ctx.restore();
}
function drawCardSkyline(ctx,x,y,w,h){
 ctx.save();ctx.fillStyle="#0b3b81";const base=y+h;
 const tanks=[[.01,.48,.18,.5],[.22,.65,.13,.34],[.4,.42,.19,.58],[.65,.61,.14,.39],[.82,.32,.12,.68]];
 tanks.forEach(([px,py,pw,ph])=>{const xx=x+w*px,ww=w*pw,hh=h*ph,yy=base-hh;ctx.fillRect(xx,yy,ww,hh);ctx.beginPath();ctx.ellipse(xx+ww/2,yy,ww/2,hh*.09,0,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(xx+ww*.42,yy-h*.2,ww*.16,h*.2);});
 for(let i=0;i<5;i++){const xx=x+w*(.08+i*.21);ctx.fillRect(xx,base-h*.82,w*.025,h*.82);ctx.fillRect(xx-w*.02,base-h*.84,w*.065,h*.025);}
 ctx.fillRect(x,base-h*.04,w,h*.04);ctx.restore();
}
async function loadMyIdCard(){
 $("myIdCardLoading").hidden=false;$("myIdCardError").textContent="";$("myIdCardPreview").hidden=true;$("downloadMyIdCard").disabled=true;
 try{
  const r=await apiRequest("/api/my-id-card",{method:"GET"});myIdCardEmployee=r.employee;myIdCardQrToken=r.employee.qrToken||"";const e=myIdCardEmployee;
  // Preview now renders directly from the employee record into the same canvases used by PNG export.
  $("myIdCardLoading").hidden=true;$("myIdCardPreview").hidden=false;
  $("downloadMyIdCard").disabled=false;
  setTimeout(()=>{myIdCardPreviewOnly=true;$("downloadMyIdCard").click();},80);
 }catch(err){showMyIdCardError(err.message||"Gagal memuat ID Card.");}
}
let myIdCardPreviewOnly=false;
$("downloadMyIdCard").addEventListener("click",async()=>{
 if(!myIdCardEmployee||!currentUser)return;const btn=$("downloadMyIdCard");btn.disabled=true;btn.textContent="Menyiapkan ID Card...";
 try{
  const e=myIdCardEmployee,c=document.createElement("canvas"),W=680,H=1208,G=68,M=34,fx=M,bx=M+W+G,top=M;
  c.width=M*2+W*2+G;c.height=H+M*2;const ctx=c.getContext("2d"),navy="#08295c",deep="#061f49",blue="#087cf0",ink="#102653",muted="#536687";
  ctx.fillStyle="#f1f4f9";ctx.fillRect(0,0,c.width,c.height);
  const photo=e.photoDataUrl?await loadCardImage(e.photoDataUrl).catch(()=>null):null;
  const logo=await loadCardImage("/api/public-company-logo").catch(()=>null);
  const card=x=>{ctx.beginPath();ctx.roundRect(x,top,W,H,52);ctx.fillStyle="#fff";ctx.fill();ctx.save();ctx.beginPath();ctx.roundRect(x,top,W,H,52);ctx.clip();};
  // FRONT: company identity, moderately sized portrait, name and employee ID
  card(fx);
  ctx.fillStyle=navy;ctx.fillRect(fx,top,W,430);
  ctx.beginPath();ctx.moveTo(fx,top+410);ctx.bezierCurveTo(fx+170,top+330,fx+420,top+410,fx+W,top+255);ctx.lineTo(fx+W,top+360);ctx.bezierCurveTo(fx+430,top+470,fx+170,top+480,fx,top+550);ctx.closePath();ctx.fillStyle=blue;ctx.fill();
  ctx.beginPath();ctx.moveTo(fx,top+550);ctx.bezierCurveTo(fx+190,top+470,fx+440,top+510,fx+W,top+390);ctx.lineTo(fx+W,top+H);ctx.lineTo(fx,top+H);ctx.closePath();ctx.fillStyle="#f8faff";ctx.fill();
  drawCompanyLogo(ctx,logo,fx+64,top+58,104);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",fx+194,top+105,430,"bold 27px Arial","#fff");
  drawCardFitText(ctx,"EMPLOYEE IDENTIFICATION",fx+194,top+151,420,"22px Arial","#e2ebff");
  // Portrait intentionally smaller than the previous version: 44% card width
  const pw=292,ph=338,px=fx+(W-pw)/2,py=top+252;
  ctx.beginPath();ctx.roundRect(px-11,py-11,pw+22,ph+22,42);ctx.fillStyle="#fff";ctx.fill();
  ctx.beginPath();ctx.roundRect(px,py,pw,ph,34);ctx.fillStyle="#e8edf7";ctx.fill();
  if(photo){ctx.save();ctx.beginPath();ctx.roundRect(px,py,pw,ph,34);ctx.clip();drawIdCardCover(ctx,photo,px,py,pw,ph);ctx.restore();}
  else drawCardFitText(ctx,initials(e.name||"HR"),px+pw/2,py+ph/2,220,"bold 76px Arial",blue,"center");
  drawCardFitText(ctx,e.name,fx+W/2,top+666,600,"bold 45px Arial",ink,"center");
  ctx.fillStyle=blue;ctx.fillRect(fx+82,top+708,W-164,5);
  drawCardFitText(ctx,e.position,fx+W/2,top+764,600,"bold 31px Arial",ink,"center");
  drawCardFitText(ctx,e.department,fx+W/2,top+808,600,"27px Arial",muted,"center");
  ctx.fillStyle="#edf2fb";ctx.beginPath();ctx.roundRect(fx+64,top+880,W-128,104,22);ctx.fill();
  drawCardFitText(ctx,"EMPLOYEE ID",fx+105,top+914,490,"bold 18px Arial",muted);
  drawCardFitText(ctx,e.nik,fx+105,top+956,490,"bold 29px Arial",ink);
  ctx.fillStyle=deep;ctx.fillRect(fx,top+1050,W,158);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",fx+W/2,top+1110,620,"bold 25px Arial","#fff","center");
  drawCardFitText(ctx,"Together for a Better Tomorrow",fx+W/2,top+1152,620,"italic 21px Arial","#dce9ff","center");
  ctx.restore();
  // BACK: company name, tagline, employee attributes, QR and PeopleDesk system footer
  card(bx);
  ctx.fillStyle=navy;ctx.fillRect(bx,top,W,282);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",bx+W/2,top+92,620,"bold 34px Arial","#fff","center");
  drawCardFitText(ctx,"Together for a Better Tomorrow",bx+W/2,top+145,620,"italic 25px Arial","#e2ebff","center");
  ctx.strokeStyle="#a8bad5";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx+65,top+214);ctx.lineTo(bx+W-65,top+214);ctx.stroke();
  ctx.beginPath();ctx.moveTo(bx,top+282);ctx.bezierCurveTo(bx+210,top+230,bx+470,top+285,bx+W,top+385);ctx.lineTo(bx+W,top+H);ctx.lineTo(bx,top+H);ctx.closePath();ctx.fillStyle="#f8faff";ctx.fill();
  const rows=[["DIVISION",e.division||e.department],["POSITION",e.position],["OFFICE",e.office]];
  rows.forEach((r,i)=>{const yy=top+352+i*112;ctx.beginPath();ctx.arc(bx+84,yy,31,0,Math.PI*2);ctx.fillStyle=i===1?deep:"#0757c7";ctx.fill();drawCardFitText(ctx,["◆","⌖","▦"][i],bx+84,yy,55,"bold 27px Arial","#fff","center");drawCardFitText(ctx,r[0],bx+153,yy-17,450,"20px Arial",muted);drawCardFitText(ctx,r[1],bx+153,yy+20,450,"bold 27px Arial",ink);});
  if(myIdCardQrToken&&typeof QRCode!=="undefined"){
   const holder=document.createElement("div");new QRCode(holder,{text:new URL("/profile.html?token="+encodeURIComponent(myIdCardQrToken),location.origin).toString(),width:300,height:300,correctLevel:QRCode.CorrectLevel.H});
   const qr=holder.querySelector("canvas")||holder.querySelector("img");
   if(qr){const qx=bx+190,qy=top+740,qs=300;ctx.beginPath();ctx.roundRect(qx-22,qy-22,qs+44,qs+44,30);ctx.fillStyle="#fff";ctx.fill();ctx.drawImage(qr,qx,qy,qs,qs);
    ctx.beginPath();ctx.roundRect(qx+qs/2-42,qy+qs/2-42,84,84,15);ctx.fillStyle="#fff";ctx.fill();if(logo){ctx.drawImage(logo,qx+qs/2-34,qy+qs/2-34,68,68);}else{throw new Error("Logo perusahaan tidak tersedia untuk QR Code.");}}
  }
  ctx.beginPath();ctx.roundRect(bx+178,top+1060,324,58,29);ctx.fillStyle="#0b3b81";ctx.fill();
  drawCardFitText(ctx,"SCAN FOR PROFILE",bx+340,top+1089,290,"bold 19px Arial","#fff","center");
  // Keep the area above the footer clean; no decorative skyline behind the scan label.
  ctx.fillStyle=deep;ctx.fillRect(bx,top+1132,W,76);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI  |  HUMAN RESOURCES",bx+W/2,top+1170,620,"bold 17px Arial","#fff","center");
  ctx.restore();
  if(myIdCardPreviewOnly){
   const frontCanvas=$("myIdCardFrontPreview"),backCanvas=$("myIdCardBackPreview");
   [frontCanvas,backCanvas].forEach(el=>{el.width=W;el.height=H;});
   frontCanvas.getContext("2d").drawImage(c,fx,top,W,H,0,0,W,H);
   backCanvas.getContext("2d").drawImage(c,bx,top,W,H,0,0,W,H);
   myIdCardPreviewOnly=false;
   return;
  }
  const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));if(!blob)throw Error("Gagal membuat file gambar.");
  const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="PT-Yura-Elektrik-ID-Card-"+String(e.nik||e.id||"employee").replace(/[^a-z0-9_-]/gi,"_")+".png";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);showToast("ID Card dua sisi berhasil dibuat.");
 }catch(err){showToast(err.message||"Gagal mengunduh ID Card.");}
 finally{btn.disabled=false;btn.textContent="Download ID Card (PNG)";}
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
    document.querySelectorAll("[data-self-attendance]").forEach(el => el.hidden = !["user", "hr"].includes(currentUser.role));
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
        loadNotificationReadIds();
        await loadEmployees();
        document.body.classList.remove("auth-pending");
        document.body.classList.add("authenticated");
        showPage(currentUser.role === "user" ? "attendance" : "dashboard");
        startSessionMonitoring();
        if (notificationRefreshTimer) clearInterval(notificationRefreshTimer);
        notificationRefreshTimer = setInterval(() => loadNotifications().catch(error => console.warn("PeopleDesk notifications:", error)), 5 * 60 * 1000);
        loadNotifications().catch(error => console.warn("PeopleDesk notifications:", error));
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
    const confirmed = window.confirm("Apakah Anda yakin ingin keluar dari PeopleDesk?");
    if (!confirmed) return;

    stopSessionMonitoring();
    if (notificationRefreshTimer) clearInterval(notificationRefreshTimer);
    notificationRefreshTimer = null;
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

    if (["users", "audit", "kpi"].includes(page) && currentUser?.role !== "admin") {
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
        departments: "Departemen & Jabatan",
        calendar: "Kalender & Ulang Tahun",
        reports: "Laporan Karyawan",
        users: "Manajemen Pengguna",
        audit: "Audit Log Aktivitas",
        kpi: "KPI Karyawan",
        organization: "Struktur Organisasi",
        attendance: "Absensi",
        leave: "Pengajuan Cuti",
        profile: "Profil Saya",
        idcard: "ID Card Saya",
        settings: "Pengaturan"
    })[page] || "Dashboard";

    $("sidebar").classList.remove("open");

    if (page === "employees") renderEmployees();
    if (page === "users") loadUsers().catch(error => showToast(error.message || "Gagal memuat akun pengguna."));
    if (page === "audit") loadAuditLogs().catch(error => showToast(error.message || "Gagal memuat Audit Log."));
    if (page === "kpi" && currentUser?.role === "admin") loadKpiPage().catch(error => showToast(error.message || "Gagal memuat KPI."));
    if (page === "organization") loadOrganizationPage().catch(error => showToast(error.message || "Gagal memuat struktur organisasi."));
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
            <td>${escapeHTML(account.email || "Belum diatur")}</td>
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
    $("accountEmail").value = account?.email || "";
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
        email: $("accountEmail").value.trim(),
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


/* NOTIFIKASI TERPADU: ULANG TAHUN, CUTI, ABSENSI, DAN MASA KERJA/KONTRAK */
let notificationRefreshTimer = null;
let notificationItems = [];
let notificationReadIds = new Set();

function localDateKey(date = new Date()) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function dateAtLocalMidnight(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
function daysFromToday(value) {
    const date = dateAtLocalMidnight(value);
    if (!date) return null;
    const today = dateAtLocalMidnight(localDateKey());
    return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
        Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
}
function notificationDate(value) {
    const date = dateAtLocalMidnight(value);
    return date ? date.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : value || "—";
}
function notificationReadStorageKey() {
    return "peopledesk-notification-read-" + String(currentUser?.id || currentUser?.username || "guest");
}
function loadNotificationReadIds() {
    try { notificationReadIds = new Set(JSON.parse(localStorage.getItem(notificationReadStorageKey()) || "[]")); }
    catch { notificationReadIds = new Set(); }
}
function saveNotificationReadIds() {
    try { localStorage.setItem(notificationReadStorageKey(), JSON.stringify([...notificationReadIds].slice(-500))); }
    catch { /* Penyimpanan lokal mungkin dinonaktifkan browser. */ }
}
function pushNotification(items, item) {
    items.push({ ...item, id: String(item.id), read: notificationReadIds.has(String(item.id)) });
}
function getBirthdayNotifications(items) {
    employees.forEach(employee => {
        if (!employee.birthDate) return;
        const parts = employee.birthDate.split("-");
        if (parts.length !== 3) return;
        const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let next = new Date(today.getFullYear(), Number(parts[1]) - 1, Number(parts[2]));
        if (next < today) next = new Date(today.getFullYear() + 1, Number(parts[1]) - 1, Number(parts[2]));
        const diff = Math.round((Date.UTC(next.getFullYear(), next.getMonth(), next.getDate()) -
            Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
        if (diff !== 0 && diff !== 3) return;
        const dateKey = localDateKey(next);
        pushNotification(items, {
            id: "birthday:" + employee.id + ":" + dateKey,
            category: "Ulang tahun", icon: "🎂",
            title: diff === 0 ? "Ulang tahun hari ini" : "Ulang tahun H-3",
            message: employee.name + " · " + (employee.department || employee.position || "Karyawan"),
            detail: notificationDate(dateKey), tag: diff === 0 ? "Hari ini" : "H-3", priority: 2
        });
    });
}
function getContractAndAnniversaryNotifications(items) {
    employees.forEach(employee => {
        if (employee.status === "Kontrak" && employee.contractEndDate) {
            const diff = daysFromToday(employee.contractEndDate);
            if ([0, 3, 7, 14, 30].includes(diff)) {
                const label = diff === 0 ? "Berakhir hari ini" : "Berakhir H-" + diff;
                pushNotification(items, {
                    id: "contract:" + employee.id + ":" + employee.contractEndDate,
                    category: "Masa kontrak", icon: "📑",
                    title: "Kontrak " + label.toLowerCase(),
                    message: employee.name + " · " + (employee.department || employee.position || "Karyawan"),
                    detail: "Tanggal akhir: " + notificationDate(employee.contractEndDate),
                    tag: diff === 0 ? "Hari ini" : "H-" + diff, priority: diff <= 7 ? 1 : 3
                });
            }
        }
        const joined = dateAtLocalMidnight(employee.joinDate);
        if (!joined) return;
        const anniversary = new Date(joined.getFullYear() + 1, joined.getMonth(), joined.getDate());
        const anniversaryKey = localDateKey(anniversary);
        const diff = daysFromToday(anniversaryKey);
        if (diff === 0 || diff === 3) {
            pushNotification(items, {
                id: "anniversary:" + employee.id + ":" + anniversaryKey,
                category: "Masa kerja", icon: "🏅",
                title: diff === 0 ? "Genap 1 tahun masa kerja hari ini" : "Masa kerja 1 tahun H-3",
                message: employee.name + " · " + (employee.department || employee.position || "Karyawan"),
                detail: "Tanggal mulai: " + notificationDate(employee.joinDate),
                tag: diff === 0 ? "Hari ini" : "H-3", priority: 2
            });
        }
    });
}
function getLeaveNotifications(items, leaveRows) {
    const manager = canManageEmployees;
    const now = Date.now();
    leaveRows.forEach(row => {
        if (manager && row.status === "pending") {
            pushNotification(items, {
                id: "leave-pending:" + row.id, category: "Pengajuan cuti", icon: "📄",
                title: "Pengajuan cuti menunggu persetujuan",
                message: (row.name || "Karyawan") + " · " + (row.days || 0) + " hari",
                detail: notificationDate(row.startDate || row.start_date) + " – " + notificationDate(row.endDate || row.end_date),
                tag: "Perlu ditinjau", priority: 1
            });
        } else if (!manager && ["approved", "rejected"].includes(row.status)) {
            const changed = Date.parse(row.decided_at || row.decidedAt || row.created_at || row.createdAt || "");
            if (Number.isFinite(changed) && now - changed <= 30 * 86400000) {
                const approved = row.status === "approved";
                pushNotification(items, {
                    id: "leave-result:" + row.id + ":" + row.status, category: "Pengajuan cuti", icon: approved ? "✅" : "⚠️",
                    title: approved ? "Pengajuan cuti disetujui" : "Pengajuan cuti ditolak",
                    message: (row.days || 0) + " hari · " + (row.reason || "Pengajuan cuti"),
                    detail: notificationDate(row.startDate || row.start_date) + " – " + notificationDate(row.endDate || row.end_date),
                    tag: approved ? "Disetujui" : "Ditolak", priority: 2
                });
            }
        }
    });
}
function getAttendanceNotifications(items, attendanceRows) {
    const now = new Date();
    const today = localDateKey();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const byEmployee = new Map(attendanceRows.filter(row => row.attendanceDate === today).map(row => [String(row.employeeId), row]));
    const targets = canManageEmployees ? employees : employees.filter(employee =>
        String(employee.name || "").trim().toLocaleLowerCase("id-ID") === String(currentUser?.fullName || "").trim().toLocaleLowerCase("id-ID"));
    targets.forEach(employee => {
        const row = byEmployee.get(String(employee.id));
        const excused = row && ["Izin", "Sakit", "Cuti"].includes(row.status);
        if (excused) return;
        if (!row && minutes >= 9 * 60) {
            pushNotification(items, {
                id: "attendance-missing-in:" + employee.id + ":" + today,
                category: "Absensi", icon: "⏰", title: "Belum melakukan check-in",
                message: employee.name + " · " + (employee.department || employee.position || "Karyawan"),
                detail: "Belum ada catatan absensi hari ini.", tag: "Belum check-in", priority: 1
            });
            return;
        }
        if (!row) return;
        if (row.status === "Hadir" && row.checkIn && row.checkIn > "08:00") {
            pushNotification(items, {
                id: "attendance-late:" + employee.id + ":" + today,
                category: "Absensi", icon: "🕗", title: "Karyawan terlambat",
                message: employee.name + " · Check-in " + row.checkIn,
                detail: "Jam kerja dimulai pukul 08.00 WIB.", tag: "Terlambat", priority: 2
            });
        }
        if (row.status === "Hadir" && row.checkIn && !row.checkOut && minutes >= 17 * 60) {
            pushNotification(items, {
                id: "attendance-missing-out:" + employee.id + ":" + today,
                category: "Absensi", icon: "🚪", title: "Belum melakukan check-out",
                message: employee.name + " · " + (employee.department || employee.position || "Karyawan"),
                detail: "Jam kerja berakhir pukul 17.00 WIB.", tag: "Belum check-out", priority: 1
            });
        }
    });
}
async function loadNotifications() {
    if (!currentUser) return;
    const today = localDateKey();
    const year = today.slice(0, 4);
    const [attendanceResult, leaveResult] = await Promise.allSettled([
        apiRequest("/api/attendance?from=" + today + "&to=" + today, { method: "GET" }),
        apiRequest("/api/leave-requests?year=" + year, { method: "GET" })
    ]);
    const items = [];
    getBirthdayNotifications(items);
    getContractAndAnniversaryNotifications(items);
    if (leaveResult.status === "fulfilled") getLeaveNotifications(items, leaveResult.value.requests || []);
    if (attendanceResult.status === "fulfilled") getAttendanceNotifications(items, attendanceResult.value.attendance || []);
    notificationItems = items.sort((a, b) => a.priority - b.priority || a.category.localeCompare(b.category) || a.message.localeCompare(b.message));
    renderNotifications();
}
function renderNotifications() {
    const unread = notificationItems.filter(item => !item.read).length;
    const badge = $("notificationBadge");
    badge.textContent = unread > 99 ? "99+" : String(unread);
    badge.hidden = unread === 0;
    $("notificationSummary").textContent = notificationItems.length
        ? notificationItems.length + " notifikasi · " + unread + " belum dibaca"
        : "Tidak ada pengingat atau aktivitas baru";
    $("notificationMarkRead").hidden = unread === 0;
    $("notificationList").innerHTML = notificationItems.length ? notificationItems.map(item =>
        '<article class="notification-item' + (item.read ? ' notification-read' : '') + '"><div class="notification-icon">' + item.icon +
        '</div><div class="notification-copy"><strong>' + escapeHTML(item.title) + '</strong><span>' + escapeHTML(item.message) +
        '</span><small>' + escapeHTML(item.category + " · " + item.detail) + '</small></div><span class="birthday-tag">' +
        escapeHTML(item.tag) + '</span></article>'
    ).join("") : '<div class="notification-empty">Belum ada notifikasi untuk saat ini.</div>';
}
$("notificationMarkRead").addEventListener("click", () => {
    notificationItems.forEach(item => { item.read = true; notificationReadIds.add(item.id); });
    saveNotificationReadIds();
    renderNotifications();
});
$("notificationBell").addEventListener("click", event => {
    event.stopPropagation();
    const panel = $("notificationPanel");
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    $("notificationBell").setAttribute("aria-expanded", String(willOpen));
    if (willOpen) loadNotifications().catch(error => {
        $("notificationList").innerHTML = '<div class="notification-empty">Notifikasi belum dapat dimuat. ' + escapeHTML(error.message) + '</div>';
    });
});
document.addEventListener("click", event => {
    if (!event.target.closest(".notification-wrap")) {
        $("notificationPanel").hidden = true;
        $("notificationBell").setAttribute("aria-expanded", "false");
    }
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
            ${canManageEmployees ? `
            <td>
                <div class="actions">
                    <button class="action-btn detail"
                        data-detail="${escapeHTML(e.id)}">Detail Karyawan</button>
                    <button class="action-btn" data-edit="${escapeHTML(e.id)}">Edit</button>
                    <button class="action-btn delete" data-delete="${escapeHTML(e.id)}">Hapus</button>
                </div>
            </td>` : ""}
        </tr>
    `).join("");

    const actionHeading = $("employeeActionHeading");
    if (actionHeading) actionHeading.hidden = !canManageEmployees;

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
    loadNotifications().catch(error => console.warn("PeopleDesk notifications:", error));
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
    if (!canManageEmployees) {
        showToast("Detail karyawan hanya dapat diakses oleh Admin/HR. Lihat data pribadi Anda melalui menu Profil Saya.");
        return;
    }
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
            : "",
        employee.contractEndDate
            ? `Tanggal Berakhir Kontrak: ${formatDate(employee.contractEndDate)}`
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

$("downloadQRCode").addEventListener("click", async () => {
    const qrContainer = $("employeeQRCode");
    const canvas = qrContainer.querySelector("canvas");
    const image = qrContainer.querySelector("img");
    if (!canvas && !image) {
        showToast("Generate QR Code terlebih dahulu!");
        return;
    }

    try {
        // Buat PNG dengan quiet zone putih agar kamera mudah mendeteksi QR.
        // QR sumber tetap menggunakan token profil yang sama.
        const source = canvas || image;
        const sourceWidth = canvas ? canvas.width : (image.naturalWidth || image.width);
        const sourceHeight = canvas ? canvas.height : (image.naturalHeight || image.height);
        if (!sourceWidth || !sourceHeight) throw new Error("Ukuran QR Code tidak valid.");

        const outputSize = 800;
        const quietZone = 80; // 10% dari ukuran akhir; memberi ruang putih di semua sisi.
        const qrSize = outputSize - quietZone * 2;
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = outputSize;
        exportCanvas.height = outputSize;
        const ctx = exportCanvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unduhan QR tidak dapat dibuat.");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, outputSize, outputSize);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(source, quietZone, quietZone, qrSize, qrSize);

        const blob = await new Promise((resolve, reject) => {
            exportCanvas.toBlob(value => value ? resolve(value) : reject(new Error("Gagal menyiapkan gambar QR.")), "image/png");
        });
        const imageURL = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = imageURL;
        link.download = "QR_Karyawan_" + $("qrcodeNumber").textContent + ".png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(imageURL), 5000);
        showToast("QR Code berhasil diunduh dengan margin pemindaian.");

    } catch (error) {
        console.error("Download QR:", error);
        showToast(error.message || "QR Code tidak dapat disiapkan untuk diunduh.");
    }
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
