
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
  el("requestResetForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("requestResetButton"), message = el("requestResetMessage");
    button.disabled = true; button.textContent = "Mengirim..."; message.textContent = "";
    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: el("recoveryEmail").value.trim() })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Permintaan reset password gagal.");
      message.textContent = result.message || "Jika email terdaftar, tautan reset akan dikirim.";
    } catch (error) { message.textContent = error.message || "Tidak dapat mengirim permintaan reset."; }
    finally { button.disabled = false; button.textContent = "Kirim Tautan Reset"; }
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
