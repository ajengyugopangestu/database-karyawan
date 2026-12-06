
(() => {
  const el = id => document.getElementById(id);
  const login = el("loginScreen"), recovery = el("recoveryScreen");
  if (!login || !recovery) return;
  const requestView = el("requestResetView"), resetView = el("completeResetView");
  const url = new URL(window.location.href);
  const token = url.searchParams.get("resetToken") || "";
  function showRecovery(mode) {
    login.hidden = true; recovery.hidden = false;
    requestView.hidden = mode !== "request"; resetView.hidden = mode !== "reset";
    if (mode === "reset") el("resetToken").value = token;
    document.body.classList.add("auth-pending");
    document.body.classList.remove("authenticated");
  }
  function showLogin() {
    recovery.hidden = true; login.hidden = false;
    el("loginError").textContent = "";
  }
  el("forgotPasswordLink")?.addEventListener("click", event => {
    event.preventDefault(); showRecovery("request");
  });
  el("backToLoginLink")?.addEventListener("click", event => {
    event.preventDefault(); window.history.replaceState({}, "", window.location.pathname); showLogin();
  });
  const RESET_COOLDOWN_MS = 15 * 60 * 1000;
  const RESET_COOLDOWN_KEY = "peopledesk_reset_request_until";
  let resetCooldownTimer = null;
  function startResetCooldown(until) {
    const button = el("requestResetButton"), message = el("requestResetMessage");
    if (resetCooldownTimer) clearInterval(resetCooldownTimer);
    const update = () => {
      const remaining = Math.max(0, until - Date.now());
      if (remaining <= 0) {
        if (resetCooldownTimer) clearInterval(resetCooldownTimer);
        resetCooldownTimer = null;
        try { localStorage.removeItem(RESET_COOLDOWN_KEY); } catch {}
        button.hidden = false;
        button.disabled = false;
        button.textContent = "Kirim Tautan Reset";
        return;
      }
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      button.hidden = true;
      message.textContent = "Permintaan reset sedang diproses. Periksa Inbox atau folder Spam. Anda dapat meminta tautan baru dalam " +
        String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0") + ".";
    };
    button.disabled = true;
    button.hidden = true;
    update();
    resetCooldownTimer = setInterval(update, 1000);
  }
  try {
    const savedUntil = Number(localStorage.getItem(RESET_COOLDOWN_KEY) || 0);
    if (savedUntil > Date.now()) startResetCooldown(savedUntil);
  } catch {}
  el("requestResetForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("requestResetButton"), message = el("requestResetMessage");
    if (button.disabled || button.hidden) return;
    button.disabled = true; button.textContent = "Mengirim..."; message.textContent = "";
    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: el("recoveryEmail").value.trim() })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Permintaan reset password gagal.");
      const until = Date.now() + RESET_COOLDOWN_MS;
      try { localStorage.setItem(RESET_COOLDOWN_KEY, String(until)); } catch {}
      startResetCooldown(until);
    } catch (error) {
      message.textContent = error.message || "Tidak dapat mengirim permintaan reset.";
      button.disabled = false;
      button.textContent = "Kirim Tautan Reset";
    }
  });
  el("completeResetForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("completeResetButton"), message = el("completeResetMessage");
    const password = el("newResetPassword").value;
    if (password !== el("confirmResetPassword").value) { message.textContent = "Konfirmasi password tidak sama."; return; }
    if (password.length < 8) { message.textContent = "Password baru minimal 8 karakter."; return; }
    button.disabled = true; button.textContent = "Menyimpan..."; message.textContent = "";
    try {
      const response = await fetch("/api/reset-password", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: el("resetToken").value, password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Tautan reset tidak valid atau kedaluwarsa.");
      message.textContent = result.message || "Password berhasil diperbarui.";
      el("completeResetForm").reset();
      window.history.replaceState({}, "", window.location.pathname);
      button.hidden = true;
    } catch (error) { message.textContent = error.message || "Gagal memperbarui password."; }
    finally { button.disabled = false; if (!button.hidden) button.textContent = "Simpan Password Baru"; }
  });
  if (token) showRecovery("reset");
})();
