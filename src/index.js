
const COOKIE_NAME = "peopledesk_session";
const SESSION_IDLE_MINUTES = 20;
const SESSION_IDLE_MS = SESSION_IDLE_MINUTES * 60 * 1000;
const ITERATIONS = 100000;

const EMPLOYEE_FIELDS = [
  "nik", "name", "gender", "birthPlace", "birthDate",
  "religion", "office", "phone", "email", "address",
  "education", "department", "position", "joinDate", "status", "contractEndDate"
];

const COLUMN_MAP = {
  nik: "nik",
  name: "name",
  gender: "gender",
  birthPlace: "birth_place",
  birthDate: "birth_date",
  religion: "religion",
  office: "office",
  phone: "phone",
  email: "email",
  address: "address",
  education: "education",
  department: "department",
  position: "position",
  joinDate: "join_date",
  status: "status",
  contractEndDate: "contract_end_date"
};

function normalizeEmployeeName(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("id-ID");
}

// Membaca tanggal masuk dari format date input (YYYY-MM-DD), timestamp ISO,
// atau format lokal DD/MM/YYYY dan DD-MM-YYYY.
function parseEmploymentDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;

  let year, month, day;
  let match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!match) return null;
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day) return null;
  return date;
}

function hasCompletedOneYear(joinDate, referenceDate) {
  const joined = parseEmploymentDate(joinDate);
  if (!joined || !(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime())) return false;
  const anniversary = new Date(joined.getTime());
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  return referenceDate.getTime() > anniversary.getTime();
}
function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function sha256(value) {
  const result = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return base64url(new Uint8Array(result));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256"
    },
    key,
    256
  );

  return `pbkdf2$${ITERATIONS}$${base64url(salt)}$${base64url(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  try {
    const [algorithm, iterations, saltText, expected] = stored.split("$");
    if (algorithm !== "pbkdf2") return false;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );

    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: fromBase64url(saltText),
        iterations: Number(iterations),
        hash: "SHA-256"
      },
      key,
      256
    );

    const actual = base64url(new Uint8Array(bits));
    return actual === expected;
  } catch {
    return false;
  }
}

function getCookie(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  const item = cookie.split(";").map(v => v.trim())
    .find(v => v.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}

function sessionCookie(token) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_IDLE_MINUTES * 60}`;
}

function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

function validOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function ensureEmployeeContractSchema(env) {
  const columns = await env.DB.prepare("PRAGMA table_info(employees)").all();
  const names = new Set(columns.results.map(column => column.name));
  if (!names.has("contract_end_date")) {
    await env.DB.prepare("ALTER TABLE employees ADD COLUMN contract_end_date TEXT DEFAULT ''").run();
  }
}

function employeeResponse(row) {
  return {
    id: String(row.id),
    nik: row.nik,
    name: row.name,
    gender: row.gender,
    birthPlace: row.birth_place,
    birthDate: row.birth_date,
    religion: row.religion,
    office: row.office,
    phone: row.phone,
    email: row.email,
    address: row.address,
    education: row.education,
    department: row.department,
    position: row.position,
    joinDate: row.join_date,
    status: row.status,
    contractEndDate: row.contract_end_date || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photoUrl: `/api/employees/${row.id}/photo`
  };
}

async function currentUser(request, env) {
  const token = getCookie(request, COOKIE_NAME);
  if (!token) return null;

  const tokenHash = await sha256(token);

  const now = new Date().toISOString();
  const result = await env.DB.prepare(`
    SELECT
      s.id AS session_id,
      u.id,
      u.username,
      u.full_name,
      u.role,
      u.is_active
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
      AND s.expires_at > ?
      AND u.is_active = 1
    LIMIT 1
  `).bind(tokenHash, now).first();

  if (!result) return null;

  // Sliding expiration: setiap request API yang terautentikasi
  // memperpanjang masa berlaku sesi selama 20 menit sejak aktivitas terakhir.
  const newExpiry = new Date(Date.now() + SESSION_IDLE_MS).toISOString();
  await env.DB.prepare(
    "UPDATE sessions SET expires_at = ? WHERE id = ?"
  ).bind(newExpiry, result.session_id).run();

  // Digunakan untuk memperbarui masa berlaku cookie browser juga.
  result.session_token = token;
  return result;
}

function canManage(user) {
  return user && ["admin", "hr"].includes(user.role);
}

async function createSession(env, userId) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = base64url(bytes);
  const tokenHash = await sha256(token);
  const expires = new Date(Date.now() + SESSION_IDLE_MS).toISOString();

  await env.DB.prepare(`
    INSERT INTO sessions (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
  `).bind(userId, tokenHash, expires).run();

  return token;
}


async function ensureUserEmployeeLinkSchema(env) {
  const columns = await env.DB.prepare("PRAGMA table_info(users)").all();
  const names = new Set((columns.results || []).map(column => column.name));
  if (!names.has("employee_id")) {
    try {
      await env.DB.prepare("ALTER TABLE users ADD COLUMN employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL").run();
    } catch (error) {
      const refreshed = await env.DB.prepare("PRAGMA table_info(users)").all();
      if (!(refreshed.results || []).some(column => column.name === "employee_id")) throw error;
    }
  }
  const [users, employees] = await Promise.all([
    env.DB.prepare("SELECT id, full_name FROM users WHERE employee_id IS NULL").all(),
    env.DB.prepare("SELECT id, name FROM employees").all()
  ]);
  for (const account of users.results || []) {
    const key = normalizeEmployeeName(account.full_name);
    if (!key) continue;
    const matches = (employees.results || []).filter(employee => normalizeEmployeeName(employee.name) === key);
    if (matches.length === 1) await env.DB.prepare("UPDATE users SET employee_id = ? WHERE id = ? AND employee_id IS NULL").bind(matches[0].id, account.id).run();
  }
}

async function ensurePasswordRecoverySchema(env) {
  const columns = await env.DB.prepare("PRAGMA table_info(users)").all();
  const names = new Set((columns.results || []).map(column => column.name));
  if (!names.has("email")) {
    try {
      await env.DB.prepare("ALTER TABLE users ADD COLUMN email TEXT NOT NULL DEFAULT ''").run();
    } catch (error) {
      // Another request may have completed the same first-run migration.
      const refreshed = await env.DB.prepare("PRAGMA table_info(users)").all();
      if (!(refreshed.results || []).some(column => column.name === "email")) throw error;
    }
  }
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_requests (
    attempt_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 0,
    window_started_at INTEGER NOT NULL
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    otp_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_verified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`).run();
}
function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim()) && String(value || "").trim().length <= 254;
}
function escapeEmailHtml(value) {
  return String(value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

async function sendPasswordResetOtp(env, email, otp, recipientName = "") {
  if (!env.GAS_EMAIL_URL || !env.GAS_EMAIL_SECRET) {
    throw new Error("Layanan email Gmail belum dikonfigurasi.");
  }
  const safeName = escapeEmailHtml(recipientName.trim() || "Pengguna PeopleDesk");
  const subject = "Kode OTP Reset Password PeopleDesk";
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"></head>
  <body style="margin:0;padding:28px;background:#f3f6fb;font-family:Arial,sans-serif;color:#26344d">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden">
        <tr><td align="center" style="background:#172b4d;padding:26px;color:#fff"><div style="font-size:26px;font-weight:bold">PeopleDesk</div><div style="font-size:10px;letter-spacing:2px;margin-top:6px">HUMAN RESOURCE INFORMATION SYSTEM</div></td></tr>
        <tr><td style="padding:32px">
          <h2 style="margin:0 0 16px;color:#172b4d">Kode Verifikasi Reset Password</h2>
          <p>Halo <strong>${safeName}</strong>,</p>
          <p>Gunakan kode berikut untuk mengatur ulang password akun PeopleDesk Anda:</p>
          <div style="margin:26px 0;padding:18px;text-align:center;background:#f1f5fb;border-radius:10px;font-size:34px;font-weight:bold;letter-spacing:10px;color:#172b4d">${otp}</div>
          <p style="font-size:13px;color:#475569;line-height:1.7">Kode berlaku selama <strong>2 menit</strong>, hanya dapat digunakan satu kali, dan maksimal 5 kali percobaan. Jangan bagikan kode ini kepada siapa pun.</p>
          <p style="font-size:13px;color:#64748b">Jika Anda tidak meminta reset password, abaikan email ini.</p>
        </td></tr>
        <tr><td style="padding:18px;text-align:center;background:#f8fafc;color:#64748b;font-size:12px">Email otomatis dari PeopleDesk - PT Yura Elektrik.</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  const textBody = `Halo ${recipientName.trim() || "Pengguna PeopleDesk"},\n\nKode OTP reset password PeopleDesk Anda: ${otp}\n\nKode berlaku selama 2 menit, hanya dapat digunakan satu kali, dan maksimal 5 kali percobaan. Jangan bagikan kode ini kepada siapa pun.\n\nJika Anda tidak meminta reset password, abaikan email ini.`;
  const response = await fetch(env.GAS_EMAIL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: env.GAS_EMAIL_SECRET, to: email, subject, htmlBody: html, textBody }),
    redirect: "follow"
  });
  if (!response.ok) throw new Error("Pengiriman email OTP gagal: HTTP " + response.status);
  const responseText = await response.text();
  let result;
  try { result = JSON.parse(responseText); }
  catch { throw new Error("Respons layanan Gmail tidak valid."); }
  if (!result || result.success !== true) throw new Error(result?.message || "Gmail menolak pengiriman OTP.");
}
async function ensureLoginAttemptsTable(env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      attempt_key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      window_started_at INTEGER NOT NULL,
      blocked_until INTEGER
    )
  `).run();
}

async function getLoginAttemptKey(request, username) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  return sha256(`${ip}|\u0000|${String(username || "").trim().toLowerCase()}`);
}

async function getLoginBlock(env, attemptKey, now) {
  const row = await env.DB.prepare(
    "SELECT blocked_until FROM login_attempts WHERE attempt_key = ?"
  ).bind(attemptKey).first();
  return row && Number(row.blocked_until || 0) > now
    ? Number(row.blocked_until) : 0;
}

async function recordFailedLogin(env, attemptKey, now) {
  const windowMs = 15 * 60 * 1000;
  const row = await env.DB.prepare(
    "SELECT attempts, window_started_at FROM login_attempts WHERE attempt_key = ?"
  ).bind(attemptKey).first();

  const inWindow = row && now - Number(row.window_started_at) < windowMs;
  const attempts = inWindow ? Number(row.attempts) + 1 : 1;
  const windowStartedAt = inWindow ? Number(row.window_started_at) : now;
  const blockedUntil = attempts >= 5 ? now + windowMs : null;

  await env.DB.prepare(`
    INSERT INTO login_attempts (attempt_key, attempts, window_started_at, blocked_until)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(attempt_key) DO UPDATE SET
      attempts = excluded.attempts,
      window_started_at = excluded.window_started_at,
      blocked_until = excluded.blocked_until
  `).bind(attemptKey, attempts, windowStartedAt, blockedUntil).run();

  return blockedUntil || 0;
}


async function ensureOrganizationTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_reporting (
    employee_id INTEGER PRIMARY KEY,
    manager_id INTEGER,
    updated_by INTEGER,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK(manager_id IS NULL OR manager_id <> employee_id),
    FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY(manager_id) REFERENCES employees(id) ON DELETE SET NULL
  )`).run();
}

async function ensureKpiTables(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS kpi_indicators (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL DEFAULT '',
    target REAL NOT NULL,
    weight REAL NOT NULL,
    direction TEXT NOT NULL DEFAULT 'higher' CHECK(direction IN ('higher','lower')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS kpi_evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    indicator_id INTEGER NOT NULL,
    period TEXT NOT NULL,
    actual REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    target_snapshot REAL NOT NULL,
    weight_snapshot REAL NOT NULL,
    direction_snapshot TEXT NOT NULL,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, indicator_id, period),
    FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY(indicator_id) REFERENCES kpi_indicators(id)
  )`).run();
}

async function ensureAuditLogTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    username TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    method TEXT NOT NULL DEFAULT '',
    endpoint TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}

async function writeAuditLog(env, user, request, action, description) {
  await ensureAuditLogTable(env);
  await env.DB.prepare(`INSERT INTO audit_logs
    (user_id, username, full_name, role, action, description, method, endpoint, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(user?.id || null, user?.username || '', user?.full_name || '', user?.role || '',
    action, description, request.method, new URL(request.url).pathname,
    request.headers.get('CF-Connecting-IP') || '').run();
}

async function ensureAttendanceTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    attendance_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Hadir','Izin','Sakit','Cuti','Alpha')),
    check_in TEXT DEFAULT '',
    check_out TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_by INTEGER,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, attendance_date),
    FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
  )`).run();
  const columns = await env.DB.prepare("PRAGMA table_info(attendance)").all();
  const names = new Set(columns.results.map(column => column.name));
  if (!names.has("check_in_photo")) {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN check_in_photo TEXT").run();
  }
  if (!names.has("check_out_photo")) {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN check_out_photo TEXT").run();
  }
}

function jakartaDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}


async function ensureGoogleDriveSchema(env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS google_drive_integration (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      encrypted_refresh_token TEXT NOT NULL,
      folder_id TEXT NOT NULL,
      connected_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS google_drive_oauth_states (
      state_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS google_drive_photo_files (
      employee_id INTEGER PRIMARY KEY,
      file_id TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      employee_nik TEXT,
      updated_at TEXT NOT NULL
    )
  `).run();
  const photoFileColumns = await env.DB.prepare("PRAGMA table_info(google_drive_photo_files)").all();
  if (!(photoFileColumns.results || []).some(column => column.name === "employee_nik")) {
    await env.DB.prepare("ALTER TABLE google_drive_photo_files ADD COLUMN employee_nik TEXT").run();
  }
}

async function googleDriveEncryptionKey(env) {
  const encoded = String(env.GOOGLE_TOKEN_ENCRYPTION_KEY || "");
  if (!encoded) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY belum dikonfigurasi.");
  const bytes = fromBase64url(encoded);
  if (bytes.length !== 32) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY harus berupa 32 byte base64url.");
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptGoogleDriveToken(env, token) {
  const key = await googleDriveEncryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return base64url(new Uint8Array([...iv, ...new Uint8Array(encrypted)]));
}

async function googleDriveAccessToken(env, refreshToken) {
  const body = new URLSearchParams({
    client_id: String(env.GOOGLE_CLIENT_ID || ""),
    client_secret: String(env.GOOGLE_CLIENT_SECRET || ""),
    refresh_token: refreshToken,
    grant_type: "refresh_token"
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    throw new Error("Tidak dapat memperbarui akses Google Drive.");
  }
  return result.access_token;
}


async function decryptGoogleDriveToken(env, encryptedToken) {
  const packed = fromBase64url(String(encryptedToken || ""));
  if (packed.length <= 12) throw new Error("Token Google Drive terenkripsi tidak valid.");
  const iv = packed.slice(0, 12);
  const ciphertext = packed.slice(12);
  const key = await googleDriveEncryptionKey(env);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}

async function uploadGoogleDrivePhoto(env, integration, employeeId, employeeNik, dataUrl) {
  const match = String(dataUrl || "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("Format foto profil tidak valid untuk backup.");
  const mimeType = match[1];
  const extension = mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1];
  const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  const refreshToken = await decryptGoogleDriveToken(env, integration.encrypted_refresh_token);
  const accessToken = await googleDriveAccessToken(env, refreshToken);
  const boundary = "peopledesk_" + base64url(crypto.getRandomValues(new Uint8Array(18)));
  const metadata = JSON.stringify({
    name: "employee-" + employeeId + "-" + Date.now() + "." + extension,
    mimeType,
    parents: [integration.folder_id],
    appProperties: { peopledeskEmployeeId: String(employeeId), peopledeskNik: String(employeeNik || "") }
  });
  const encoder = new TextEncoder();
  const prefix = encoder.encode(
    "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
    metadata + "\r\n--" + boundary + "\r\nContent-Type: " + mimeType + "\r\n\r\n"
  );
  const suffix = encoder.encode("\r\n--" + boundary + "--");
  const body = new Uint8Array(prefix.length + bytes.length + suffix.length);
  body.set(prefix, 0);
  body.set(bytes, prefix.length);
  body.set(suffix, prefix.length + bytes.length);
  const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + accessToken,
      "Content-Type": "multipart/related; boundary=" + boundary
    },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.id) {
    console.error("Google Drive photo upload failed:", result.error?.message || response.status);
    throw new Error("Backup foto ke Google Drive gagal.");
  }
  return { fileId: result.id, mimeType };
}

async function deleteGoogleDriveFile(env, integration, fileId) {
  if (!fileId) return;
  const refreshToken = await decryptGoogleDriveToken(env, integration.encrypted_refresh_token);
  const accessToken = await googleDriveAccessToken(env, refreshToken);
  const response = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId), {
    method: "DELETE",
    headers: { "Authorization": "Bearer " + accessToken }
  });
  if (!response.ok && response.status !== 404) {
    console.error("Google Drive old photo cleanup failed:", response.status);
  }
}

async function createGoogleDriveBackupFolder(accessToken) {
  // Gunakan kembali folder yang pernah dibuat aplikasi agar re-authorize
  // tidak menghasilkan folder backup duplikat.
  const folderName = "PeopleDesk Profile Photo Backup";
  const query = "name = '" + folderName + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false";
  const listUrl = new URL("https://www.googleapis.com/drive/v3/files");
  listUrl.search = new URLSearchParams({
    q: query,
    pageSize: "10",
    orderBy: "createdTime",
    fields: "files(id,name,mimeType,createdTime)"
  }).toString();
  const listResponse = await fetch(listUrl.toString(), {
    headers: { "Authorization": "Bearer " + accessToken }
  });
  const listResult = await listResponse.json().catch(() => ({}));
  if (!listResponse.ok) {
    console.error("Google Drive folder lookup failed:", listResult.error?.message || listResponse.status);
    throw new Error("Folder cadangan Google Drive tidak dapat diperiksa.");
  }
  const existingFolder = (listResult.files || []).find(file =>
    file.name === folderName && file.mimeType === "application/vnd.google-apps.folder"
  );
  if (existingFolder?.id) return existingFolder.id;

  const response = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + accessToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder"
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.id) {
    console.error("Google Drive folder creation failed:", result.error?.message || response.status);
    throw new Error("Folder cadangan Google Drive tidak dapat dibuat.");
  }
  return result.id;
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !validOrigin(request)) {
    return json({ success: false, message: "Origin tidak diizinkan." }, 403);
  }



  // OAuth callback Google Drive harus diproses sebelum pemeriksaan sesi PeopleDesk.
  if (path === "/api/google-drive/callback" && method === "GET") {
    const oauthError = url.searchParams.get("error");
    if (oauthError) return new Response("Otorisasi Google Drive dibatalkan. Silakan kembali ke PeopleDesk.", { status: 400 });
    const code = String(url.searchParams.get("code") || "");
    const state = String(url.searchParams.get("state") || "");
    if (!code || !/^[A-Za-z0-9_-]{40,60}$/.test(state)) {
      return new Response("Callback Google Drive tidak valid.", { status: 400 });
    }
    await ensureGoogleDriveSchema(env);
    const stateHash = await sha256(state);
    const pending = await env.DB.prepare(
      "SELECT state_hash, user_id FROM google_drive_oauth_states WHERE state_hash = ? AND expires_at > ? LIMIT 1"
    ).bind(stateHash, new Date().toISOString()).first();
    if (!pending) return new Response("State OAuth tidak valid atau sudah kedaluwarsa. Silakan mulai koneksi ulang dari PeopleDesk.", { status: 400 });
    // Pastikan akun Admin/HR yang memulai OAuth masih aktif saat callback kembali.
    const initiatingUser = await env.DB.prepare(
      "SELECT id, role, is_active FROM users WHERE id = ? LIMIT 1"
    ).bind(pending.user_id).first();
    await env.DB.prepare("DELETE FROM google_drive_oauth_states WHERE state_hash = ?").bind(stateHash).run();
    if (!initiatingUser || Number(initiatingUser.is_active) !== 1 || !["admin", "hr"].includes(initiatingUser.role)) {
      return new Response("Akun yang memulai koneksi Google Drive sudah tidak aktif atau tidak memiliki izin Admin/HR.", { status: 403 });
    }

    const redirectUri = String(env.GOOGLE_REDIRECT_URI || (url.origin + "/api/google-drive/callback"));
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: String(env.GOOGLE_CLIENT_ID || ""),
        client_secret: String(env.GOOGLE_CLIENT_SECRET || ""),
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      })
    });
    const tokenResult = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenResult.refresh_token || !tokenResult.access_token) {
      console.error("Google OAuth token exchange failed:", tokenResult.error || tokenResponse.status);
      return new Response("Google tidak memberikan token yang diperlukan. Periksa konfigurasi OAuth dan coba hubungkan kembali.", { status: 502 });
    }

    const folderId = await createGoogleDriveBackupFolder(tokenResult.access_token);
    const encryptedToken = await encryptGoogleDriveToken(env, tokenResult.refresh_token);
    const now = new Date().toISOString();
    await env.DB.prepare(`
      INSERT INTO google_drive_integration (id, encrypted_refresh_token, folder_id, connected_at, updated_at)
      VALUES (1, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET encrypted_refresh_token=excluded.encrypted_refresh_token,
        folder_id=excluded.folder_id, updated_at=excluded.updated_at
    `).bind(encryptedToken, folderId, now, now).run();
    return new Response("Google Drive berhasil dihubungkan dengan PeopleDesk. Anda dapat menutup halaman ini.", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }

  // Public password recovery endpoints using email OTP.
  if (path === "/api/forgot-password" && method === "POST") {
    await ensurePasswordRecoverySchema(env);
    const body = await readBody(request);
    const email = String(body?.email || "").trim().toLowerCase();
    if (!validEmail(email)) return json({ success: false, message: "Masukkan alamat email yang valid." }, 400);
    const genericMessage = "Jika email tersebut terdaftar pada akun PeopleDesk, kode OTP akan dikirim. Periksa inbox atau folder spam.";
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const attemptKey = await sha256(ip + "|" + email);
    const now = Date.now();
    const previous = await env.DB.prepare("SELECT attempts, window_started_at FROM password_reset_requests WHERE attempt_key = ?").bind(attemptKey).first();
    const activeWindow = previous && now - Number(previous.window_started_at) < 15 * 60 * 1000;
    const attempts = activeWindow ? Number(previous.attempts) + 1 : 1;
    const windowStarted = activeWindow ? Number(previous.window_started_at) : now;
    await env.DB.prepare(`INSERT INTO password_reset_requests (attempt_key, attempts, window_started_at)
      VALUES (?, ?, ?) ON CONFLICT(attempt_key) DO UPDATE SET attempts=excluded.attempts, window_started_at=excluded.window_started_at`)
      .bind(attemptKey, attempts, windowStarted).run();
    if (attempts > 3) return json({ success: true, message: genericMessage });
    const matches = await env.DB.prepare("SELECT id, full_name FROM users WHERE lower(email) = ? AND is_active = 1 LIMIT 2").bind(email).all();
    if (matches.results.length !== 1) return json({ success: true, message: genericMessage });
    const account = matches.results[0];
    const priorOtp = await env.DB.prepare("SELECT created_at FROM password_reset_otps WHERE user_id = ?").bind(account.id).first();
    if (priorOtp && now - Date.parse(priorOtp.created_at) < 60 * 1000) return json({ success: true, message: genericMessage });
    const otp = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    const expiresAt = new Date(now + 2 * 60 * 1000).toISOString();
    const createdAt = new Date(now).toISOString();
    const otpHash = await sha256(String(env.GAS_EMAIL_SECRET) + "|" + account.id + "|" + otp);
    await env.DB.prepare("INSERT INTO password_reset_otps (user_id, otp_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?) ON CONFLICT(user_id) DO UPDATE SET otp_hash=excluded.otp_hash, expires_at=excluded.expires_at, attempts=0, created_at=excluded.created_at")
      .bind(account.id, otpHash, expiresAt, createdAt).run();
    try {
      await sendPasswordResetOtp(env, email, otp, account.full_name || "");
    } catch (error) {
      await env.DB.prepare("DELETE FROM password_reset_otps WHERE user_id = ?").bind(account.id).run();
      console.error("Password recovery OTP could not be sent:", error.message);
    }
    return json({ success: true, message: genericMessage });
  }

  if (path === "/api/verify-reset-otp" && method === "POST") {
    await ensurePasswordRecoverySchema(env);
    const body = await readBody(request);
    const email = String(body?.email || "").trim().toLowerCase();
    const otp = String(body?.otp || "").trim();
    if (!validEmail(email)) return json({ success: false, message: "Alamat email tidak valid." }, 400);
    if (!/^\d{6}$/.test(otp)) return json({ success: false, message: "Masukkan kode OTP 6 digit." }, 400);
    const account = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ? AND is_active = 1 LIMIT 1").bind(email).first();
    if (!account) return json({ success: false, message: "Kode OTP salah atau sudah kedaluwarsa." }, 400);
    const record = await env.DB.prepare("SELECT id, otp_hash, expires_at, attempts FROM password_reset_otps WHERE user_id = ?").bind(account.id).first();
    if (!record || Date.parse(record.expires_at) <= Date.now() || Number(record.attempts) >= 5) {
      await env.DB.prepare("DELETE FROM password_reset_otps WHERE user_id = ?").bind(account.id).run();
      return json({ success: false, message: "Kode OTP salah atau sudah kedaluwarsa. Silakan minta kode baru." }, 400);
    }
    const candidateHash = await sha256(String(env.GAS_EMAIL_SECRET) + "|" + account.id + "|" + otp);
    if (candidateHash !== record.otp_hash) {
      const nextAttempts = Number(record.attempts) + 1;
      if (nextAttempts >= 5) await env.DB.prepare("DELETE FROM password_reset_otps WHERE user_id = ?").bind(account.id).run();
      else await env.DB.prepare("UPDATE password_reset_otps SET attempts = ? WHERE id = ?").bind(nextAttempts, record.id).run();
      return json({ success: false, message: nextAttempts >= 5 ? "Batas percobaan OTP tercapai. Silakan minta kode baru." : "Kode OTP salah. Sisa percobaan: " + (5 - nextAttempts) + "." }, 400);
    }
    const consumed = await env.DB.prepare("DELETE FROM password_reset_otps WHERE id = ? AND otp_hash = ?").bind(record.id, candidateHash).run();
    if (Number(consumed.meta?.changes || 0) !== 1) return json({ success: false, message: "Kode OTP sudah digunakan atau tidak valid." }, 400);
    const random = crypto.getRandomValues(new Uint8Array(32));
    const resetToken = Array.from(random, byte => byte.toString(16).padStart(2, "0")).join("");
    const tokenHash = await sha256(String(env.GAS_EMAIL_SECRET) + "|verified|" + resetToken);
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    await env.DB.prepare("DELETE FROM password_reset_verified WHERE user_id = ?").bind(account.id).run();
    await env.DB.prepare("INSERT INTO password_reset_verified (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)").bind(account.id, tokenHash, expiresAt, createdAt).run();
    return json({ success: true, message: "Kode OTP berhasil diverifikasi. Silakan buat password baru.", resetToken });
  }

  if (path === "/api/reset-password" && method === "POST") {
    await ensurePasswordRecoverySchema(env);
    const body = await readBody(request);
    const resetToken = String(body?.resetToken || "");
    const password = String(body?.password || "");
    if (!/^[a-f0-9]{64}$/.test(resetToken)) return json({ success: false, message: "Sesi verifikasi tidak valid. Silakan ulangi proses OTP." }, 400);
    if (password.length < 8 || password.length > 128) return json({ success: false, message: "Password baru harus terdiri dari 8–128 karakter." }, 400);
    const tokenHash = await sha256(String(env.GAS_EMAIL_SECRET) + "|verified|" + resetToken);
    const record = await env.DB.prepare("SELECT id, user_id, expires_at FROM password_reset_verified WHERE token_hash = ?").bind(tokenHash).first();
    if (!record || Date.parse(record.expires_at) <= Date.now()) {
      if (record) await env.DB.prepare("DELETE FROM password_reset_verified WHERE id = ?").bind(record.id).run();
      return json({ success: false, message: "Sesi verifikasi sudah kedaluwarsa. Silakan minta OTP baru." }, 400);
    }
    const consumed = await env.DB.prepare("DELETE FROM password_reset_verified WHERE id = ? AND token_hash = ?").bind(record.id, tokenHash).run();
    if (Number(consumed.meta?.changes || 0) !== 1) return json({ success: false, message: "Sesi verifikasi sudah digunakan atau tidak valid." }, 400);
    await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await hashPassword(password), record.user_id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(record.user_id).run();
    return json({ success: true, message: "Password berhasil diperbarui. Silakan masuk menggunakan password baru." }, 200, { "Set-Cookie": clearCookie() });
  }

  // Migrate account email and recovery tables before account-management requests.
  if (path === "/api/users" || /^\/api\/users\/\d+$/.test(path)) await ensurePasswordRecoverySchema(env);

  // STATUS API
  if (path === "/api/health" && method === "GET") {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'"
    ).all();

    return json({
      success: true,
      message: "PeopleDesk API terhubung ke D1",
      tables: result.results
    });
  }

  // MEMBUAT ADMIN PERTAMA
  if (path === "/api/setup-admin" && method === "POST") {
    await ensurePasswordRecoverySchema(env);
    if (!env.BOOTSTRAP_SECRET) {
      return json({ success: false, message: "Bootstrap secret belum dikonfigurasi." }, 503);
    }

    const body = await readBody(request);
    if (!body || body.secret !== env.BOOTSTRAP_SECRET) {
      return json({ success: false, message: "Secret tidak valid." }, 403);
    }

    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM users"
    ).first();

    if (Number(count.total) > 0) {
      return json({ success: false, message: "Admin pertama sudah dibuat." }, 409);
    }

    const username = String(body.username || "").trim();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username) ||
        fullName.length < 2 || password.length < 6 || (email && !validEmail(email))) {
      return json({
        success: false,
        message: "Username minimal 3 karakter dan password minimal 6 karakter."
      }, 400);
    }

    const passwordHash = await hashPassword(password);

    await env.DB.prepare(`
      INSERT INTO users (username, full_name, password_hash, role, email)
      VALUES (?, ?, ?, 'admin', ?)
    `).bind(username, fullName, passwordHash, email).run();

    return json({ success: true, message: "Admin pertama berhasil dibuat." }, 201);
  }

  // LOGIN dengan pembatasan percobaan password
  if (path === "/api/login" && method === "POST") {
    const body = await readBody(request);
    if (!body) return json({ success: false, message: "Data login tidak valid." }, 400);

    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!username || username.length > 40 || password.length > 256) {
      return json({ success: false, message: "Username atau password tidak valid." }, 400);
    }

    await ensureLoginAttemptsTable(env);
    const now = Date.now();
    const attemptKey = await getLoginAttemptKey(request, username);
    const blockedUntil = await getLoginBlock(env, attemptKey, now);
    if (blockedUntil) {
      const retryAfter = Math.max(1, Math.ceil((blockedUntil - now) / 1000));
      return json({
        success: false,
        message: "Terlalu banyak percobaan login. Silakan coba kembali dalam 15 menit."
      }, 429, { "Retry-After": String(retryAfter) });
    }

    const user = await env.DB.prepare(`
      SELECT id, username, full_name, password_hash, role, is_active
      FROM users
      WHERE username = ?
      LIMIT 1
    `).bind(username).first();

    if (!user || !user.is_active || !(await verifyPassword(password, user.password_hash))) {
      const newBlockedUntil = await recordFailedLogin(env, attemptKey, now);
      if (newBlockedUntil) {
        return json({
          success: false,
          message: "Terlalu banyak percobaan login. Akun sementara dibatasi selama 15 menit."
        }, 429, { "Retry-After": "900" });
      }
      return json({ success: false, message: "Username atau password salah." }, 401);
    }

    await env.DB.prepare(
      "DELETE FROM login_attempts WHERE attempt_key = ?"
    ).bind(attemptKey).run();

    const token = await createSession(env, user.id);
    await writeAuditLog(env, user, request, "LOGIN", "Pengguna berhasil login ke PeopleDesk.");

    return json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role
      }
    }, 200, {
      "Set-Cookie": sessionCookie(token)
    });
  }

  // LOGOUT
  if (path === "/api/logout" && method === "POST") {
    const token = getCookie(request, COOKIE_NAME);
    if (token) {
      const actor = await env.DB.prepare(`SELECT u.id, u.username, u.full_name, u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? LIMIT 1`).bind(await sha256(token)).first();
      if (actor) await writeAuditLog(env, actor, request, "LOGOUT", "Pengguna keluar dari PeopleDesk.");
      await env.DB.prepare(
        "DELETE FROM sessions WHERE token_hash = ?"
      ).bind(await sha256(token)).run();
    }

    return json({ success: true, message: "Logout berhasil." }, 200, {
      "Set-Cookie": clearCookie()
    });
  }

  // IDENTITAS PENGGUNA AKTIF
  if (path === "/api/me" && method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ success: false, message: "Silakan login." }, 401);

    return json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role
      }
    }, 200, {
      "Set-Cookie": sessionCookie(user.session_token)
    });
  }

  // PROFIL KARYAWAN PRIBADI: gunakan relasi employee_id.
  if (path === "/api/my-employee" && method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ success: false, message: "Silakan login." }, 401);
    await ensureUserEmployeeLinkSchema(env);
    await ensureEmployeeContractSchema(env);
    const account = await env.DB.prepare("SELECT employee_id FROM users WHERE id = ?").bind(user.id).first();
    const rows = await env.DB.prepare("SELECT * FROM employees").all();
    const matches = account?.employee_id
      ? rows.results.filter(row => Number(row.id) === Number(account.employee_id))
      : rows.results.filter(row => normalizeEmployeeName(row.name) === normalizeEmployeeName(user.full_name));
    if (!matches.length) return json({ success: false, message: "Akun Anda belum terhubung dengan data karyawan. Hubungi Admin/HR." }, 404);
    if (matches.length > 1) return json({ success: false, message: "Nama akun cocok dengan lebih dari satu data karyawan. Hubungi Admin/HR." }, 409);
    return json({ success: true, employee: employeeResponse(matches[0]) });
  }

  // TOKEN QR KARYAWAN: penerbitan hanya untuk Admin/HR; token yang sama dipakai oleh QR unduhan dan ID Card.
  const employeeQrTokenMatch = path.match(/^\/api\/employees\/(\d+)\/qr-token$/);
  if (employeeQrTokenMatch && method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ success: false, message: "Silakan login." }, 401);
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat membuat QR Code karyawan." }, 403);

    const employeeId = Number(employeeQrTokenMatch[1]);
    const employee = await env.DB.prepare("SELECT id FROM employees WHERE id = ? LIMIT 1").bind(employeeId).first();
    if (!employee) return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);

    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_qr_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_value TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    try {
      await env.DB.prepare("ALTER TABLE employee_qr_tokens ADD COLUMN token_value TEXT").run();
    } catch (error) {
      // Kolom token_value sudah tersedia pada tabel yang telah dimigrasikan.
    }

    const existing = await env.DB.prepare(
      "SELECT token_value FROM employee_qr_tokens WHERE employee_id = ? AND token_value IS NOT NULL ORDER BY id DESC LIMIT 1"
    ).bind(employeeId).first();

    let token = existing?.token_value || "";
    if (!token) {
      token = base64url(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare(
        "INSERT INTO employee_qr_tokens (employee_id, token_hash, token_value) VALUES (?, ?, ?)"
      ).bind(employeeId, await sha256(token), token).run();
    }

    return json({ success: true, token });
  }

  // ID CARD PRIBADI: hanya mengembalikan data karyawan yang terhubung dengan akun aktif
  if (path === "/api/my-id-card" && method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ success: false, message: "Silakan login." }, 401);
    await ensureUserEmployeeLinkSchema(env);
    const account = await env.DB.prepare("SELECT employee_id FROM users WHERE id = ?").bind(user.id).first();
    const normalizeName = value => String(value || "")
      .normalize("NFKC")
      .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("id-ID");
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS employee_photos (employee_id INTEGER PRIMARY KEY, data_url TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE)").run();
    const rows = await env.DB.prepare(`
      SELECT e.*, p.data_url AS photo_data_url
      FROM employees e
      LEFT JOIN employee_photos p ON p.employee_id = e.id
    `).all();
    const matches = account?.employee_id
      ? rows.results.filter(row => Number(row.id) === Number(account.employee_id))
      : rows.results.filter(row => normalizeName(row.name) === normalizeName(user.full_name));
    if (!matches.length) return json({ success: false, message: "Akun Anda belum terhubung dengan data karyawan. Hubungi Admin/HR." }, 404);
    if (matches.length > 1) return json({ success: false, message: "Nama akun cocok dengan lebih dari satu data karyawan. Hubungi Admin/HR." }, 409);
    const employee = employeeResponse(matches[0]);
    employee.photoDataUrl = matches[0].photo_data_url || "";

    // Buat token QR khusus untuk ID Card akun yang sedang login.
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_qr_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_value TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    // Migrasi aman untuk tabel QR yang sudah ada: tambahkan kolom token_value
    // tanpa menghapus atau mengubah hash token lama.
    try {
      await env.DB.prepare("ALTER TABLE employee_qr_tokens ADD COLUMN token_value TEXT").run();
    } catch (error) {
      // Kolom sudah tersedia pada database yang telah dimigrasikan.
    }

    // Gunakan kembali token terbaru agar QR pada ID Card tidak berubah setiap dibuka.
    const existingQr = await env.DB.prepare(
      "SELECT token_value FROM employee_qr_tokens WHERE employee_id = ? AND token_value IS NOT NULL ORDER BY id DESC LIMIT 1"
    ).bind(matches[0].id).first();

    let qrToken = existingQr?.token_value || "";
    if (!qrToken) {
      qrToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare(
        "INSERT INTO employee_qr_tokens (employee_id, token_hash, token_value) VALUES (?, ?, ?)"
      ).bind(matches[0].id, await sha256(qrToken), qrToken).run();
    }
    employee.qrToken = qrToken;

    return json({ success: true, employee });
  }

  // LOGO PERUSAHAAN SAME-ORIGIN UNTUK MENCEGAH CANVAS TERCEMAR CORS
  if (path === "/api/public-company-logo" && method === "GET") {
    const logoResponse = await fetch("https://raw.githubusercontent.com/ajengyugopangestu/database-karyawan/main/yura-elektrik-logo.svg", {
      headers: { "Accept": "image/avif,image/webp,image/png,image/*" }
    });
    if (!logoResponse.ok) return new Response("Logo tidak tersedia", { status: 502 });
    const contentType = logoResponse.headers.get("Content-Type") || "image/png";
    if (!contentType.startsWith("image/")) return new Response("Format logo tidak valid", { status: 502 });
    return new Response(logoResponse.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  // PROFIL KARYAWAN PUBLIK MELALUI TOKEN QR (TANPA LOGIN)
  if (path === "/api/public-profile" && method === "GET") {
    const token = String(url.searchParams.get("token") || "");
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
      return json({ success: false, message: "Tautan profil tidak valid." }, 400);
    }

    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_qr_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_value TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    // Pastikan tabel foto tersedia sebelum LEFT JOIN, termasuk pada database
    // yang belum pernah menyimpan foto karyawan.
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_photos (
      employee_id INTEGER PRIMARY KEY,
      data_url TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();

    const profile = await env.DB.prepare(`
      SELECT e.*, p.data_url AS photo_data_url
      FROM employee_qr_tokens q
      JOIN employees e ON e.id = q.employee_id
      LEFT JOIN employee_photos p ON p.employee_id = e.id
      WHERE q.token_hash = ?
      LIMIT 1
    `).bind(await sha256(token)).first();

    if (!profile) {
      return json({ success: false, message: "Profil tidak ditemukan atau tautan QR sudah tidak berlaku." }, 404);
    }

    return json({
      success: true,
      employee: {
        employeeId: profile.nik || String(profile.id),
        name: profile.name || "",
        position: profile.position || "",
        division: profile.department || "",
        photoDataUrl: profile.photo_data_url || ""
      }
    });
  }

  // FOTO PROFIL PUBLIK MELALUI TOKEN QR
  if (path === "/api/public-profile-photo" && method === "GET") {
    const token = String(url.searchParams.get("token") || "");
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return new Response("Not found", { status: 404 });
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_photos (employee_id INTEGER PRIMARY KEY, data_url TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE)`).run();
    const photo = await env.DB.prepare(`SELECT p.data_url FROM employee_photos p JOIN employee_qr_tokens q ON q.employee_id=p.employee_id WHERE q.token_hash=? LIMIT 1`).bind(await sha256(token)).first();
    if (!photo) return new Response("Not found", { status: 404 });
    const match = photo.data_url.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return new Response("Not found", { status: 404 });
    const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
    return new Response(bytes, { headers: { "Content-Type": match[1], "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
  }

  // SEMUA ENDPOINT SETELAH INI MEMERLUKAN LOGIN
  const user = await currentUser(request, env);
  if (!user) return json({ success: false, message: "Silakan login." }, 401);

  // Koneksi Google Drive hanya dapat dimulai oleh Admin/HR yang sudah login.
  if (path === "/api/google-drive/connect" && method === "GET") {
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat menghubungkan Google Drive." }, 403);
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return json({ success: false, message: "Konfigurasi OAuth Google belum lengkap." }, 503);
    await ensureGoogleDriveSchema(env);
    try { await googleDriveEncryptionKey(env); }
    catch (error) { return json({ success: false, message: error.message }, 503); }
    const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const now = new Date();
    await env.DB.prepare("DELETE FROM google_drive_oauth_states WHERE expires_at <= ?").bind(now.toISOString()).run();
    await env.DB.prepare("INSERT INTO google_drive_oauth_states (state_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(await sha256(state), user.id, new Date(now.getTime() + 10 * 60 * 1000).toISOString(), now.toISOString()).run();
    const redirectUri = String(env.GOOGLE_REDIRECT_URI || (url.origin + "/api/google-drive/callback"));
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.search = new URLSearchParams({
      client_id: String(env.GOOGLE_CLIENT_ID),
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/drive.file",
      access_type: "offline",
      prompt: "consent",
      login_hint: "putranataadimandiri91@gmail.com",
      state
    }).toString();
    return Response.redirect(authUrl.toString(), 302);
  }

  if (path === "/api/google-drive/status" && method === "GET") {
    if (!canManage(user)) return json({ success: false, message: "Akses hanya untuk Admin/HR." }, 403);
    await ensureGoogleDriveSchema(env);
    const integration = await env.DB.prepare("SELECT encrypted_refresh_token, folder_id, connected_at, updated_at FROM google_drive_integration WHERE id = 1").first();
    if (!integration) return json({ success: true, connected: false, connectedAt: null });
    try {
      const refreshToken = await decryptGoogleDriveToken(env, integration.encrypted_refresh_token);
      await googleDriveAccessToken(env, refreshToken);
      return json({ success: true, connected: true, connectedAt: integration.connected_at || null });
    } catch (error) {
      console.error("Google Drive connection health check failed:", error.message);
      return json({ success: true, connected: false, connectedAt: integration.connected_at || null, message: "Koneksi Google Drive perlu dihubungkan ulang." });
    }
  }


  // Pencadangan bertahap foto lama dari D1 ke Google Drive; data D1 tidak dihapus.
  if (path === "/api/google-drive/backup-existing-photos" && method === "POST") {
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat menjalankan pencadangan foto." }, 403);
    await ensureGoogleDriveSchema(env);
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_photos (
      employee_id INTEGER PRIMARY KEY,
      data_url TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    const integration = await env.DB.prepare("SELECT encrypted_refresh_token, folder_id FROM google_drive_integration WHERE id = 1").first();
    if (!integration) return json({ success: false, message: "Google Drive belum dihubungkan." }, 409);
    const afterIdValue = url.searchParams.get("afterId") || "0";
    const afterId = Number(afterIdValue);
    if (!Number.isSafeInteger(afterId) || afterId < 0) {
      return json({ success: false, message: "Parameter afterId harus berupa bilangan bulat nol atau lebih." }, 400);
    }
    const rows = await env.DB.prepare(
      "SELECT p.employee_id, p.data_url, e.nik FROM employee_photos p JOIN employees e ON e.id = p.employee_id WHERE p.employee_id > ? ORDER BY p.employee_id LIMIT 10"
    ).bind(afterId).all();
    let backedUp = 0;
    let skipped = 0;
    const failures = [];
    for (const row of (rows.results || [])) {
      try {
        const existing = await env.DB.prepare("SELECT file_id, employee_nik FROM google_drive_photo_files WHERE employee_id = ?").bind(row.employee_id).first();
        if (existing?.file_id && String(existing.employee_nik || "") === String(row.nik || "")) {
          skipped++;
          continue;
        }
        const uploaded = await uploadGoogleDrivePhoto(env, integration, row.employee_id, row.nik, row.data_url);
        await env.DB.prepare(
          "INSERT INTO google_drive_photo_files (employee_id, file_id, mime_type, employee_nik, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET file_id=excluded.file_id, mime_type=excluded.mime_type, employee_nik=excluded.employee_nik, updated_at=excluded.updated_at"
        ).bind(row.employee_id, uploaded.fileId, uploaded.mimeType, row.nik, new Date().toISOString()).run();
        if (existing?.file_id && existing.file_id !== uploaded.fileId) await deleteGoogleDriveFile(env, integration, existing.file_id);
        backedUp++;
      } catch (error) {
        console.error("Google Drive legacy photo backup failed:", row.employee_id, error.message);
        failures.push(Number(row.employee_id));
      }
    }
    const lastId = rows.results?.length ? Number(rows.results[rows.results.length - 1].employee_id) : afterId;
    const nextAfterId = failures.length ? Math.max(0, Math.min(...failures) - 1) : lastId;
    const remaining = await env.DB.prepare("SELECT COUNT(*) AS total FROM employee_photos WHERE employee_id > ?").bind(nextAfterId).first();
    return json({
      success: failures.length === 0,
      processed: rows.results?.length || 0,
      backedUp,
      skipped,
      failed: failures,
      nextAfterId,
      done: failures.length === 0 && Number(remaining?.total || 0) === 0
    });
  }

  // RESTORE FOTO PROFIL DARI GOOGLE DRIVE — ADMIN ONLY
  if (path === "/api/google-drive/restore-profile-photos" && method === "POST") {
    if (user.role !== "admin") return json({ success: false, message: "Hanya Admin yang dapat memulihkan foto profil." }, 403);
    await ensureGoogleDriveSchema(env);
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_photos (
      employee_id INTEGER PRIMARY KEY,
      data_url TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    const integration = await env.DB.prepare("SELECT encrypted_refresh_token FROM google_drive_integration WHERE id = 1").first();
    if (!integration) return json({ success: false, message: "Google Drive belum terhubung. Restore foto dibatalkan." }, 409);
    const body = await readBody(request);
    const employees = body?.employees;
    if (!Array.isArray(employees) || employees.length < 1 || employees.length > 10) {
      return json({ success: false, message: "Batch restore harus berisi 1 sampai 10 data karyawan." }, 400);
    }
    let restored = 0, skipped = 0;
    const failed = [];
    let accessToken;
    try {
      const refreshToken = await decryptGoogleDriveToken(env, integration.encrypted_refresh_token);
      accessToken = await googleDriveAccessToken(env, refreshToken);
    } catch (error) {
      return json({ success: false, message: error.message || "Akses Google Drive gagal." }, 502);
    }
    for (const item of employees) {
      const employeeId = Number(item?.id);
      const employeeNik = String(item?.nik || "").trim();
      if (!Number.isSafeInteger(employeeId) || employeeId < 1 || !employeeNik || employeeNik.length > 30) {
        failed.push({ id: item?.id ?? null, reason: "Identitas karyawan pada file backup tidak valid." });
        continue;
      }
      try {
        // Cocokkan ID internal DAN ID Employee dari file backup sebelum foto ditulis.
        const employee = await env.DB.prepare("SELECT id, nik FROM employees WHERE id = ?").bind(employeeId).first();
        if (!employee || String(employee.nik || "").trim() !== employeeNik) {
          failed.push({ id: employeeId, nik: employeeNik, reason: "Data karyawan hasil restore tidak cocok dengan ID Employee pada backup." });
          continue;
        }
        // Gunakan indeks D1 bila tersedia; jika hilang/kedaluwarsa, temukan ulang
        // file milik aplikasi lewat appProperties yang disimpan saat upload ke Drive.
        let photoFile = await env.DB.prepare("SELECT file_id, mime_type, employee_nik FROM google_drive_photo_files WHERE employee_id = ?").bind(employeeId).first();
        if (!photoFile?.file_id || String(photoFile.employee_nik || "").trim() !== employeeNik) {
          const query = "'" + integration.folder_id.replace(/\\/g, "\\\\").replace(/'/g, "\\'") +
            "' in parents and trashed = false and appProperties has { key='peopledeskEmployeeId' and value='" + String(employeeId) +
            "' } and appProperties has { key='peopledeskNik' and value='" + employeeNik.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "' }";
          const listUrl = new URL("https://www.googleapis.com/drive/v3/files");
          listUrl.search = new URLSearchParams({
            q: query,
            pageSize: "10",
            orderBy: "modifiedTime desc",
            fields: "files(id,mimeType,appProperties)"
          }).toString();
          const listResponse = await fetch(listUrl.toString(), {
            headers: { "Authorization": "Bearer " + accessToken }
          });
          const listResult = await listResponse.json().catch(() => ({}));
          if (!listResponse.ok) throw new Error("Google Drive gagal mencari metadata foto (HTTP " + listResponse.status + ").");
          const match = (listResult.files || []).find(file =>
            String(file.appProperties?.peopledeskEmployeeId || "") === String(employeeId) &&
            String(file.appProperties?.peopledeskNik || "").trim() === employeeNik
          );
          if (!match) { skipped++; continue; }
          photoFile = { file_id: match.id, mime_type: match.mimeType, employee_nik: employeeNik };
          await env.DB.prepare("INSERT INTO google_drive_photo_files (employee_id, file_id, mime_type, employee_nik, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET file_id=excluded.file_id, mime_type=excluded.mime_type, employee_nik=excluded.employee_nik, updated_at=excluded.updated_at")
            .bind(employeeId, photoFile.file_id, photoFile.mime_type || "application/octet-stream", employeeNik, new Date().toISOString()).run();
        }
        const response = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(photoFile.file_id) + "?alt=media", {
          headers: { "Authorization": "Bearer " + accessToken }
        });
        if (!response.ok) throw new Error("Google Drive tidak dapat mengunduh file foto (HTTP " + response.status + ").");
        const mimeType = String(response.headers.get("Content-Type") || photoFile.mime_type || "").split(";")[0].toLowerCase();
        if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) throw new Error("Format foto di Google Drive tidak didukung.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!bytes.length || bytes.length > 480000) throw new Error("Ukuran foto melebihi batas penyimpanan PeopleDesk.");
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
        }
        const dataUrl = "data:" + mimeType + ";base64," + btoa(binary);
        if (dataUrl.length > 650000) throw new Error("Data foto melebihi batas penyimpanan PeopleDesk.");
        await env.DB.prepare(`INSERT INTO employee_photos (employee_id, data_url, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(employee_id) DO UPDATE SET data_url=excluded.data_url, updated_at=excluded.updated_at`)
          .bind(employeeId, dataUrl, new Date().toISOString()).run();
        restored++;
      } catch (error) {
        console.error("Google Drive profile photo restore failed:", employeeId, error.message);
        failed.push({ id: employeeId, nik: employeeNik, reason: error.message || "Pemulihan foto gagal." });
      }
    }
    return json({ success: failed.length === 0, restored, skipped, failed });
  }

  // FOTO KARYAWAN DISIMPAN DI D1
  const employeePhotoMatch = path.match(/^\/api\/employees\/(\d+)\/photo$/);
  if (employeePhotoMatch && ["GET", "POST", "DELETE"].includes(method)) {
    const employeeId = Number(employeePhotoMatch[1]);
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_photos (employee_id INTEGER PRIMARY KEY, data_url TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE)`).run();
    if (method === "GET") {
      // User hanya boleh melihat foto miliknya sendiri. Admin/HR dapat melihat semua foto.
      if (!canManage(user)) {
        const ownRows = await env.DB.prepare(
          "SELECT id, name FROM employees"
        ).all();
        const normalizeName = value => String(value || "")
          .normalize("NFKC")
          .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .toLocaleLowerCase("id-ID");
        const matches = ownRows.results.filter(row =>
          normalizeName(row.name) === normalizeName(user.full_name)
        );
        if (matches.length !== 1 || Number(matches[0].id) !== employeeId) {
          return json({ success: false, message: "Anda tidak memiliki akses ke foto karyawan ini." }, 403);
        }
      }
      const photo = await env.DB.prepare("SELECT data_url FROM employee_photos WHERE employee_id=?").bind(employeeId).first();
      if (!photo) return new Response("Foto tidak ditemukan", { status: 404 });
      const match = photo.data_url.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return new Response("Data foto tidak valid", { status: 500 });
      const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
      return new Response(bytes, { headers: { "Content-Type": match[1], "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat mengubah foto karyawan." }, 403);
    if (!(await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(employeeId).first())) return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);
    if (method === "DELETE") { await env.DB.prepare("DELETE FROM employee_photos WHERE employee_id=?").bind(employeeId).run(); return json({ success: true, message: "Foto karyawan dihapus." }); }
    const body = await readBody(request); const dataUrl = String(body?.dataUrl || "");
    if (dataUrl.length > 650000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return json({ success: false, message: "Foto tidak valid atau terlalu besar. Gunakan JPG, PNG, atau WebP maksimal sekitar 450 KB." }, 400);
    await env.DB.prepare(`INSERT INTO employee_photos (employee_id, data_url) VALUES (?, ?) ON CONFLICT(employee_id) DO UPDATE SET data_url=excluded.data_url, updated_at=CURRENT_TIMESTAMP`).bind(employeeId, dataUrl).run();
    let driveBackup = "not_connected";
    try {
      const integration = await env.DB.prepare("SELECT encrypted_refresh_token, folder_id FROM google_drive_integration WHERE id = 1").first();
      if (integration) {
        const employee = await env.DB.prepare("SELECT nik FROM employees WHERE id = ?").bind(employeeId).first();
        const uploaded = await uploadGoogleDrivePhoto(env, integration, employeeId, employee?.nik || "", dataUrl);
        const previous = await env.DB.prepare("SELECT file_id FROM google_drive_photo_files WHERE employee_id = ?").bind(employeeId).first();
        await env.DB.prepare(`
          INSERT INTO google_drive_photo_files (employee_id, file_id, mime_type, employee_nik, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(employee_id) DO UPDATE SET file_id=excluded.file_id, mime_type=excluded.mime_type, employee_nik=excluded.employee_nik, updated_at=excluded.updated_at
        `).bind(employeeId, uploaded.fileId, uploaded.mimeType, employee?.nik || "", new Date().toISOString()).run();
        if (previous?.file_id && previous.file_id !== uploaded.fileId) {
          await deleteGoogleDriveFile(env, integration, previous.file_id);
        }
        driveBackup = "success";
      }
    } catch (backupError) {
      console.error("PeopleDesk Google Drive backup error:", backupError.message);
      driveBackup = "failed";
    }
    return json({
      success: true,
      driveBackup,
      message: driveBackup === "success"
        ? "Foto karyawan berhasil disimpan dan dicadangkan ke Google Drive."
        : driveBackup === "failed"
          ? "Foto tersimpan di PeopleDesk, tetapi pencadangan Google Drive gagal. Foto asli tetap aman di D1."
          : "Foto karyawan berhasil disimpan di PeopleDesk. Google Drive belum dihubungkan."
    });
  }

  // MEMBUAT TAUTAN QR PROFIL KARYAWAN (ADMIN/HR)
  const qrTokenMatch = path.match(/^\/api\/employees\/(\d+)\/qr-token$/);
  if (qrTokenMatch && method === "POST") {
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat membuat QR Code." }, 403);

    const employeeId = Number(qrTokenMatch[1]);
    const employee = await env.DB.prepare("SELECT id FROM employees WHERE id = ? LIMIT 1").bind(employeeId).first();
    if (!employee) return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);

    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS employee_qr_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_value TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();

    // Migrasi aman untuk database lama; token QR sebelumnya tetap dipertahankan.
    try {
      await env.DB.prepare("ALTER TABLE employee_qr_tokens ADD COLUMN token_value TEXT").run();
    } catch (error) {
      // Kolom sudah tersedia.
    }

    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const publicToken = base64url(tokenBytes);
    await env.DB.prepare(
      "INSERT INTO employee_qr_tokens (employee_id, token_hash, token_value) VALUES (?, ?, ?)"
    ).bind(employeeId, await sha256(publicToken), publicToken).run();

    return json({ success: true, token: publicToken, message: "QR Code profil berhasil dibuat. QR Code sebelumnya tetap aktif." }, 201);
  }

  // MENONAKTIFKAN SELURUH TAUTAN QR PROFIL KARYAWAN
  if (qrTokenMatch && method === "DELETE") {
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat menonaktifkan QR Code." }, 403);
    const employeeId = Number(qrTokenMatch[1]);
    const employee = await env.DB.prepare("SELECT id FROM employees WHERE id = ? LIMIT 1").bind(employeeId).first();
    if (!employee) return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);

    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS employee_qr_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
      )
    `).run();
    const result = await env.DB.prepare(
      "DELETE FROM employee_qr_tokens WHERE employee_id = ?"
    ).bind(employeeId).run();

    return json({
      success: true,
      revoked: Number(result.meta?.changes || 0),
      message: "Tautan QR profil karyawan berhasil dinonaktifkan."
    });
  }


  // PENGGUNA MENGGANTI PASSWORD SENDIRI
  if (path === "/api/change-password" && method === "POST") {
    const body = await readBody(request);
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");
    if (newPassword.length < 6) return json({ success: false, message: "Password baru minimal 6 karakter." }, 400);
    const account = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ? LIMIT 1").bind(user.id).first();
    if (!account || !(await verifyPassword(currentPassword, account.password_hash))) return json({ success: false, message: "Password saat ini tidak sesuai." }, 400);
    const passwordHash = await hashPassword(newPassword);
    await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(passwordHash, user.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").bind(user.id, user.session_id).run();
    return json({ success: true, message: "Password berhasil diperbarui. Sesi pada perangkat lain telah dicabut." });
  }

  // PENGAJUAN CUTI DAN KUOTA TAHUNAN
  if (path === "/api/leave-requests" && method === "GET") {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
      decision_note TEXT DEFAULT '',
      decided_by INTEGER,
      decided_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    const year = url.searchParams.get("year") || String(new Date().getFullYear());
    if (!/^\d{4}$/.test(year)) return json({ success:false, message:"Tahun tidak valid." },400);
    let employee = null;
    if (!canManage(user)) {
      const employeeRows = await env.DB.prepare("SELECT id, name, join_date AS joinDate, nik, department FROM employees").all();
      const matches = employeeRows.results.filter(row =>
        normalizeEmployeeName(row.name) === normalizeEmployeeName(user.full_name)
      );
      if (!matches.length) return json({success:false,message:"Nama pada akun pengguna belum cocok dengan Nama Karyawan di Data Karyawan. Admin perlu menyamakan kedua nama tersebut."},404);
      if (matches.length > 1) return json({success:false,message:"Nama akun cocok dengan lebih dari satu karyawan. Hubungi Admin/HR untuk pemeriksaan data."},409);
      employee = matches[0];
    }
    const rows = canManage(user)
      ? await env.DB.prepare("SELECT l.*,e.name,e.nik,e.department,e.join_date AS joinDate FROM leave_requests l JOIN employees e ON e.id=l.employee_id WHERE substr(l.start_date,1,4)=? ORDER BY l.created_at DESC").bind(year).all()
      : await env.DB.prepare("SELECT l.*,e.name,e.nik,e.department,e.join_date AS joinDate FROM leave_requests l JOIN employees e ON e.id=l.employee_id WHERE l.employee_id=? AND substr(l.start_date,1,4)=? ORDER BY l.created_at DESC").bind(employee.id,year).all();
    const all = canManage(user) ? rows.results : rows.results;
    const people = canManage(user)
      ? await env.DB.prepare("SELECT id,name,nik,department,join_date AS joinDate FROM employees ORDER BY name").all()
      : {results:[employee]};
    // Untuk tahun berjalan, hak cuti dinilai berdasarkan tanggal hari ini
    // (bukan 31 Desember). Ini mencegah karyawan yang belum genap >1 tahun
    // menerima kuota lebih awal hanya karena akan memenuhi masa kerja di akhir tahun.
    const todayJakarta = jakartaDateTime().date;
    const currentYear = todayJakarta.slice(0, 4);
    const eligibilityDate = year < currentYear
      ? new Date(year + "-12-31T00:00:00Z")
      : new Date(todayJakarta + "T00:00:00Z");
    const balances = people.results.map(person => {
      const eligible = hasCompletedOneYear(person.joinDate, eligibilityDate);
      const personRows = all.filter(x=>Number(x.employee_id)===Number(person.id));
      const approved = personRows.filter(x=>x.status==="approved").reduce((n,x)=>n+Number(x.days),0);
      const pending = personRows.filter(x=>x.status==="pending").reduce((n,x)=>n+Number(x.days),0);
      return {employeeId:String(person.id),name:person.name,nik:person.nik,department:person.department,joinDate:person.joinDate,eligible,quota:eligible?12:0,approved,pending,remaining:Math.max(0,(eligible?12:0)-approved-pending)};
    });
    return json({success:true,year,requests:rows.results.map(x=>({...x,employeeId:String(x.employee_id),startDate:x.start_date,endDate:x.end_date,decisionNote:x.decision_note||"",joinDate:x.joinDate})),balances});
  }

  if (path === "/api/leave-requests" && method === "POST") {
    // Admin/HR hanya boleh memproses pengajuan, bukan membuat pengajuan cuti.
    if (canManage(user)) {
      return json({
        success: false,
        message: "Admin/HR hanya dapat menyetujui atau menolak pengajuan cuti karyawan."
      }, 403);
    }
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, start_date TEXT NOT NULL,
      end_date TEXT NOT NULL, days INTEGER NOT NULL, reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
      decision_note TEXT DEFAULT '', decided_by INTEGER, decided_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
    )`).run();
    const body=await readBody(request);
    const start=String(body?.startDate||""), end=String(body?.endDate||""), reason=String(body?.reason||"").trim().slice(0,1000);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start||start.slice(0,4)!==end.slice(0,4)||!reason) return json({success:false,message:"Tanggal cuti atau alasan belum valid."},400);
    let employee;
    if(canManage(user) && body?.employeeId) employee=await env.DB.prepare("SELECT id,name,join_date FROM employees WHERE id=?").bind(Number(body.employeeId)).first();
    else {
      const employeeRows=await env.DB.prepare("SELECT id,name,join_date FROM employees").all();
      const matches=employeeRows.results.filter(row =>
        normalizeEmployeeName(row.name) === normalizeEmployeeName(user.full_name)
      );
      if(matches.length>1)return json({success:false,message:"Nama akun cocok dengan lebih dari satu karyawan. Hubungi Admin/HR untuk pemeriksaan data."},409);
      employee=matches[0];
    }
    if(!employee)return json({success:false,message:"Data karyawan tidak ditemukan atau akun belum terhubung."},404);
    const joined=parseEmploymentDate(employee.join_date);
    if(!joined)return json({success:false,message:"Tanggal masuk karyawan belum diisi atau formatnya tidak valid. Periksa kolom Tanggal Masuk pada data karyawan."},400);
    if(!hasCompletedOneYear(employee.join_date,new Date(start+"T00:00:00Z")))return json({success:false,message:"Hak cuti tahunan 12 hari berlaku setelah masa kerja lebih dari 1 tahun pada tanggal mulai cuti."},403);
    const countDays=(a,b)=>{let n=0;for(let d=new Date(a+"T00:00:00Z"),last=new Date(b+"T00:00:00Z");d<=last;d.setUTCDate(d.getUTCDate()+1)){const day=d.getUTCDay();if(day!==0&&day!==6)n++;}return n;};
    const days=countDays(start,end);
    if(days<1)return json({success:false,message:"Rentang cuti tidak memiliki hari kerja (Senin–Jumat)."},400);
    const year=start.slice(0,4);
    const overlap=await env.DB.prepare("SELECT id FROM leave_requests WHERE employee_id=? AND status IN ('pending','approved') AND NOT(end_date<? OR start_date>?) LIMIT 1").bind(employee.id,start,end).first();
    if(overlap)return json({success:false,message:"Tanggal cuti bertabrakan dengan pengajuan lain yang masih menunggu atau sudah disetujui."},409);
    const used=await env.DB.prepare("SELECT COALESCE(SUM(days),0) AS total FROM leave_requests WHERE employee_id=? AND substr(start_date,1,4)=? AND status IN ('pending','approved')").bind(employee.id,year).first();
    if(Number(used.total)+days>12)return json({success:false,message:"Kuota cuti tidak mencukupi. Sisa kuota tahun "+year+" adalah "+Math.max(0,12-Number(used.total))+" hari."},400);
    await env.DB.prepare("INSERT INTO leave_requests(employee_id,start_date,end_date,days,reason,status) VALUES(?,?,?,?,?,'pending')").bind(employee.id,start,end,days,reason).run();
    return json({success:true,message:"Pengajuan cuti berhasil dikirim dan menunggu persetujuan Admin/HR.",days});
  }

  const leaveId=path.startsWith("/api/leave-requests/") ? path.slice("/api/leave-requests/".length) : "";
  if(leaveId && /^\d+$/.test(leaveId) && method==="PUT"){
    if(!canManage(user))return json({success:false,message:"Hanya Admin/HR yang dapat memproses pengajuan cuti."},403);
    const body=await readBody(request),status=String(body?.status||""),note=String(body?.decisionNote||"").trim().slice(0,500);
    if(!["approved","rejected"].includes(status))return json({success:false,message:"Status keputusan tidak valid."},400);
    const item=await env.DB.prepare("SELECT * FROM leave_requests WHERE id=?").bind(Number(leaveId)).first();
    if(!item)return json({success:false,message:"Pengajuan cuti tidak ditemukan."},404);
    if(item.status!=="pending")return json({success:false,message:"Pengajuan ini sudah diproses sebelumnya."},409);
    if(status==="approved"){
      // Validasi ulang saat persetujuan agar pengajuan lama/tidak valid
      // tidak dapat disetujui sebelum karyawan memenuhi masa kerja >1 tahun.
      const employee=await env.DB.prepare("SELECT join_date FROM employees WHERE id=?").bind(item.employee_id).first();
      if(!employee || !hasCompletedOneYear(employee.join_date,new Date(item.start_date+"T00:00:00Z")))
        return json({success:false,message:"Pengajuan tidak dapat disetujui karena karyawan belum memenuhi masa kerja lebih dari 1 tahun pada tanggal mulai cuti."},403);
      const used=await env.DB.prepare("SELECT COALESCE(SUM(days),0) AS total FROM leave_requests WHERE employee_id=? AND substr(start_date,1,4)=? AND status IN ('approved','pending') AND id!=?").bind(item.employee_id,item.start_date.slice(0,4),item.id).first();
      if(Number(used.total)+Number(item.days)>12)return json({success:false,message:"Kuota cuti tahunan karyawan tidak mencukupi untuk persetujuan ini."},400);
    }
    await env.DB.prepare("UPDATE leave_requests SET status=?,decision_note=?,decided_by=?,decided_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(status,note,user.id,item.id).run();
    return json({success:true,message:status==="approved"?"Pengajuan cuti disetujui.":"Pengajuan cuti ditolak."});
  }

  // ABSENSI HARIAN DAN REKAP BULANAN
  if (path === "/api/attendance/punch" && method === "POST") {
    if (user.role === "admin") return json({ success:false, message:"Check-in/check-out mandiri tidak tersedia untuk akun Admin." },403);
    await ensureAttendanceTable(env);
    const body = await readBody(request);
    const action = String(body?.action || "");
    // Normalisasi spasi tersembunyi sebelum validasi data foto dari browser.
    const photo = typeof body?.photo === "string" ? body.photo.trim() : "";
    if (!["check-in", "check-out"].includes(action)) return json({ success:false, message:"Jenis absensi tidak valid." },400);
    const photoPrefix = "data:image/jpeg;base64,";
    if (!photo.startsWith(photoPrefix)) {
      return json({ success:false, message:"Format foto tidak dikenali. Silakan ambil ulang foto menggunakan kamera pada halaman absensi." },400);
    }
    const photoBase64 = photo.slice(photoPrefix.length);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(photoBase64)) {
      return json({ success:false, message:"Data foto tidak valid. Silakan ambil ulang foto." },400);
    }
    if (photo.length > 1000000) {
      return json({ success:false, message:"Ukuran foto yang diterima server melebihi 750 KB. Silakan ambil ulang foto." },400);
    }
    // Cocokkan nama dengan normalisasi Unicode dan whitespace agar spasi ganda,
    // non-breaking space, dan perbedaan kapitalisasi tidak memutus relasi akun.
    const normalizeEmployeeName = value => String(value || "")
      .normalize("NFKC")
      .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("id-ID");
    const employeeRows = await env.DB.prepare("SELECT id, nik, name FROM employees").all();
    const normalizedAccountName = normalizeEmployeeName(user.full_name);
    const matches = employeeRows.results.filter(row =>
      normalizeEmployeeName(row.name) === normalizedAccountName
    );
    if (!matches.length) return json({ success:false, message:"Nama akun belum cocok dengan data karyawan. Periksa kembali Nama Lengkap pada akun dan data karyawan." },404);
    if (matches.length > 1) return json({ success:false, message:"Nama akun cocok dengan lebih dari satu karyawan. Hubungi Admin/HR untuk menghubungkan akun dengan tepat." },409);
    const employee = matches[0];
    const now = jakartaDateTime();
    const existing = await env.DB.prepare("SELECT id, check_in, check_out FROM attendance WHERE employee_id=? AND attendance_date=?").bind(employee.id,now.date).first();
    if (action === "check-in") {
      if (existing?.check_in) return json({ success:false, message:"Check-in hari ini sudah tercatat." },409);
      await env.DB.prepare(`INSERT INTO attendance (employee_id, attendance_date, status, check_in, check_in_photo, created_by)
        VALUES (?, ?, 'Hadir', ?, ?, ?)
        ON CONFLICT(employee_id,attendance_date) DO UPDATE SET status='Hadir',check_in=excluded.check_in,check_in_photo=excluded.check_in_photo,created_by=excluded.created_by,updated_at=CURRENT_TIMESTAMP`)
        .bind(employee.id,now.date,now.time,photo,user.id).run();
      return json({ success:true, message:"Check-in berhasil dicatat.", date:now.date, time:now.time, action, employee:{nik:employee.nik,name:employee.name} });
    }
    if (!existing?.check_in) return json({ success:false, message:"Anda harus melakukan check-in terlebih dahulu." },409);
    if (existing.check_out) return json({ success:false, message:"Check-out hari ini sudah tercatat." },409);
    await env.DB.prepare("UPDATE attendance SET check_out=?,check_out_photo=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(now.time,photo,existing.id).run();
    return json({ success:true, message:"Check-out berhasil dicatat.", date:now.date, time:now.time, action, employee:{nik:employee.nik,name:employee.name} });
  }

  const attendancePhotoMatch = path.match(new RegExp("^/api/attendance/([0-9]+)/photo/(check-in|check-out)$"));
  if (attendancePhotoMatch && method === "GET") {
    await ensureAttendanceTable(env);
    const record = await env.DB.prepare("SELECT employee_id, check_in_photo, check_out_photo FROM attendance WHERE id=?")
      .bind(Number(attendancePhotoMatch[1])).first();
    if (!record) return json({success:false,message:"Catatan absensi tidak ditemukan."},404);
    if (!canManage(user)) {
      const own = await env.DB.prepare("SELECT id FROM employees WHERE LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 2").bind(user.full_name || "").all();
      if (own.results.length !== 1 || Number(own.results[0].id) !== Number(record.employee_id)) {
        return json({success:false,message:"Anda tidak memiliki akses ke foto absensi ini."},403);
      }
    }
    const dataUrl = attendancePhotoMatch[2] === "check-in" ? record.check_in_photo : record.check_out_photo;
    if (!dataUrl || !dataUrl.startsWith("data:image/jpeg;base64,")) return json({success:false,message:"Foto bukti tidak tersedia."},404);
    const binary = atob(dataUrl.slice(dataUrl.indexOf(",")+1));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return new Response(bytes, {headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }

  if (path === "/api/attendance" && method === "GET") {
    await ensureAttendanceTable(env);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value+'T00:00:00Z'));
    const rangeMode = Boolean(from || to);
    if (rangeMode && (!validDate(from) || !validDate(to) || from > to || (Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z')) > 31*86400000)) return json({ success:false, message:"Rentang tanggal absensi tidak valid (maksimal 32 hari)." },400);
    if (!rangeMode && !/^\d{4}-\d{2}$/.test(month)) return json({ success: false, message: "Format bulan tidak valid." }, 400);
    let employeeId = null;
    if (!canManage(user)) {
      const normalizeEmployeeName = value => String(value || "")
        .normalize("NFKC")
        .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLocaleLowerCase("id-ID");
      const employeeRows = await env.DB.prepare("SELECT id, name FROM employees").all();
      const normalizedAccountName = normalizeEmployeeName(user.full_name);
      const matches = employeeRows.results.filter(row =>
        normalizeEmployeeName(row.name) === normalizedAccountName
      );
      if (!matches.length) return json({ success: false, message: "Nama akun belum cocok dengan data karyawan. Periksa kembali Nama Lengkap pada akun dan data karyawan." }, 404);
      if (matches.length > 1) return json({ success: false, message: "Nama akun cocok dengan lebih dari satu karyawan. Hubungi Admin/HR untuk pemeriksaan data." }, 409);
      employeeId = matches[0].id;
    }
    const query = canManage(user) ? `SELECT a.id, a.employee_id AS employeeId, a.attendance_date AS attendanceDate, a.status, a.check_in AS checkIn, a.check_out AS checkOut, a.notes, (a.check_in_photo IS NOT NULL) AS hasCheckInPhoto, (a.check_out_photo IS NOT NULL) AS hasCheckOutPhoto, e.nik, e.name, e.department FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE a.attendance_date BETWEEN ? AND ? ORDER BY a.attendance_date DESC,e.name ASC` : `SELECT a.id, a.employee_id AS employeeId, a.attendance_date AS attendanceDate, a.status, a.check_in AS checkIn, a.check_out AS checkOut, a.notes, (a.check_in_photo IS NOT NULL) AS hasCheckInPhoto, (a.check_out_photo IS NOT NULL) AS hasCheckOutPhoto, e.nik, e.name, e.department FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE a.attendance_date BETWEEN ? AND ? AND a.employee_id=? ORDER BY a.attendance_date DESC`;
    const result = canManage(user)
      ? await env.DB.prepare(query).bind(...(rangeMode ? [from,to] : [month+'-01',month+'-31'])).all()
      : await env.DB.prepare(query).bind(...(rangeMode ? [from,to,employeeId] : [month+'-01',month+'-31',employeeId])).all();
    return json({ success: true, month: rangeMode ? null : month, from: rangeMode ? from : null, to: rangeMode ? to : null, attendance: result.results });
  }

  if (path === "/api/attendance" && method === "POST") {
    await ensureAttendanceTable(env);
    if (!canManage(user)) return json({ success: false, message: "Hanya Admin/HR yang dapat mencatat atau mengubah absensi." }, 403);
    const body = await readBody(request);
    const employeeId = Number(body?.employeeId), date = String(body?.date || ""), status = String(body?.status || "");
    const checkIn = String(body?.checkIn || ""), checkOut = String(body?.checkOut || ""), notes = String(body?.notes || "").trim().slice(0,500);
    if (!Number.isInteger(employeeId) || employeeId < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ success: false, message: "Karyawan atau tanggal tidak valid." }, 400);
    if (!["Hadir","Izin","Sakit","Cuti","Alpha"].includes(status)) return json({ success: false, message: "Status absensi tidak valid." }, 400);
    if ((checkIn && !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkIn)) || (checkOut && !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkOut))) return json({ success: false, message: "Format jam harus HH:MM." }, 400);
    const employee = await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(employeeId).first();
    if (!employee) return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);
    await env.DB.prepare("INSERT INTO attendance (employee_id, attendance_date, status, check_in, check_out, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(employee_id,attendance_date) DO UPDATE SET status=excluded.status,check_in=excluded.check_in,check_out=excluded.check_out,notes=excluded.notes,created_by=excluded.created_by,updated_at=CURRENT_TIMESTAMP").bind(employeeId,date,status,checkIn,checkOut,notes,user.id).run();
    return json({ success: true, message: "Absensi berhasil disimpan." });
  }

  // DAFTAR KARYAWAN
  if (path === "/api/employees" && method === "GET") {
    await ensureEmployeeContractSchema(env);
    const result = await env.DB.prepare(
      "SELECT * FROM employees ORDER BY id DESC"
    ).all();

    return json({
      success: true,
      employees: result.results.map(employeeResponse)
    });
  }

  // TAMBAH KARYAWAN
  if (path === "/api/employees" && method === "POST") {
    await ensureEmployeeContractSchema(env);
    if (!canManage(user)) return json({ success: false, message: "Akses ditolak." }, 403);

    const body = await readBody(request);
    if (!body || !body.nik || !body.name) {
      return json({ success: false, message: "ID Employee dan nama wajib diisi." }, 400);
    }

    const values = EMPLOYEE_FIELDS.map(field => body[field] ?? "");
    const columns = EMPLOYEE_FIELDS.map(field => COLUMN_MAP[field]).join(", ");
    const placeholders = EMPLOYEE_FIELDS.map(() => "?").join(", ");

    try {
      const result = await env.DB.prepare(
        `INSERT INTO employees (${columns}) VALUES (${placeholders})`
      ).bind(...values).run();

      return json({
        success: true,
        message: "Data karyawan berhasil ditambahkan.",
        id: String(result.meta.last_row_id)
      }, 201);
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) {
        return json({ success: false, message: "ID Employee sudah digunakan." }, 409);
      }
      throw error;
    }
  }

  // EDIT KARYAWAN
  const employeeMatch = path.match(/^\/api\/employees\/(\d+)$/);

  if (employeeMatch && method === "PUT") {
    await ensureEmployeeContractSchema(env);
    if (!canManage(user)) return json({ success: false, message: "Akses ditolak." }, 403);

    const body = await readBody(request);
    if (!body || !body.nik || !body.name) {
      return json({ success: false, message: "ID Employee dan nama wajib diisi." }, 400);
    }

    const assignments = EMPLOYEE_FIELDS.map(
      field => `${COLUMN_MAP[field]} = ?`
    ).join(", ");

    const values = EMPLOYEE_FIELDS.map(field => body[field] ?? "");

    try {
      const result = await env.DB.prepare(`
        UPDATE employees
        SET ${assignments}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(...values, Number(employeeMatch[1])).run();

      if (!result.meta.changes) {
        return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);
      }

      return json({ success: true, message: "Data karyawan berhasil diperbarui." });
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) {
        return json({ success: false, message: "ID Employee sudah digunakan." }, 409);
      }
      throw error;
    }
  }

  // HAPUS KARYAWAN
  if (employeeMatch && method === "DELETE") {
    if (!canManage(user)) return json({ success: false, message: "Akses ditolak." }, 403);

    const result = await env.DB.prepare(
      "DELETE FROM employees WHERE id = ?"
    ).bind(Number(employeeMatch[1])).run();

    if (!result.meta.changes) {
      return json({ success: false, message: "Data karyawan tidak ditemukan." }, 404);
    }

    return json({ success: true, message: "Data karyawan berhasil dihapus." });
  }

  // MANAJEMEN PENGGUNA: KHUSUS ADMIN
  if (path === "/api/users" && method === "GET") {
    if (user.role !== "admin") {
      return json({ success: false, message: "Hanya Admin yang dapat melihat daftar pengguna." }, 403);
    }

    const result = await env.DB.prepare(`
      SELECT id, username, full_name, email, role, is_active
      FROM users
      ORDER BY full_name COLLATE NOCASE ASC
    `).all();

    return json({
      success: true,
      users: result.results.map(item => ({
        id: String(item.id),
        username: item.username,
        fullName: item.full_name,
        email: item.email || "",
        role: item.role,
        isActive: Boolean(item.is_active)
      }))
    });
  }

  // ADMIN MEMBUAT AKUN ADMIN, HR, ATAU USER
  if (path === "/api/users" && method === "POST") {
    if (user.role !== "admin") {
      return json({ success: false, message: "Hanya Admin yang dapat membuat akun." }, 403);
    }

    const body = await readBody(request);
    const username = String(body?.username || "").trim();
    const fullName = String(body?.fullName || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const role = String(body?.role || "");

    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username) ||
        fullName.length < 1 || password.length < 6 || !validEmail(email) ||
        !["admin", "hr", "user"].includes(role)) {
      return json({ success: false, message: "Username harus 3–40 karakter, nama minimal 2 karakter, password minimal 6 karakter, dan role harus valid." }, 400);
    }

    const emailUsed = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ? LIMIT 1").bind(email).first();
    if (emailUsed) return json({ success: false, message: "Email sudah digunakan oleh akun lain." }, 409);

    try {
      await env.DB.prepare(`
        INSERT INTO users (username, full_name, password_hash, role, email)
        VALUES (?, ?, ?, ?, ?)
      `).bind(username, fullName, await hashPassword(password), role, email).run();

      return json({ success: true, message: "Akun berhasil dibuat." }, 201);
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) {
        return json({ success: false, message: "Username sudah digunakan." }, 409);
      }
      throw error;
    }
  }

  // ADMIN MEMPERBARUI DATA, ROLE, STATUS, ATAU PASSWORD PENGGUNA
  const userMatch = path.match(/^\/api\/users\/(\d+)$/);
  if (userMatch && method === "PUT") {
    if (user.role !== "admin") {
      return json({ success: false, message: "Hanya Admin yang dapat mengubah akun." }, 403);
    }

    const targetId = Number(userMatch[1]);
    const body = await readBody(request);
    const fullName = String(body?.fullName || "").trim();
    const username = String(body?.username || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const role = String(body?.role || "");
    const isActive = body?.isActive === true;
    const password = String(body?.password || "");

    if (fullName.length < 1 || !/^[a-zA-Z0-9._-]{3,40}$/.test(username) || !validEmail(email) || !["admin", "hr", "user"].includes(role) ||
        (password && password.length < 6) ||
        typeof body?.isActive !== "boolean") {
      return json({ success: false, message: "Data akun tidak valid. Username harus 3–40 karakter dan password baru minimal 6 karakter." }, 400);
    }

    const target = await env.DB.prepare(
      "SELECT id, username, role, is_active FROM users WHERE id = ? LIMIT 1"
    ).bind(targetId).first();

    if (!target) return json({ success: false, message: "Akun pengguna tidak ditemukan." }, 404);

    if (targetId === Number(user.id) && (!isActive || role !== "admin")) {
      return json({ success: false, message: "Anda tidak dapat menonaktifkan akun sendiri atau mengubah role Admin milik sendiri." }, 400);
    }

    const emailUsed = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ? AND id <> ? LIMIT 1").bind(email, targetId).first();
    if (emailUsed) return json({ success: false, message: "Email sudah digunakan oleh akun lain." }, 409);

    const removesAdmin = target.role === "admin" && (role !== "admin" || !isActive);
    if (removesAdmin && target.is_active) {
      const count = await env.DB.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1"
      ).first();
      if (Number(count.total) <= 1) {
        return json({ success: false, message: "Tidak dapat menonaktifkan atau menurunkan role Admin terakhir." }, 400);
      }
    }

    try {
      if (password) {
        await env.DB.prepare(`
          UPDATE users SET username = ?, full_name = ?, email = ?, role = ?, is_active = ?, password_hash = ?
          WHERE id = ?
        `).bind(username, fullName, email, role, isActive ? 1 : 0, await hashPassword(password), targetId).run();
      } else {
        await env.DB.prepare(`
          UPDATE users SET username = ?, full_name = ?, email = ?, role = ?, is_active = ?
          WHERE id = ?
        `).bind(username, fullName, email, role, isActive ? 1 : 0, targetId).run();
      }
    } catch (error) {
      if (String(error.message).includes("UNIQUE")) {
        return json({ success: false, message: "Username sudah digunakan oleh akun lain." }, 409);
      }
      throw error;
    }

    // Cabut seluruh sesi akun yang diubah agar perubahan role/status/password
    // langsung berlaku pada perangkat yang sedang login.
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();

    return json({ success: true, message: "Akun pengguna berhasil diperbarui. Pengguna perlu login kembali." });
  }

  // ADMIN MENGHAPUS AKUN PENGGUNA
  if (userMatch && method === "DELETE") {
    if (user.role !== "admin") {
      return json({ success: false, message: "Hanya Admin yang dapat menghapus akun pengguna." }, 403);
    }

    const targetId = Number(userMatch[1]);
    if (targetId === Number(user.id)) {
      return json({ success: false, message: "Anda tidak dapat menghapus akun yang sedang digunakan." }, 400);
    }

    const target = await env.DB.prepare(
      "SELECT id, username, role FROM users WHERE id = ? LIMIT 1"
    ).bind(targetId).first();
    if (!target) return json({ success: false, message: "Akun pengguna tidak ditemukan." }, 404);

    if (target.role === "admin") {
      const count = await env.DB.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'admin'"
      ).first();
      if (Number(count.total) <= 1) {
        return json({ success: false, message: "Akun Admin terakhir tidak dapat dihapus." }, 400);
      }
    }

    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(targetId).run();
    return json({ success: true, message: `Akun "${target.username}" berhasil dihapus. Data karyawan dan riwayat absensi tetap tersimpan.` });
  }


  // STRUKTUR ORGANISASI
  if (path === "/api/organization" && method === "GET") {
    await ensureOrganizationTable(env);
    const rows = await env.DB.prepare(`
      SELECT e.id,e.nik,e.name,e.department,e.position,e.office,e.status,
        r.manager_id AS managerId
      FROM employees e
      LEFT JOIN employee_reporting r ON r.employee_id=e.id
      ORDER BY e.name COLLATE NOCASE
    `).all();
    return json({success:true,employees:rows.results.map(row=>({...row,id:String(row.id),managerId:row.managerId===null?null:String(row.managerId)}))});
  }

  const organizationMatch=path.match(/^\/api\/organization\/(\d+)$/);
  if (organizationMatch && method === "PUT") {
    if (!canManage(user)) return json({success:false,message:"Hanya Admin/HR yang dapat mengubah struktur organisasi."},403);
    await ensureOrganizationTable(env);
    const employeeId=Number(organizationMatch[1]), body=await readBody(request);
    const managerId=body?.managerId===null||body?.managerId===""?null:Number(body?.managerId);
    if(!Number.isInteger(employeeId)||employeeId<1||!(managerId===null||(Number.isInteger(managerId)&&managerId>0)))
      return json({success:false,message:"Data karyawan atau atasan tidak valid."},400);
    const employee=await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(employeeId).first();
    if(!employee)return json({success:false,message:"Data karyawan tidak ditemukan."},404);
    if(managerId!==null){
      if(managerId===employeeId)return json({success:false,message:"Karyawan tidak dapat menjadi atasannya sendiri."},400);
      const manager=await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(managerId).first();
      if(!manager)return json({success:false,message:"Data atasan tidak ditemukan."},404);
      let cursor=managerId, visited=new Set([employeeId]);
      while(cursor!==null){
        if(visited.has(cursor))return json({success:false,message:"Penempatan atasan membentuk siklus dalam struktur organisasi."},400);
        visited.add(cursor);
        const next=await env.DB.prepare("SELECT manager_id AS managerId FROM employee_reporting WHERE employee_id=?").bind(cursor).first();
        cursor=next?.managerId===null||next?.managerId===undefined?null:Number(next.managerId);
      }
    }
    await env.DB.prepare(`INSERT INTO employee_reporting (employee_id,manager_id,updated_by)
      VALUES (?,?,?)
      ON CONFLICT(employee_id) DO UPDATE SET manager_id=excluded.manager_id,
      updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP`).bind(employeeId,managerId,user.id).run();
    return json({success:true,message:"Struktur organisasi berhasil diperbarui."});
  }

  // KPI PER KARYAWAN: KHUSUS ADMIN
  if (path === "/api/kpi" && method === "GET") {
    if (user.role !== "admin") return json({ success:false, message:"Hanya Admin yang dapat mengakses KPI." },403);
    await ensureKpiTables(env);
    const period = String(url.searchParams.get("period") || jakartaDateTime().date.slice(0,7));
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return json({success:false,message:"Periode KPI harus berformat YYYY-MM."},400);
    const [employeeRows, indicatorRows, evaluationRows] = await Promise.all([
      env.DB.prepare("SELECT id, nik, name, department, position FROM employees ORDER BY name COLLATE NOCASE").all(),
      env.DB.prepare("SELECT id, name, description, unit, target, weight, direction, is_active AS isActive FROM kpi_indicators ORDER BY is_active DESC, name COLLATE NOCASE").all(),
      env.DB.prepare(`SELECT v.id, v.employee_id AS employeeId, v.indicator_id AS indicatorId, v.period,
        v.actual, v.note, v.target_snapshot AS target, v.weight_snapshot AS weight,
        v.direction_snapshot AS direction, e.name AS employeeName, e.nik,
        i.name AS indicatorName, i.unit
        FROM kpi_evaluations v
        JOIN employees e ON e.id=v.employee_id
        JOIN kpi_indicators i ON i.id=v.indicator_id
        WHERE v.period=? ORDER BY e.name COLLATE NOCASE, i.name COLLATE NOCASE`).bind(period).all()
    ]);
    return json({success:true,period,employees:employeeRows.results.map(e=>({...e,id:String(e.id)})),
      indicators:indicatorRows.results.map(i=>({...i,id:String(i.id),isActive:Boolean(i.isActive)})),
      evaluations:evaluationRows.results.map(v=>({...v,id:String(v.id),employeeId:String(v.employeeId),indicatorId:String(v.indicatorId)}))});
  }

  if (path === "/api/kpi/indicators" && method === "POST") {
    if (user.role !== "admin") return json({success:false,message:"Hanya Admin yang dapat mengelola indikator KPI."},403);
    await ensureKpiTables(env);
    const body=await readBody(request);
    const name=String(body?.name||"").trim().slice(0,100);
    const description=String(body?.description||"").trim().slice(0,500);
    const unit=String(body?.unit||"").trim().slice(0,30);
    const target=Number(body?.target), weight=Number(body?.weight);
    const direction=String(body?.direction||"higher");
    if(name.length<2||!Number.isFinite(target)||target<=0||!Number.isFinite(weight)||weight<=0||weight>100||!["higher","lower"].includes(direction))
      return json({success:false,message:"Nama, target lebih dari 0, bobot 0–100, dan arah penilaian harus valid."},400);
    await env.DB.prepare("INSERT INTO kpi_indicators (name,description,unit,target,weight,direction,created_by) VALUES (?,?,?,?,?,?,?)")
      .bind(name,description,unit,target,weight,direction,user.id).run();
    return json({success:true,message:"Indikator KPI berhasil ditambahkan."},201);
  }

  const kpiIndicatorMatch=path.match(/^\/api\/kpi\/indicators\/(\d+)$/);
  if (kpiIndicatorMatch && method === "PUT") {
    if (user.role !== "admin") return json({success:false,message:"Hanya Admin yang dapat mengelola indikator KPI."},403);
    await ensureKpiTables(env);
    const id=Number(kpiIndicatorMatch[1]), body=await readBody(request);
    const name=String(body?.name||"").trim().slice(0,100);
    const description=String(body?.description||"").trim().slice(0,500);
    const unit=String(body?.unit||"").trim().slice(0,30);
    const target=Number(body?.target), weight=Number(body?.weight);
    const direction=String(body?.direction||"higher"), isActive=body?.isActive===true;
    if(name.length<2||!Number.isFinite(target)||target<=0||!Number.isFinite(weight)||weight<=0||weight>100||!["higher","lower"].includes(direction)||typeof body?.isActive!=="boolean")
      return json({success:false,message:"Data indikator KPI tidak valid."},400);
    const result=await env.DB.prepare("UPDATE kpi_indicators SET name=?,description=?,unit=?,target=?,weight=?,direction=?,is_active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(name,description,unit,target,weight,direction,isActive?1:0,id).run();
    if(!result.meta.changes)return json({success:false,message:"Indikator KPI tidak ditemukan."},404);
    return json({success:true,message:"Indikator KPI berhasil diperbarui."});
  }

  if (path === "/api/kpi/evaluations" && method === "POST") {
    if (user.role !== "admin") return json({success:false,message:"Hanya Admin yang dapat menginput penilaian KPI."},403);
    await ensureKpiTables(env);
    const body=await readBody(request);
    const employeeId=Number(body?.employeeId), period=String(body?.period||"");
    const items=Array.isArray(body?.items)?body.items:[];
    if(!Number.isInteger(employeeId)||employeeId<1||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!items.length||items.length>100)
      return json({success:false,message:"Karyawan, periode, atau daftar penilaian tidak valid."},400);
    const employee=await env.DB.prepare("SELECT id FROM employees WHERE id=?").bind(employeeId).first();
    if(!employee)return json({success:false,message:"Data karyawan tidak ditemukan."},404);
    const active=await env.DB.prepare("SELECT id,target,weight,direction FROM kpi_indicators WHERE is_active=1").all();
    if(!active.results.length)return json({success:false,message:"Buat minimal satu indikator KPI aktif sebelum melakukan penilaian."},400);
    const activeById=new Map(active.results.map(i=>[Number(i.id),i]));
    const seen=new Set(), statements=[];
    for(const item of items){
      const indicatorId=Number(item?.indicatorId), actual=Number(item?.actual);
      const indicator=activeById.get(indicatorId);
      if(!indicator||seen.has(indicatorId)||!Number.isFinite(actual)||actual<0)
        return json({success:false,message:"Nilai realisasi tidak valid atau indikator tidak aktif."},400);
      seen.add(indicatorId);
      const note=String(item?.note||"").trim().slice(0,500);
      statements.push(env.DB.prepare(`INSERT INTO kpi_evaluations
        (employee_id,indicator_id,period,actual,note,target_snapshot,weight_snapshot,direction_snapshot,created_by)
        VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(employee_id,indicator_id,period) DO UPDATE SET
        actual=excluded.actual,note=excluded.note,target_snapshot=excluded.target_snapshot,
        weight_snapshot=excluded.weight_snapshot,direction_snapshot=excluded.direction_snapshot,
        created_by=excluded.created_by,updated_at=CURRENT_TIMESTAMP`)
        .bind(employeeId,indicatorId,period,actual,note,indicator.target,indicator.weight,indicator.direction,user.id));
    }
    if(seen.size!==active.results.length)return json({success:false,message:"Lengkapi realisasi untuk seluruh indikator KPI aktif sebelum menyimpan."},400);
    await env.DB.batch(statements);
    return json({success:true,message:"Penilaian KPI berhasil disimpan."});
  }

  // BACKUP & RESTORE DATABASE - ADMIN ONLY
  if (path === "/api/admin/backup" && method === "GET") {
    if (user.role !== "admin") return json({ success: false, message: "Hanya Admin yang dapat membuat backup." }, 403);
    // Foto profil dan bukti foto absensi tidak disertakan dalam file backup.
    const tableNames = ["users","employees","kpi_indicators","attendance","audit_logs","employee_qr_tokens","employee_reporting","kpi_evaluations","leave_requests"];
    const tables = {};
    for (const table of tableNames) {
      const result = await env.DB.prepare("SELECT * FROM " + table).all();
      tables[table] = table === "attendance"
        ? (result.results || []).map(row => ({ ...row, check_in_photo: null, check_out_photo: null }))
        : (result.results || []);
    }
    return json({ success: true, format: "PeopleDesk-Backup", version: 2, includesPhotos: false, createdAt: new Date().toISOString(), tables });
  }

  if (path === "/api/admin/restore" && method === "POST") {
    if (user.role !== "admin") return json({ success: false, message: "Hanya Admin yang dapat melakukan restore." }, 403);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 10000000) return json({ success: false, message: "Ukuran backup melebihi batas 10 MB." }, 413);
    let backup;
    try { backup = JSON.parse(raw); } catch { return json({ success: false, message: "File backup bukan JSON yang valid." }, 400); }
    const tableNames = ["users","employees","kpi_indicators","attendance","audit_logs","employee_qr_tokens","employee_reporting","kpi_evaluations","leave_requests"];
    if (backup?.format !== "PeopleDesk-Backup" || ![1,2].includes(backup?.version) || !backup.tables || typeof backup.tables !== "object") return json({ success: false, message: "Format atau versi file backup tidak dikenali." }, 400);
    for (const table of tableNames) {
      if (!Array.isArray(backup.tables[table]) || backup.tables[table].some(row => !row || typeof row !== "object" || Array.isArray(row))) return json({ success: false, message: "Struktur tabel backup tidak valid: " + table + "." }, 400);
    }
    const totalRows = tableNames.reduce((sum, table) => sum + backup.tables[table].length, 0);
    if (totalRows > 10000) return json({ success: false, message: "Jumlah data backup melebihi batas 10.000 baris." }, 413);
    if (!backup.tables.users.some(row => row.role === "admin" && Number(row.is_active) === 1)) return json({ success: false, message: "Backup harus memiliki setidaknya satu akun Admin aktif." }, 400);
    const currentAdmin = await env.DB.prepare("SELECT id, username, full_name, password_hash, role, is_active, created_at, email FROM users WHERE id = ? AND role = 'admin' AND is_active = 1").bind(user.id).first();
    const currentSession = await env.DB.prepare("SELECT id, user_id, token_hash, expires_at, created_at FROM sessions WHERE id = ? AND user_id = ?").bind(user.session_id, user.id).first();
    if (!currentAdmin || !currentSession) return json({ success: false, message: "Akun Admin atau sesi aktif tidak dapat diverifikasi. Restore dibatalkan." }, 409);
    const restoreUsers = backup.tables.users.filter(row => Number(row.id) !== Number(currentAdmin.id) && String(row.username || "").toLowerCase() !== String(currentAdmin.username || "").toLowerCase());
    restoreUsers.push(currentAdmin);
    const columns = {
      users:["id","username","full_name","password_hash","role","is_active","created_at","email"],
      employees:["id","nik","name","gender","birth_place","birth_date","religion","office","phone","email","address","education","department","position","join_date","status","created_at","updated_at"],
      kpi_indicators:["id","name","description","unit","target","weight","direction","is_active","created_by","created_at","updated_at"],
      attendance:["id","employee_id","attendance_date","status","check_in","check_out","notes","created_by","updated_at","check_in_photo","check_out_photo"],
      audit_logs:["id","user_id","username","full_name","role","action","description","method","endpoint","ip_address","created_at"],
      employee_qr_tokens:["id","employee_id","token_hash","created_at","token_value"],
      employee_reporting:["employee_id","manager_id","updated_by","updated_at"],
      kpi_evaluations:["id","employee_id","indicator_id","period","actual","note","target_snapshot","weight_snapshot","direction_snapshot","created_by","created_at","updated_at"],
      leave_requests:["id","employee_id","start_date","end_date","days","reason","status","decision_note","decided_by","decided_at","created_at"]
    };
    const data = { ...backup.tables, users: restoreUsers };
    for (const table of tableNames) for (const row of data[table]) {
      if (columns[table].some(column => !Object.prototype.hasOwnProperty.call(row, column))) return json({ success: false, message: "Kolom wajib tidak lengkap pada tabel " + table + "." }, 400);
    }
    const statements = [];
    for (const table of ["sessions","password_reset_tokens","login_attempts","password_reset_requests","employee_reporting","kpi_evaluations","attendance","leave_requests","employee_qr_tokens","audit_logs","users","kpi_indicators","employees"]) statements.push(env.DB.prepare("DELETE FROM " + table));
    for (const table of tableNames) {
      const cols = columns[table], expressions = cols.map(col => table === "employee_reporting" && col === "manager_id" ? "NULL" : "json_extract(value, '$." + col + "')");
      statements.push(env.DB.prepare("INSERT INTO " + table + " (" + cols.join(",") + ") SELECT " + expressions.join(",") + " FROM json_each(?)").bind(JSON.stringify(data[table])));
    }
    statements.push(env.DB.prepare(`UPDATE employee_reporting SET manager_id = (
      SELECT json_extract(value, '$.manager_id') FROM json_each(?)
      WHERE json_extract(value, '$.employee_id') = employee_reporting.employee_id
    )`).bind(JSON.stringify(data.employee_reporting)));
    statements.push(env.DB.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?)").bind(currentSession.id,currentSession.user_id,currentSession.token_hash,currentSession.expires_at,currentSession.created_at));
    await env.DB.batch(statements);
    await writeAuditLog(env, currentAdmin, request, "RESTORE", "Database PeopleDesk berhasil dipulihkan dari file backup (tanpa foto profil dan bukti foto absensi).");
    return json({ success: true, message: "Restore berhasil. Akun Admin dan sesi Anda tetap aktif." });
  }

  // AUDIT LOG: HANYA ADMIN YANG DAPAT MELIHAT RIWAYAT AKTIVITAS
  if (path === "/api/audit-logs" && method === "GET") {
    if (user.role !== "admin") return json({ success: false, message: "Hanya Admin yang dapat melihat Audit Log." }, 403);
    await ensureAuditLogTable(env);
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") || 100)));
    const search = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    const rows = await env.DB.prepare(`
      SELECT id, username, full_name, role, action, description, method, endpoint, ip_address, created_at
      FROM audit_logs
      WHERE (? = '' OR username LIKE ? OR full_name LIKE ? OR action LIKE ? OR description LIKE ?)
      ORDER BY id DESC LIMIT ?
    `).bind(search, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, limit).all();
    return json({ success: true, logs: rows.results });
  }

  // Hapus seluruh riwayat, khusus Admin. Aksi pembersihan tetap dicatat sebagai jejak audit.
  if (path === "/api/audit-logs" && method === "DELETE") {
    if (user.role !== "admin") return json({ success: false, message: "Hanya Admin yang dapat membersihkan Audit Log." }, 403);
    await ensureAuditLogTable(env);
    const deleted = await env.DB.prepare("DELETE FROM audit_logs").run();
    const deletedCount = Number(deleted.meta?.changes || 0);
    await writeAuditLog(env, user, request, "CLEAR_LOGS", `Admin membersihkan riwayat aktivitas (${deletedCount} catatan dihapus).`);
    return json({ success: true, deleted: deletedCount, message: `Berhasil membersihkan ${deletedCount} catatan aktivitas. Aksi pembersihan tetap tersimpan di Audit Log.` });
  }

  return json({ success: false, message: "Endpoint tidak ditemukan." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Android TWA Digital Asset Links: publish only on the staging hostname.
    // This deliberately prevents the staging signing identity from being exposed
    // as a verification statement on the production hostname.
    if (
      url.hostname === "peopledesk-staging.putranataadimandiri91.workers.dev" &&
      url.pathname === "/.well-known/assetlinks.json"
    ) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, { status: 405, headers: { "Allow": "GET, HEAD" } });
      }
      const body = JSON.stringify([{
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "id.putranata.peopledesk",
          sha256_cert_fingerprints: [
            "53:BA:17:FA:65:99:36:6B:75:D4:0C:66:2F:09:0E:DF:6B:6C:24:42:5F:4F:17:23:8E:C5:85:1D:4F:9E:40:35"
          ]
        }
      }]);
      return new Response(request.method === "HEAD" ? null : body, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300"
        }
      });
    }

    if (url.pathname.startsWith("/api/")) {
      try {
        const response = await handleApi(request, env);
        // Catat setiap aksi tulis yang berhasil pada endpoint API terautentikasi.
        if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && response.ok && !["/api/login", "/api/setup-admin", "/api/reset-admin-password", "/api/logout", "/api/audit-logs"].includes(url.pathname)) {
          try {
            const token = getCookie(request, COOKIE_NAME);
            if (token) {
              const actor = await env.DB.prepare(`SELECT u.id, u.username, u.full_name, u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? LIMIT 1`).bind(await sha256(token)).first();
              if (actor) {
                const labels = { "/api/employees": "Data karyawan", "/api/users": "Akun pengguna", "/api/attendance": "Absensi", "/api/leave-requests": "Pengajuan cuti" };
                const action = request.method === "POST" ? "CREATE" : request.method === "PUT" || request.method === "PATCH" ? "UPDATE" : "DELETE";
                await writeAuditLog(env, actor, request, action, (labels[url.pathname] || url.pathname) + " — aksi " + action.toLowerCase() + " berhasil");
              }
            }
          } catch (auditError) { console.error("PeopleDesk audit log error:", auditError); }
        }
        return response;
      } catch (error) {
        console.error("PeopleDesk API error:", error);
        return json({
          success: false,
          message: "Terjadi kesalahan pada server."
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
