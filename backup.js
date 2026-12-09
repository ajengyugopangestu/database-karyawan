(() => {
  const el = id => document.getElementById(id);
  const download = el("createFullBackupBtn"), restore = el("restoreBackupBtn"), file = el("restoreBackupFile"), status = el("backupStatus"), fullStatus = el("fullBackupStatus");
  if (!download || !restore || !file || !status) return;
  const message = (value, error = false) => { status.textContent = value; status.style.color = error ? "#b42318" : ""; };
  let photoBackupCursor = 0;
  const fullMessage = (value, error = false) => {
    if (fullStatus) { fullStatus.textContent = value; fullStatus.style.color = error ? "#b42318" : ""; }
  };
  download.addEventListener("click", async () => {
    if (download.disabled) return;
    download.disabled = true;
    fullMessage("1/2 Memeriksa koneksi Google Drive...");
    let databaseDownloaded = false;
    try {
      const driveResponse = await fetch("/api/google-drive/status", { credentials: "same-origin" });
      const drive = await driveResponse.json().catch(() => ({}));
      if (!driveResponse.ok || !drive.success || !drive.connected) {
        throw new Error("Google Drive belum terhubung. Hubungkan Google Drive terlebih dahulu. Backup database belum dijalankan.");
      }

      fullMessage("1/2 Membuat backup database JSON...");
      const response = await fetch("/api/admin/backup", { credentials: "same-origin" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || "Backup database gagal.");
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
      const href = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = href;
      link.download = "peopledesk-backup-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      databaseDownloaded = true;

      fullMessage("2/2 Mencadangkan foto karyawan ke Google Drive...");
      let backedUp = 0, skipped = 0, batches = 0, done = false;
      while (batches < 100 && !done) {
        const photoResponse = await fetch("/api/google-drive/backup-existing-photos?afterId=" + encodeURIComponent(photoBackupCursor), {
          method: "POST", credentials: "same-origin"
        });
        const photoResult = await photoResponse.json().catch(() => ({}));
        if (!photoResponse.ok || !photoResult.success) {
          if (photoResult.nextAfterId !== undefined) photoBackupCursor = Number(photoResult.nextAfterId) || 0;
          const failed = Array.isArray(photoResult.failed) && photoResult.failed.length
            ? " ID foto yang gagal: " + photoResult.failed.join(", ") + "." : "";
          throw new Error((photoResult.message || "Backup foto gagal.") + failed);
        }
        batches++;
        backedUp += Number(photoResult.backedUp || 0);
        skipped += Number(photoResult.skipped || 0);
        photoBackupCursor = Number(photoResult.nextAfterId || photoBackupCursor);
        done = photoResult.done === true;
        fullMessage("2/2 Backup foto berjalan — berhasil " + backedUp + ", sudah ada " + skipped + ".");
      }
      if (done) {
        photoBackupCursor = 0;
        fullMessage("Backup lengkap selesai. Database JSON berhasil diunduh; foto baru dicadangkan: " + backedUp + "; foto yang sudah memiliki backup: " + skipped + ". Simpan file JSON di lokasi aman.");
        if (typeof showToast === "function") showToast("Backup Lengkap PeopleDesk selesai.");
      } else {
        fullMessage("Database JSON berhasil diunduh. Backup foto dijeda setelah 100 batch; tekan tombol ini lagi untuk melanjutkan. Foto baru: " + backedUp + ", sudah ada: " + skipped + ".");
      }
    } catch (error) {
      fullMessage((databaseDownloaded ? "Database JSON berhasil diunduh, tetapi backup foto belum tuntas. " : "") + (error.message || "Backup lengkap gagal."), true);
    } finally {
      download.disabled = false;
    }
  });
  file.addEventListener("change", () => { restore.disabled = !file.files?.length; message(file.files?.[0] ? "File dipilih: " + file.files[0].name : ""); });
  restore.addEventListener("click", async () => {
    const selected = file.files?.[0]; if (!selected) return;
    if (selected.size > 10000000) { message("Ukuran file melebihi batas 10 MB.", true); return; }
    let backupData;
    try { backupData = JSON.parse(await selected.text()); }
    catch { message("File backup bukan JSON yang valid.", true); return; }
    if (backupData?.format !== "PeopleDesk-Backup" || ![1,2].includes(backupData?.version) || !Array.isArray(backupData?.tables?.employees)) {
      message("Format backup tidak dikenali atau data karyawan tidak lengkap.", true); return;
    }
    if (!window.confirm("PERINGATAN: Restore akan mengganti data PeopleDesk dengan isi file backup. Setelah database dipulihkan, PeopleDesk akan mengambil foto profil dari Google Drive dan mencocokkannya berdasarkan ID Employee. Bukti foto absensi tidak termasuk dalam backup. Akun Admin yang sedang login akan dipertahankan. Lanjutkan?")) return;
    restore.disabled = true; download.disabled = true; message("Memeriksa koneksi Google Drive sebelum restore...");
    try {
      const driveResponse = await fetch("/api/google-drive/status", { credentials: "same-origin" });
      const drive = await driveResponse.json().catch(() => ({}));
      if (!driveResponse.ok || !drive.success || !drive.connected) {
        throw new Error("Google Drive belum terhubung. Restore dibatalkan agar foto profil tidak tertinggal.");
      }
      message("Memvalidasi dan memulihkan database. Jangan tutup halaman...");
      const response = await fetch("/api/admin/restore", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(backupData) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || "Restore database gagal.");

      const employees = backupData.tables.employees
        .filter(row => Number.isSafeInteger(Number(row?.id)) && Number(row.id) > 0 && String(row?.nik || "").trim())
        .map(row => ({ id: Number(row.id), nik: String(row.nik).trim() }));
      let restoredPhotos = 0, skippedPhotos = 0, failedPhotos = [];
      for (let offset = 0; offset < employees.length; offset += 10) {
        message("Database berhasil dipulihkan. Memulihkan foto profil " + Math.min(offset + 10, employees.length) + " dari " + employees.length + "...");
        const photoResponse = await fetch("/api/google-drive/restore-profile-photos", {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employees: employees.slice(offset, offset + 10) })
        });
        const photoResult = await photoResponse.json().catch(() => ({}));
        if (!photoResponse.ok && !photoResult.failed) throw new Error("Database sudah dipulihkan, tetapi layanan restore foto gagal: " + (photoResult.message || "kesalahan server."));
        restoredPhotos += Number(photoResult.restored || 0);
        skippedPhotos += Number(photoResult.skipped || 0);
        if (Array.isArray(photoResult.failed)) failedPhotos.push(...photoResult.failed);
      }
      const photoSummary = "Foto profil dipulihkan: " + restoredPhotos + "; tidak memiliki salinan di Drive: " + skippedPhotos + "; gagal/tidak cocok: " + failedPhotos.length + ".";
      window.alert("Restore database berhasil. " + photoSummary + " Bukti foto absensi tidak dipulihkan. Halaman akan dimuat ulang.");
      window.location.reload();
    } catch (error) {
      message(error.message || "Restore gagal.", true);
    } finally {
      restore.disabled = !file.files?.length; download.disabled = false;
    }
  });
})();
