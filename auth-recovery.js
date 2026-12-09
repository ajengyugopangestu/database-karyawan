
(() => {
  const el = id => document.getElementById(id);
  const login = el("loginScreen"), recovery = el("recoveryScreen");
  if (!login || !recovery) return;
  const requestView = el("requestResetView");
  const otpView = el("verifyOtpView");
  const passwordView = el("completeResetView");
  let requestedEmail = "";
  let verifiedResetToken = "";
  let resendUntil = 0;
  let resendTimer = null;

  function showRecovery(view) {
    login.hidden = true;
    recovery.hidden = false;
    requestView.hidden = view !== "request";
    otpView.hidden = view !== "otp";
    passwordView.hidden = view !== "password";
    document.body.classList.add("auth-pending");
    document.body.classList.remove("authenticated");
  }
  function showLogin() {
    recovery.hidden = true;
    login.hidden = false;
    el("loginError").textContent = "";
    window.history.replaceState({}, "", window.location.pathname);
  }
  el("forgotPasswordLink")?.addEventListener("click", event => {
    event.preventDefault();
    requestedEmail = "";
    verifiedResetToken = "";
    showRecovery("request");
  });
  el("backToLoginLink")?.addEventListener("click", event => {
    event.preventDefault();
    if (resendTimer) clearInterval(resendTimer);
    showLogin();
  });

  function startResendCooldown(until) {
    const button = el("resendOtpButton");
    if (resendTimer) clearInterval(resendTimer);
    resendUntil = until;
    const update = () => {
      const remaining = Math.max(0, resendUntil - Date.now());
      if (remaining <= 0) {
        if (resendTimer) clearInterval(resendTimer);
        resendTimer = null;
        button.disabled = false;
        button.textContent = "Kirim ulang kode OTP";
        return;
      }
      button.disabled = true;
      button.textContent = "Kirim ulang kode dalam 00:" + String(Math.ceil(remaining / 1000)).padStart(2, "0");
    };
    update();
    resendTimer = setInterval(update, 500);
  }

  async function requestOtp(email) {
    const response = await fetch("/api/forgot-password", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || "Permintaan kode OTP gagal.");
    return result;
  }

  el("requestResetForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("requestResetButton");
    const message = el("requestResetMessage");
    if (button.disabled) return;
    const email = el("recoveryEmail").value.trim().toLowerCase();
    button.disabled = true;
    button.textContent = "Mengirim kode...";
    message.textContent = "";
    try {
      const result = await requestOtp(email);
      requestedEmail = email;
      message.textContent = result.message || "Jika email terdaftar, kode OTP telah dikirim. Periksa Inbox atau Spam.";
      showRecovery("otp");
      el("resetOtp").focus();
      startResendCooldown(Date.now() + 60000);
    } catch (error) {
      message.textContent = error.message || "Tidak dapat mengirim kode OTP.";
    } finally {
      button.disabled = false;
      button.textContent = "Kirim Kode OTP";
    }
  });

  el("resendOtpButton")?.addEventListener("click", async () => {
    const button = el("resendOtpButton");
    const message = el("verifyOtpMessage");
    if (button.disabled || !requestedEmail) return;
    button.disabled = true;
    button.textContent = "Mengirim ulang...";
    message.textContent = "";
    try {
      await requestOtp(requestedEmail);
      el("resetOtp").value = "";
      startResendCooldown(Date.now() + 60000);
      message.textContent = "Jika email terdaftar, kode OTP baru telah diminta. Periksa Inbox atau Spam.";
    } catch (error) {
      message.textContent = error.message || "Tidak dapat mengirim ulang kode OTP.";
      button.disabled = false;
      button.textContent = "Kirim ulang kode OTP";
    }
  });

  el("resetOtp")?.addEventListener("input", event => {
    event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
  });

  el("verifyOtpForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("verifyOtpButton");
    const message = el("verifyOtpMessage");
    const otp = el("resetOtp").value.trim();
    if (!requestedEmail) {
      message.textContent = "Silakan minta kode OTP terlebih dahulu.";
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      message.textContent = "Masukkan kode OTP 6 digit.";
      return;
    }
    button.disabled = true;
    button.textContent = "Memverifikasi...";
    message.textContent = "";
    try {
      const response = await fetch("/api/verify-reset-otp", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: requestedEmail, otp })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.resetToken) throw new Error(result.message || "Kode OTP salah atau kedaluwarsa.");
      verifiedResetToken = result.resetToken;
      if (resendTimer) clearInterval(resendTimer);
      showRecovery("password");
      el("newResetPassword").focus();
    } catch (error) {
      message.textContent = error.message || "Verifikasi OTP gagal.";
    } finally {
      button.disabled = false;
      button.textContent = "Verifikasi Kode OTP";
    }
  });

  el("completeResetForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("completeResetButton");
    const message = el("completeResetMessage");
    const password = el("newResetPassword").value;
    if (!verifiedResetToken) {
      message.textContent = "Sesi verifikasi tidak ditemukan. Silakan ulangi proses OTP.";
      return;
    }
    if (password !== el("confirmResetPassword").value) {
      message.textContent = "Konfirmasi password tidak sama.";
      return;
    }
    if (password.length < 8 || password.length > 128) {
      message.textContent = "Password baru harus terdiri dari 8–128 karakter.";
      return;
    }
    button.disabled = true;
    button.textContent = "Menyimpan...";
    message.textContent = "";
    try {
      const response = await fetch("/api/reset-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetToken: verifiedResetToken, password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Gagal memperbarui password.");
      message.textContent = result.message || "Password berhasil diperbarui. Silakan masuk.";
      el("completeResetForm").reset();
      verifiedResetToken = "";
      requestedEmail = "";
      button.hidden = true;
    } catch (error) {
      message.textContent = error.message || "Gagal memperbarui password.";
    } finally {
      button.disabled = false;
      if (!button.hidden) button.textContent = "Simpan Password Baru";
    }
  });
})();
