(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  let checking = false;
  let backingUp = false;
  let cursor = 0;

  function setDriveStatus(state, label, message) {
    const badge = byId("googleDriveStatusBadge");
    const text = byId("googleDriveStatusText");
    if (badge) {
      badge.dataset.state = state;
      badge.textContent = label;
    }
    if (text) text.textContent = message;
    const backupButton = byId("googleDriveBackupBtn");
    if (backupButton) backupButton.disabled = state !== "connected" || backingUp;
  }

  function showDriveError(message) {
    const target = byId("googleDriveError");
    if (target) target.textContent = message || "";
  }

  async function refreshGoogleDriveStatus() {
    if (checking || !byId("googleDriveStatusBadge")) return;
    checking = true;
    const refreshButton = byId("googleDriveRefreshBtn");
    if (refreshButton) refreshButton.disabled = true;
    showDriveError("");
    try {
      const result = await apiRequest("/api/google-drive/status", { method: "GET" });
      if (result.connected) {
        const connectedAt = result.connectedAt
          ? new Date(result.connectedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
          : "waktu tidak tersedia";
        setDriveStatus("connected", "Terhubung", "Google Drive perusahaan sudah terhubung. Terakhir dihubungkan: " + connectedAt + ".");
      } else {
        setDriveStatus("disconnected", "Belum terhubung", "Google Drive belum terhubung. Hubungkan akun Google perusahaan untuk mengaktifkan backup.");
      }
    } catch (error) {
      setDriveStatus("error", "Tidak dapat diperiksa", "Status koneksi Google Drive belum dapat dibaca.");
      showDriveError(error.message || "Gagal memeriksa koneksi Google Drive.");
    } finally {
      checking = false;
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  async function runExistingPhotoBackup() {
    if (backingUp) return;
    backingUp = true;
    showDriveError("");
    const button = byId("googleDriveBackupBtn");
    const progress = byId("googleDriveProgress");
    const bar = byId("googleDriveProgressBar");
    const label = byId("googleDriveProgressText");
    if (button) {
      button.disabled = true;
      button.textContent = cursor > 0 ? "Lanjutkan Backup Foto" : "Backup Berjalan...";
    }
    if (progress) progress.hidden = false;
    let totalBackedUp = 0;
    let totalSkipped = 0;
    let batches = 0;
    try {
      while (batches < 100) {
        const result = await apiRequest("/api/google-drive/backup-existing-photos?afterId=" + encodeURIComponent(cursor), { method: "POST" });
        batches += 1;
        totalBackedUp += Number(result.backedUp || 0);
        totalSkipped += Number(result.skipped || 0);
        cursor = Number(result.nextAfterId || cursor);
        if (bar) bar.style.width = Math.min(95, batches) + "%";
        if (label) label.textContent = "Batch " + batches + " — berhasil " + totalBackedUp + ", sudah ada " + totalSkipped + ".";
        if (Array.isArray(result.failed) && result.failed.length) {
          throw new Error("Backup gagal pada ID Employee internal: " + result.failed.join(", ") + ". Tekan Lanjutkan Backup Foto untuk mencoba kembali.");
        }
        if (result.done) {
          cursor = 0;
          if (bar) bar.style.width = "100%";
          if (label) label.textContent = "Selesai. Foto baru dicadangkan: " + totalBackedUp + "; foto yang sudah memiliki backup: " + totalSkipped + ".";
          if (button) button.textContent = "Backup Foto Lama";
          break;
        }
      }
      if (batches >= 100 && cursor > 0 && label) {
        label.textContent += " Batas 100 batch tercapai. Tekan Lanjutkan Backup Foto untuk meneruskan.";
        if (button) button.textContent = "Lanjutkan Backup Foto";
      }
    } catch (error) {
      showDriveError(error.message || "Backup foto lama gagal. Data foto di D1 tetap aman.");
      if (button) button.textContent = "Lanjutkan Backup Foto";
      if (label) label.textContent = "Proses dijeda pada cursor " + cursor + ". Data foto utama di D1 tidak dihapus.";
    } finally {
      backingUp = false;
      if (button) button.disabled = false;
      await refreshGoogleDriveStatus();
      if (button && cursor > 0) {
        button.disabled = false;
        button.textContent = "Lanjutkan Backup Foto";
      }
    }
  }

  function initializeGoogleDriveControls() {
    const connect = byId("googleDriveConnectBtn");
    const refresh = byId("googleDriveRefreshBtn");
    const backup = byId("googleDriveBackupBtn");
    if (!connect || connect.dataset.bound) return;
    connect.dataset.bound = "true";
    refresh.dataset.bound = "true";
    backup.dataset.bound = "true";
    connect.addEventListener("click", () => {
      showDriveError("");
      window.location.assign("/api/google-drive/connect");
    });
    refresh.addEventListener("click", refreshGoogleDriveStatus);
    backup.addEventListener("click", runExistingPhotoBackup);
    const settingsNav = document.querySelector('[data-page="settings"]');
    if (settingsNav) settingsNav.addEventListener("click", () => {
      window.setTimeout(refreshGoogleDriveStatus, 0);
    });
    const settingsPage = byId("settingsPage");
    if (settingsPage && settingsPage.classList.contains("active")) refreshGoogleDriveStatus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeGoogleDriveControls);
  } else {
    initializeGoogleDriveControls();
  }
})();