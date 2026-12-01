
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

function drawCardFitText(ctx,text,x,y,max,font,color,align="left"){
 let v=String(text||"—");ctx.font=font;while(ctx.measureText(v).width>max&&v.length>4)v=v.slice(0,-2)+"…";
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(v,x,y);ctx.textAlign="left";ctx.textBaseline="alphabetic";
}
function drawCardImageContain(ctx,img,x,y,w,h){
 const scale=Math.min(w/img.width,h/img.height),dw=img.width*scale,dh=img.height*scale;
 ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
}
function drawCardSkyline(ctx,x,y,w,h){
 ctx.save();ctx.globalAlpha=.2;ctx.fillStyle="#1e5eb8";
 const base=y+h*.82;
 for(let i=0;i<14;i++){const bx=x+i*w/14,bw=w/17,bh=h*(.12+(i%4)*.045);ctx.fillRect(bx,base-bh,bw,bh);ctx.fillRect(bx+bw*.2,base-bh-h*.045,bw*.6,h*.045);}
 ctx.strokeStyle="#1e5eb8";ctx.lineWidth=3;
 for(let i=0;i<5;i++){const bx=x+i*w/5+20;ctx.beginPath();ctx.moveTo(bx,base);ctx.lineTo(bx,base-h*.45);ctx.lineTo(bx+12,base-h*.49);ctx.lineTo(bx+24,base-h*.45);ctx.lineTo(bx+24,base);ctx.stroke();}
 ctx.restore();
}
async function loadMyIdCard(){
 $("myIdCardLoading").hidden=false;$("myIdCardError").textContent="";$("myIdCardPreview").hidden=true;$("downloadMyIdCard").disabled=true;
 try{
  const r=await apiRequest("/api/my-id-card",{method:"GET"});myIdCardEmployee=r.employee;myIdCardQrToken=r.employee.qrToken||"";const e=myIdCardEmployee;
  $("myIdCardName").textContent=e.name||"—";$("myIdCardNik").textContent=e.nik||"—";$("myIdCardPosition").textContent=e.position||"—";$("myIdCardDepartment").textContent=e.department||"—";
  $("myIdCardBackPosition").textContent=e.position||"—";$("myIdCardBackDepartment").textContent=e.department||"—";$("myIdCardOffice").textContent=e.office||"—";
  $("myIdCardInitials").textContent=initials(e.name||"HR");
  const p=$("myIdCardPhoto");p.hidden=true;$("myIdCardInitials").hidden=false;myIdCardPhotoReady=false;
  p.onload=()=>{myIdCardPhotoReady=true;p.hidden=false;$("myIdCardInitials").hidden=true;};
  p.onerror=()=>{myIdCardPhotoReady=false;p.hidden=true;$("myIdCardInitials").hidden=false;};
  p.removeAttribute("src");if(e.photoDataUrl)p.src=e.photoDataUrl;
  $("myIdCardLoading").hidden=true;$("myIdCardPreview").hidden=false;const q=$("myIdCardQr");q.innerHTML="";
  if(myIdCardQrToken&&typeof QRCode!=="undefined")new QRCode(q,{text:new URL("/profile.html?token="+encodeURIComponent(myIdCardQrToken),location.origin).toString(),width:180,height:180,correctLevel:QRCode.CorrectLevel.H});
  $("downloadMyIdCard").disabled=false;
 }catch(err){showMyIdCardError(err.message||"Gagal memuat ID Card.");}
}
$("downloadMyIdCard").addEventListener("click",async()=>{
 if(!myIdCardEmployee||!currentUser)return;const btn=$("downloadMyIdCard");btn.disabled=true;btn.textContent="Menyiapkan ID Card...";
 try{
  const e=myIdCardEmployee,c=document.createElement("canvas"),W=720,H=1280,G=42,M=36,fx=M,bx=M+W+G,top=M;
  c.width=M*2+W*2+G;c.height=H+M*2;const ctx=c.getContext("2d"),navy="#08295c",deep="#061f4b",blue="#087cf0",ink="#10234d",muted="#53627e";
  ctx.fillStyle="#f1f4f9";ctx.fillRect(0,0,c.width,c.height);
  const [logo,photo]=await Promise.all([loadCardImage("/api/public-company-logo").catch(()=>null),e.photoDataUrl?loadCardImage(e.photoDataUrl).catch(()=>null):Promise.resolve(null)]);
  const roundCard=x=>{ctx.beginPath();ctx.roundRect(x,top,W,H,54);ctx.fillStyle="#fff";ctx.fill();ctx.save();ctx.beginPath();ctx.roundRect(x,top,W,H,54);ctx.clip();};
  const finish=()=>ctx.restore();
  // FRONT: portrait composition
  roundCard(fx);
  ctx.fillStyle=deep;ctx.fillRect(fx,top,W,500);
  ctx.beginPath();ctx.moveTo(fx,top+490);ctx.bezierCurveTo(fx+170,top+385,fx+440,top+450,fx+W,top+300);ctx.lineTo(fx+W,top+410);ctx.bezierCurveTo(fx+470,top+560,fx+170,top+490,fx,top+610);ctx.closePath();ctx.fillStyle=blue;ctx.fill();
  ctx.beginPath();ctx.moveTo(fx,top+610);ctx.bezierCurveTo(fx+180,top+500,fx+440,top+555,fx+W,top+420);ctx.lineTo(fx+W,top+H);ctx.lineTo(fx,top+H);ctx.closePath();ctx.fillStyle="#f7f9fd";ctx.fill();
  // company logo + name
  if(logo){ctx.fillStyle="#fff";ctx.beginPath();ctx.roundRect(fx+74,top+74,128,128,28);ctx.fill();drawCardImageContain(ctx,logo,fx+90,top+90,96,96);}
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",fx+225,top+126,445,"bold 29px Arial","#fff");
  drawCardFitText(ctx,"EMPLOYEE IDENTIFICATION",fx+225,top+174,445,"22px Arial","#dce9ff");
  // employee portrait
  const px=fx+190,py=top+285,pw=340,ph=440;
  ctx.beginPath();ctx.roundRect(px-13,py-13,pw+26,ph+26,52);ctx.fillStyle="#fff";ctx.fill();
  ctx.beginPath();ctx.roundRect(px,py,pw,ph,42);ctx.fillStyle="#e8edf7";ctx.fill();
  if(photo){ctx.save();ctx.beginPath();ctx.roundRect(px,py,pw,ph,42);ctx.clip();drawIdCardCover(ctx,photo,px,py,pw,ph);ctx.restore();}
  else drawCardFitText(ctx,initials(e.name||"HR"),px+pw/2,py+ph/2,260,"bold 92px Arial",blue,"center");
  drawCardFitText(ctx,e.name,fx+W/2,top+800,620,"bold 48px Arial",ink,"center");
  ctx.fillStyle=blue;ctx.fillRect(fx+95,top+846,W-190,5);
  drawCardFitText(ctx,e.position,fx+W/2,top+905,620,"bold 32px Arial",ink,"center");
  drawCardFitText(ctx,e.department,fx+W/2,top+952,620,"26px Arial",muted,"center");
  // Employee ID band
  ctx.fillStyle="#eef3fc";ctx.beginPath();ctx.roundRect(fx+66,top+1020,W-132,105,24);ctx.fill();
  drawCardFitText(ctx,"EMPLOYEE ID",fx+112,top+1053,500,"bold 18px Arial",muted);
  drawCardFitText(ctx,e.nik,fx+112,top+1095,500,"bold 30px Arial",ink);
  ctx.fillStyle=deep;ctx.fillRect(fx,top+1160,W,120);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",fx+W/2,top+1203,640,"bold 25px Arial","#fff","center");
  drawCardFitText(ctx,"Together for a Better Tomorrow",fx+W/2,top+1242,640,"italic 21px Arial","#dce9ff","center");
  finish();
  // BACK: company header, employment details, QR, industrial footer
  roundCard(bx);
  ctx.fillStyle=deep;ctx.fillRect(bx,top,W,330);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI",bx+W/2,top+112,640,"bold 34px Arial","#fff","center");
  drawCardFitText(ctx,"Together for a Better Tomorrow",bx+W/2,top+162,640,"italic 25px Arial","#e1eaff","center");
  ctx.strokeStyle="#8ca6cc";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx+70,top+220);ctx.lineTo(bx+W-70,top+220);ctx.stroke();
  ctx.beginPath();ctx.moveTo(bx,top+330);ctx.bezierCurveTo(bx+200,top+285,bx+490,top+320,bx+W,top+420);ctx.lineTo(bx+W,top+H);ctx.lineTo(bx,top+H);ctx.closePath();ctx.fillStyle="#f8faff";ctx.fill();
  const rows=[["POSITION",e.position],["DEPARTMENT",e.department],["OFFICE",e.office]];
  rows.forEach((r,i)=>{const yy=top+410+i*116;ctx.beginPath();ctx.arc(bx+92,yy,34,0,Math.PI*2);ctx.fillStyle=i===1?deep:"#0757c7";ctx.fill();drawCardFitText(ctx,["◆","⌖","▦"][i],bx+92,yy,60,"bold 31px Arial","#fff","center");drawCardFitText(ctx,r[0],bx+164,yy-17,470,"20px Arial",muted);drawCardFitText(ctx,r[1],bx+164,yy+20,470,"bold 27px Arial",ink);});
  // QR image
  if(myIdCardQrToken&&typeof QRCode!=="undefined"){
   const holder=document.createElement("div");new QRCode(holder,{text:new URL("/profile.html?token="+encodeURIComponent(myIdCardQrToken),location.origin).toString(),width:300,height:300,correctLevel:QRCode.CorrectLevel.H});
   const qr=holder.querySelector("canvas")||holder.querySelector("img");
   if(qr){const qx=bx+210,qy=top+770,qs=300;ctx.beginPath();ctx.roundRect(qx-24,qy-24,qs+48,qs+48,34);ctx.fillStyle="#fff";ctx.fill();ctx.drawImage(qr,qx,qy,qs,qs);}
  }
  ctx.beginPath();ctx.roundRect(bx+210,top+1115,300,58,28);ctx.fillStyle=navy;ctx.fill();
  drawCardFitText(ctx,"SCAN FOR PROFILE",bx+360,top+1144,270,"bold 21px Arial","#fff","center");
  drawCardSkyline(ctx,bx,top+1160,W,120);
  ctx.fillStyle=deep;ctx.fillRect(bx,top+1210,W,70);
  drawCardFitText(ctx,"PT PUTRANATA ADI MANDIRI  |  PEOPLE OPERATIONS",bx+W/2,top+1245,660,"bold 15px Arial","#fff","center");
  finish();
  const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));if(!blob)throw Error("Gagal membuat file gambar.");
  const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="PT-Putranata-ID-Card-"+String(e.nik||e.id||"employee").replace(/[^a-z0-9_-]/gi,"_")+".png";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);showToast("ID Card dua sisi berhasil dibuat.");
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
