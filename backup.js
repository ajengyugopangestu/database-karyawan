(() => {
  const el = id => document.getElementById(id);
  const download = el("createBackupBtn"), restore = el("restoreBackupBtn"), file = el("restoreBackupFile"), status = el("backupStatus");
  if (!download || !restore || !file || !status) return;
  const message = (value, error = false) => { status.textContent = value; status.style.color = error ? "#b42318" : ""; };
  download.addEventListener("click", async () => {
    download.disabled = true; message("Menyiapkan backup...");
    try {
      const response = await fetch("/api/admin/backup", { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Backup gagal.");
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
      const href = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = href; link.download = "peopledesk-backup-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(href);
      message("Backup berhasil diunduh (tanpa foto profil dan bukti foto absensi). Simpan file di lokasi aman.");
      if (typeof showToast === "function") showToast("Backup berhasil dibuat.");
    } catch (error) { message(error.message || "Backup gagal.", true); }
    finally { download.disabled = false; }
  });
  file.addEventListener("change", () => { restore.disabled = !file.files?.length; message(file.files?.[0] ? "File dipilih: " + file.files[0].name : ""); });
  restore.addEventListener("click", async () => {
    const selected = file.files?.[0]; if (!selected) return;
    if (selected.size > 10000000) { message("Ukuran file melebihi batas 10 MB.", true); return; }
    if (!window.confirm("PERINGATAN: Restore akan mengganti data PeopleDesk dengan isi file backup. Foto profil dan bukti foto absensi tidak termasuk dalam backup dan tidak dipulihkan. Akun Admin yang sedang login akan dipertahankan. Lanjutkan?")) return;
    restore.disabled = true; download.disabled = true; message("Memvalidasi dan memulihkan data (tanpa foto). Jangan tutup halaman...");
    try {
      const response = await fetch("/api/admin/restore", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: await selected.text() });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || "Restore gagal.");
      window.alert("Restore data berhasil. Foto profil dan bukti foto absensi tidak dipulihkan. Halaman akan dimuat ulang.");
      window.location.reload();
    } catch (error) { message(error.message || "Restore gagal.", true); }
    finally { restore.disabled = !file.files?.length; download.disabled = false; }
  });
})();
