(function () {
  const $ = id => document.getElementById(id);
  let organizationEmployees = [];
  let saving = false;

  function escape(value) {
    return typeof escapeHTML === "function" ? escapeHTML(value ?? "") : String(value ?? "");
  }

  async function loadOrganizationPage() {
    const result = await apiRequest("/api/organization", { method: "GET" });
    organizationEmployees = Array.isArray(result.employees) ? result.employees : [];
    renderOrganization();
  }

  function renderOrganization() {
    const byId = new Map(organizationEmployees.map(employee => [String(employee.id), employee]));
    const children = new Map();
    const roots = [];
    organizationEmployees.forEach(employee => {
      const managerId = employee.managerId == null ? null : String(employee.managerId);
      if (managerId && byId.has(managerId)) {
        if (!children.has(managerId)) children.set(managerId, []);
        children.get(managerId).push(employee);
      } else {
        roots.push(employee);
      }
    });
    const managerIds = new Set([...children.keys()]);
    const unassigned = organizationEmployees.filter(employee => !employee.managerId).length;
    $("orgTotalEmployees").textContent = String(organizationEmployees.length);
    $("orgManagerCount").textContent = String(managerIds.size);
    $("orgUnassignedCount").textContent = String(unassigned);

    const renderNode = (employee, ancestors = new Set()) => {
      const id = String(employee.id);
      if (ancestors.has(id)) return "";
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(id);
      const reports = children.get(id) || [];
      const role = [employee.position, employee.department].filter(Boolean).join(" · ");
      return '<li class="org-node"><article class="org-person-card">' +
        '<div class="org-avatar">' + escape((employee.name || "?").trim().split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase()) + '</div>' +
        '<div class="org-person-info"><strong>' + escape(employee.name) + '</strong>' +
        '<span>' + escape(role || "Jabatan belum diisi") + '</span>' +
        '<small>' + escape(employee.nik || "") + (employee.office ? " · " + escape(employee.office) : "") + '</small></div>' +
        '<span class="org-employee-status">' + escape(employee.status || "") + '</span></article>' +
        (reports.length ? '<ul class="org-children">' + reports.map(child => renderNode(child, nextAncestors)).join("") + '</ul>' : '') +
        '</li>';
    };

    $("organizationTree").innerHTML = organizationEmployees.length
      ? '<div class="org-root-groups">' + roots.map(root =>
          '<section class="org-root-group"><div class="org-root-label">' +
          (root.managerId ? "Jalur pelaporan" : "Belum ditentukan / Pimpinan tertinggi") +
          '</div><ul class="org-tree-root">' + renderNode(root) + '</ul></section>'
        ).join("") + '</div>'
      : '<div class="empty-state">Belum ada data karyawan untuk ditampilkan.</div>';

    const employeeSelect = $("orgEmployee");
    const managerSelect = $("orgManager");
    if (!employeeSelect || !managerSelect) return;
    const selectedEmployee = employeeSelect.value;
    employeeSelect.innerHTML = '<option value="">Pilih karyawan</option>' +
      organizationEmployees.map(employee => '<option value="' + escape(employee.id) + '">' + escape(employee.name) + ' — ' + escape(employee.nik || "") + '</option>').join("");
    if (organizationEmployees.some(employee => String(employee.id) === selectedEmployee)) employeeSelect.value = selectedEmployee;
    updateManagerOptions();
  }

  function updateManagerOptions() {
    const employeeId = $("orgEmployee").value;
    const selected = organizationEmployees.find(employee => String(employee.id) === String(employeeId));
    const currentManager = selected?.managerId == null ? "" : String(selected.managerId);
    $("orgManager").innerHTML = '<option value="">Tidak ada / Pimpinan tertinggi</option>' +
      organizationEmployees.filter(employee => String(employee.id) !== String(employeeId))
        .map(employee => '<option value="' + escape(employee.id) + '">' + escape(employee.name) + ' — ' + escape(employee.position || employee.department || employee.nik || "") + '</option>').join("");
    $("orgManager").value = currentManager;
  }

  async function saveOrganization(event) {
    event.preventDefault();
    if (saving) return;
    const employeeId = $("orgEmployee").value;
    if (!employeeId) {
      $("orgMessage").textContent = "Pilih karyawan terlebih dahulu.";
      return;
    }
    saving = true;
    const button = $("orgSaveButton");
    button.disabled = true;
    button.textContent = "Menyimpan...";
    $("orgMessage").textContent = "";
    try {
      const result = await apiRequest("/api/organization/" + encodeURIComponent(employeeId), {
        method: "PUT",
        body: JSON.stringify({ managerId: $("orgManager").value || null })
      });
      $("orgMessage").textContent = result.message || "Struktur organisasi berhasil disimpan.";
      $("orgMessage").classList.add("org-success");
      await loadOrganizationPage();
      showToast(result.message || "Struktur organisasi berhasil disimpan.");
    } catch (error) {
      $("orgMessage").classList.remove("org-success");
      $("orgMessage").textContent = error.message || "Gagal menyimpan struktur organisasi.";
    } finally {
      saving = false;
      button.disabled = false;
      button.textContent = "Simpan Struktur";
    }
  }

  $("orgEmployee").addEventListener("change", updateManagerOptions);
  $("organizationForm").addEventListener("submit", saveOrganization);
  $("organizationRefresh").addEventListener("click", () =>
    loadOrganizationPage().catch(error => showToast(error.message || "Gagal memuat struktur organisasi."))
  );
  window.loadOrganizationPage = loadOrganizationPage;
})();
