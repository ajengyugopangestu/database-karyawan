(function () {
  const $ = id => document.getElementById(id);
  let state = { period: "", employees: [], indicators: [], evaluations: [] };
  let loading = false;

  const currentPeriod = () => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  };
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const fmt = value => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(number(value));
  const directionLabel = value => value === "lower" ? "Semakin rendah semakin baik" : "Semakin tinggi semakin baik";
  const scoreFor = (actual, target, direction) => {
    const a = number(actual), t = number(target);
    if (t <= 0) return 0;
    if (direction === "lower") return a === 0 ? 120 : Math.min(120, (t / a) * 100);
    return Math.min(120, (a / t) * 100);
  };
  const activeIndicators = () => state.indicators.filter(item => item.isActive);
  const message = (id, text, good = false) => {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("kpi-message-success", Boolean(text) && good);
  };

  async function loadKpiPage() {
    if (currentUser?.role !== "admin") throw new Error("Menu KPI hanya dapat diakses Admin.");
    if (!$("kpiPeriod").value) $("kpiPeriod").value = currentPeriod();
    if (!$("kpiEmployee").options.length || $("kpiEmployee").options.length === 1) {
      $("kpiEmployee").innerHTML = '<option value="">Pilih karyawan</option>' +
        employees.map(e => '<option value="' + escapeHTML(e.id) + '">' + escapeHTML(e.name) + ' — ' + escapeHTML(e.nik || "") + '</option>').join("");
    }
    await fetchKpiData();
  }

  async function fetchKpiData() {
    if (loading) return;
    loading = true;
    $("kpiResultsTable").innerHTML = '<tr><td colspan="6">Memuat data KPI...</td></tr>';
    try {
      const period = $("kpiPeriod").value || currentPeriod();
      const result = await apiRequest("/api/kpi?period=" + encodeURIComponent(period), { method: "GET" });
      state = {
        period: result.period,
        employees: Array.isArray(result.employees) ? result.employees : [],
        indicators: Array.isArray(result.indicators) ? result.indicators : [],
        evaluations: Array.isArray(result.evaluations) ? result.evaluations : []
      };
      renderKpi();
    } finally {
      loading = false;
    }
  }

  function employeeEvaluation(employeeId) {
    return state.evaluations.filter(item => String(item.employeeId) === String(employeeId));
  }

  function calculateEmployee(employeeId) {
    const records = employeeEvaluation(employeeId);
    const active = activeIndicators();
    const byIndicator = new Map(records.map(item => [String(item.indicatorId), item]));
    const complete = active.length > 0 && active.every(item => byIndicator.has(String(item.id)));
    const denominator = records.reduce((sum, item) => sum + number(item.weight), 0);
    const weighted = records.reduce((sum, item) =>
      sum + scoreFor(item.actual, item.target, item.direction) * number(item.weight), 0);
    return {
      records,
      count: records.length,
      complete,
      score: denominator > 0 ? weighted / denominator : null
    };
  }

  function category(score) {
    if (score === null || !Number.isFinite(score)) return "Belum lengkap";
    if (score >= 110) return "Sangat Baik";
    if (score >= 100) return "Baik";
    if (score >= 80) return "Cukup";
    return "Perlu Perbaikan";
  }

  function renderKpi() {
    const active = activeIndicators();
    const results = state.employees.map(employee => ({
      employee,
      result: calculateEmployee(employee.id)
    })).filter(item => item.result.count > 0);
    const complete = results.filter(item => item.result.complete);
    const average = complete.length
      ? complete.reduce((sum, item) => sum + item.result.score, 0) / complete.length
      : null;
    $("kpiEvaluatedCount").textContent = String(complete.length);
    $("kpiAverageScore").textContent = average === null ? "—" : fmt(average);
    $("kpiIndicatorCount").textContent = String(active.length);

    $("kpiResultsTable").innerHTML = results.length ? results.map(({ employee, result }) => {
      const scoreText = result.complete ? fmt(result.score) : "—";
      return '<tr><td><strong>' + escapeHTML(employee.name) + '</strong><small class="kpi-sub">' + escapeHTML(employee.nik || "") + '</small></td>' +
        '<td>' + escapeHTML(employee.department || "—") + '</td>' +
        '<td>' + result.count + ' / ' + active.length + '</td>' +
        '<td><strong>' + scoreText + (result.complete ? ' <small>/ 120</small>' : "") + '</strong></td>' +
        '<td><span class="kpi-status ' + (result.complete ? "complete" : "incomplete") + '">' + category(result.complete ? result.score : null) + '</span></td>' +
        '<td><button class="btn btn-light btn-small" type="button" data-kpi-select="' + escapeHTML(employee.id) + '">Lihat / Edit</button></td></tr>';
    }).join("") : '<tr><td colspan="6">Belum ada penilaian pada periode ini.</td></tr>';

    $("kpiIndicatorsTable").innerHTML = state.indicators.length ? state.indicators.map(item =>
      '<tr><td><strong>' + escapeHTML(item.name) + '</strong>' +
      (item.description ? '<small class="kpi-sub">' + escapeHTML(item.description) + '</small>' : "") + '</td>' +
      '<td>' + fmt(item.target) + (item.unit ? " " + escapeHTML(item.unit) : "") + '</td>' +
      '<td>' + fmt(item.weight) + '%</td><td>' + directionLabel(item.direction) + '</td>' +
      '<td><span class="kpi-status ' + (item.isActive ? "complete" : "inactive") + '">' + (item.isActive ? "Aktif" : "Nonaktif") + '</span></td>' +
      '<td><button class="btn btn-light btn-small" type="button" data-kpi-edit-indicator="' + escapeHTML(item.id) + '">Edit</button></td></tr>'
    ).join("") : '<tr><td colspan="6">Belum ada indikator. Tambahkan indikator KPI terlebih dahulu.</td></tr>';

    renderEvaluationInputs();
  }

  function renderEvaluationInputs() {
    const employeeId = $("kpiEmployee").value;
    const indicators = activeIndicators();
    if (!employeeId) {
      $("kpiIndicatorInputs").innerHTML = '<div class="empty-state">Pilih karyawan untuk mengisi penilaian KPI.</div>';
      $("kpiSaveEvaluation").disabled = true;
      return;
    }
    if (!indicators.length) {
      $("kpiIndicatorInputs").innerHTML = '<div class="empty-state">Belum ada indikator aktif. Buat indikator pada bagian Master Indikator KPI.</div>';
      $("kpiSaveEvaluation").disabled = true;
      return;
    }
    const existing = new Map(employeeEvaluation(employeeId).map(item => [String(item.indicatorId), item]));
    $("kpiIndicatorInputs").innerHTML = indicators.map(item => {
      const saved = existing.get(String(item.id));
      return '<div class="kpi-indicator-entry"><div class="kpi-entry-heading"><div><strong>' + escapeHTML(item.name) + '</strong>' +
        '<small>Target: ' + fmt(item.target) + (item.unit ? " " + escapeHTML(item.unit) : "") +
        ' · Bobot: ' + fmt(item.weight) + '% · ' + directionLabel(item.direction) + '</small></div>' +
        (saved ? '<span class="kpi-saved-tag">Tersimpan</span>' : "") + '</div>' +
        '<div class="kpi-entry-fields"><label>Realisasi' +
        '<input type="number" min="0" step="any" required data-kpi-actual="' + escapeHTML(item.id) + '" value="' + (saved ? escapeHTML(saved.actual) : "") + '" placeholder="Masukkan realisasi"></label>' +
        '<label>Catatan (opsional)<input maxlength="500" data-kpi-note="' + escapeHTML(item.id) + '" value="' + (saved ? escapeHTML(saved.note || "") : "") + '" placeholder="Catatan penilaian"></label></div></div>';
    }).join("");
    $("kpiSaveEvaluation").disabled = false;
  }

  function resetIndicatorForm() {
    $("kpiIndicatorForm").reset();
    $("kpiIndicatorId").value = "";
    $("kpiIndicatorActive").checked = true;
    $("kpiSaveIndicator").textContent = "Tambah Indikator";
    $("kpiCancelIndicator").hidden = true;
    message("kpiIndicatorMessage", "");
  }

  async function saveIndicator(event) {
    event.preventDefault();
    message("kpiIndicatorMessage", "");
    const id = $("kpiIndicatorId").value;
    const payload = {
      name: $("kpiIndicatorName").value.trim(),
      description: $("kpiIndicatorDescription").value.trim(),
      unit: $("kpiIndicatorUnit").value.trim(),
      target: Number($("kpiIndicatorTarget").value),
      weight: Number($("kpiIndicatorWeight").value),
      direction: $("kpiIndicatorDirection").value,
      isActive: $("kpiIndicatorActive").checked
    };
    const button = $("kpiSaveIndicator");
    button.disabled = true;
    try {
      const result = await apiRequest(id ? "/api/kpi/indicators/" + encodeURIComponent(id) : "/api/kpi/indicators", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      resetIndicatorForm();
      await fetchKpiData();
      message("kpiIndicatorMessage", result.message || "Indikator berhasil disimpan.", true);
      showToast(result.message || "Indikator berhasil disimpan.");
    } catch (error) {
      message("kpiIndicatorMessage", error.message || "Gagal menyimpan indikator.");
    } finally {
      button.disabled = false;
    }
  }

  async function saveEvaluation(event) {
    event.preventDefault();
    message("kpiEvaluationMessage", "");
    const employeeId = $("kpiEmployee").value;
    const indicators = activeIndicators();
    if (!employeeId || !indicators.length) {
      message("kpiEvaluationMessage", "Pilih karyawan dan pastikan indikator KPI aktif tersedia.");
      return;
    }
    const items = indicators.map(item => ({
      indicatorId: item.id,
      actual: Number($("kpiIndicatorInputs").querySelector('[data-kpi-actual="' + item.id + '"]')?.value),
      note: $("kpiIndicatorInputs").querySelector('[data-kpi-note="' + item.id + '"]')?.value || ""
    }));
    if (items.some(item => !Number.isFinite(item.actual) || item.actual < 0)) {
      message("kpiEvaluationMessage", "Isi realisasi yang valid untuk seluruh indikator KPI.");
      return;
    }
    const button = $("kpiSaveEvaluation");
    button.disabled = true;
    button.textContent = "Menyimpan...";
    try {
      const result = await apiRequest("/api/kpi/evaluations", {
        method: "POST",
        body: JSON.stringify({ employeeId, period: $("kpiPeriod").value, items })
      });
      await fetchKpiData();
      message("kpiEvaluationMessage", result.message || "Penilaian KPI berhasil disimpan.", true);
      showToast(result.message || "Penilaian KPI berhasil disimpan.");
    } catch (error) {
      message("kpiEvaluationMessage", error.message || "Gagal menyimpan penilaian KPI.");
    } finally {
      button.disabled = false;
      button.textContent = "Simpan Penilaian";
    }
  }

  function editIndicator(id) {
    const item = state.indicators.find(row => String(row.id) === String(id));
    if (!item) return;
    $("kpiIndicatorId").value = item.id;
    $("kpiIndicatorName").value = item.name;
    $("kpiIndicatorDescription").value = item.description || "";
    $("kpiIndicatorUnit").value = item.unit || "";
    $("kpiIndicatorTarget").value = item.target;
    $("kpiIndicatorWeight").value = item.weight;
    $("kpiIndicatorDirection").value = item.direction;
    $("kpiIndicatorActive").checked = item.isActive;
    $("kpiSaveIndicator").textContent = "Simpan Perubahan";
    $("kpiCancelIndicator").hidden = false;
    $("kpiIndicatorForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function exportKpi() {
    if (!window.XLSX) {
      showToast("Fitur Excel belum tersedia. Muat ulang halaman dan coba kembali.");
      return;
    }
    const rows = [];
    for (const employee of state.employees) {
      const result = calculateEmployee(employee.id);
      if (!result.count) continue;
      rows.push({
        Periode: state.period,
        Karyawan: employee.name,
        "ID Employee": employee.nik || "",
        Departemen: employee.department || "",
        "Jumlah Indikator": result.count + "/" + activeIndicators().length,
        "Nilai KPI": result.complete ? Number(result.score.toFixed(2)) : "",
        Kategori: category(result.complete ? result.score : null)
      });
    }
    const detail = state.evaluations.map(item => ({
      Periode: item.period,
      Karyawan: item.employeeName,
      "ID Employee": item.nik,
      Indikator: item.indicatorName,
      Target: item.target,
      Realisasi: item.actual,
      Satuan: item.unit,
      Bobot: item.weight,
      "Nilai Indikator": Number(scoreFor(item.actual, item.target, item.direction).toFixed(2)),
      Catatan: item.note || ""
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Rekap KPI");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(detail), "Detail Penilaian");
    XLSX.writeFile(workbook, "PeopleDesk_KPI_" + state.period + ".xlsx");
  }

  $("kpiPeriod").addEventListener("change", () => fetchKpiData().catch(error => showToast(error.message || "Gagal memuat KPI.")));
  $("kpiEmployee").addEventListener("change", renderEvaluationInputs);
  $("kpiEvaluationForm").addEventListener("submit", saveEvaluation);
  $("kpiIndicatorForm").addEventListener("submit", saveIndicator);
  $("kpiCancelIndicator").addEventListener("click", resetIndicatorForm);
  $("kpiExportBtn").addEventListener("click", exportKpi);
  $("kpiResultsTable").addEventListener("click", event => {
    const button = event.target.closest("[data-kpi-select]");
    if (!button) return;
    $("kpiEmployee").value = button.dataset.kpiSelect;
    renderEvaluationInputs();
    $("kpiEvaluationForm").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("kpiIndicatorsTable").addEventListener("click", event => {
    const button = event.target.closest("[data-kpi-edit-indicator]");
    if (button) editIndicator(button.dataset.kpiEditIndicator);
  });

  window.loadKpiPage = loadKpiPage;
})();
