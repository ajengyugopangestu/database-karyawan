(function(){
  const $=id=>document.getElementById(id);
  let requests=[],balances=[];
  const manager=()=>currentUser&&["admin","hr"].includes(currentUser.role);
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  const year=()=>$("leaveYear").value||String(new Date().getFullYear());
  const statusLabel=s=>({pending:"Menunggu",approved:"Disetujui",rejected:"Ditolak",cancelled:"Dibatalkan"}[s]||s);
  const dateLabel=s=>s?new Date(s+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}):"—";
  const originalShowPage=window.showPage;
  window.showPage=function(page){
    originalShowPage(page);
    if(page==="leave"){
      $("pageTitle").textContent=manager()?"Manajemen Pengajuan Cuti":"Pengajuan Cuti";
      const heading=document.querySelector("#leavePage > .welcome h2");
      const description=document.querySelector("#leavePage > .welcome p");
      if(manager()){
        if(heading)heading.textContent="Manajemen Pengajuan Cuti";
        if(description)description.textContent="Tinjau pengajuan cuti karyawan, pantau kuota, lalu setujui atau tolak pengajuan.";
      }else{
        if(heading)heading.textContent="Pengajuan Cuti Tahunan";
        if(description)description.textContent="Ajukan cuti dan pantau sisa kuota cuti tahunan Anda.";
      }
      prepareLeave();
      loadLeave().catch(e=>{
        $("leaveFormMessage").textContent=e.message||"Gagal memuat data cuti.";
        showToast(e.message||"Gagal memuat cuti.");
      });
    }
  };
  function prepareLeave(){
    const y=new Date().getFullYear();
    if(!$("leaveYear").options.length){
      $("leaveYear").innerHTML=[y-1,y,y+1].map(v=>'<option value="'+v+'">'+v+'</option>').join("");
      $("leaveYear").value=String(y);
    }
    $("leaveEmployeeWrap").hidden=false;
    $("leaveEmployee").hidden=!manager();
    $("leaveEmployeeName").hidden=manager();
    if(manager()){
      $("leaveEmployee").innerHTML='<option value="">Pilih karyawan</option>'+employees.map(e=>'<option value="'+escapeHTML(e.id)+'">'+escapeHTML(e.name)+' — '+escapeHTML(e.nik)+'</option>').join("");
    }else{
      $("leaveEmployeeName").value=currentUser?.fullName||currentUser?.username||"";
      $("leaveEmployeeName").placeholder="Nama karyawan yang terhubung dengan akun";
    }
    if(!$("leaveStart").value)$("leaveStart").value=today();
    if(!$("leaveEnd").value)$("leaveEnd").value=today();
  }
  async function loadLeave(){
    $("leaveRows").innerHTML='<tr><td colspan="7">Memuat data...</td></tr>';
    const result=await apiRequest("/api/leave-requests?year="+encodeURIComponent(year()),{method:"GET"});
    requests=Array.isArray(result.requests)?result.requests:[];
    balances=Array.isArray(result.balances)?result.balances:[];
    if(!manager()){
      $("leaveEmployeeName").value=balances[0]?.name||currentUser?.fullName||"";
      if(!balances.length)$("leaveEmployeeName").value="Data karyawan belum terhubung dengan akun";
    }
    renderBalances();
    renderRequests();
  }
  function renderBalances(){
    if(manager()){
      const host=$("leaveBalanceCards");
      const query=(host.dataset.search||"").trim().toLocaleLowerCase("id");
      const filtered=balances.filter(b=>[b.name,b.department,b.nik].some(v=>String(v||"").toLocaleLowerCase("id").includes(query)));
      host.className="leave-balance-list-wrap";
      host.innerHTML='<div class="leave-balance-list-toolbar"><div><strong>Daftar Kuota Cuti Karyawan</strong><small>'+balances.length+' karyawan terdaftar</small></div><input id="leaveBalanceSearch" type="search" value="'+escapeHTML(host.dataset.search||"")+'" placeholder="Cari nama atau ID Employee..." aria-label="Cari kuota karyawan"></div><div class="table-wrap leave-balance-table-wrap"><table class="leave-balance-table"><thead><tr><th>Nama Karyawan</th><th>ID Employee</th><th>Sisa Kuota</th><th>Disetujui</th><th>Menunggu</th><th>Kelayakan</th></tr></thead><tbody>'+ (filtered.length?filtered.map(b=>'<tr><td><strong>'+escapeHTML(b.name||"—")+'</strong><small>'+escapeHTML(b.department||"")+'</small></td><td>'+escapeHTML(b.nik||"—")+'</td><td><div class="leave-table-quota"><strong>'+b.remaining+' / '+b.quota+' hari</strong><div class="leave-progress leave-progress-compact" role="progressbar" aria-label="Sisa kuota cuti '+escapeHTML(b.name||"karyawan")+'" aria-valuemin="0" aria-valuemax="'+Math.max(0,Number(b.quota)||0)+'" aria-valuenow="'+Math.max(0,Number(b.remaining)||0)+'"><i style="--leave-progress:'+Math.max(0,Math.min(100,b.quota?(b.remaining/b.quota*100):0))+'%"></i></div></div></td><td>'+b.approved+' hari</td><td>'+b.pending+' hari</td><td><span class="leave-eligibility-badge '+(b.eligible?"eligible":"not-eligible")+'">'+(b.eligible?"Memenuhi syarat":"Belum memenuhi")+'</span></td></tr>').join(""):'<tr><td colspan="6">Tidak ada karyawan yang cocok dengan pencarian.</td></tr>')+'</tbody></table></div>';
      $("leaveBalanceSearch").addEventListener("input",e=>{host.dataset.search=e.target.value;renderBalances();const input=$("leaveBalanceSearch");input.focus();input.setSelectionRange(input.value.length,input.value.length);});
      return;
    }
    const list=balances.slice(0,1);
    $("leaveBalanceCards").className="leave-balance-grid";
    $("leaveBalanceCards").innerHTML=list.length?list.map(b=>'<article class="stat-card leave-balance-card"><div class="stat-label">Kuota Cuti Tahunan</div><div class="stat-value">'+b.remaining+' <small>/ '+b.quota+' hari</small></div><div class="stat-foot">Disetujui '+b.approved+' hari · Menunggu '+b.pending+' hari</div><div class="leave-progress" role="progressbar" aria-label="Kuota cuti yang telah digunakan" aria-valuemin="0" aria-valuemax="'+Math.max(0,Number(b.quota)||0)+'" aria-valuenow="'+Math.max(0,Number(b.approved)||0)+'"><i style="--leave-progress:'+Math.max(0,Math.min(100,b.quota?(b.approved/b.quota*100):0))+'%"></i></div><div class="leave-progress-caption"><span>'+Math.max(0,Number(b.approved)||0)+' dari '+Math.max(0,Number(b.quota)||0)+' hari digunakan</span><strong>'+Math.max(0,Number(b.remaining)||0)+' hari tersisa</strong></div><div class="leave-eligibility">'+(b.eligible?"Memenuhi masa kerja lebih dari 1 tahun":"Belum memenuhi masa kerja lebih dari 1 tahun")+'</div></article>').join(""):'<div class="notice">Data karyawan belum terhubung dengan akun Anda. Hubungi Admin/HR.</div>';
    const button=$("leaveForm").querySelector('button[type="submit"]');
    button.disabled=!list.length||!list[0].eligible;
    if(!list.length)$("leaveFormMessage").textContent="Data karyawan belum terhubung dengan akun. Hubungi Admin/HR.";
    else if(!list[0].eligible)$("leaveFormMessage").textContent="Anda belum memenuhi masa kerja lebih dari 1 tahun untuk cuti tahunan.";
    else if(!button.disabled&&$("leaveFormMessage").dataset.kind==="eligibility"){
      $("leaveFormMessage").textContent="";
      delete $("leaveFormMessage").dataset.kind;
    }
    if(!list.length||!list[0].eligible)$("leaveFormMessage").dataset.kind="eligibility";
  }
  function renderRequests(){
    $("leaveRows").innerHTML=requests.length?requests.map(r=>'<tr><td><strong>'+escapeHTML(r.name||"")+'</strong><small class="leave-sub">ID Employee: '+escapeHTML(r.nik||"")+'</small></td><td>'+dateLabel(r.startDate)+' – '+dateLabel(r.endDate)+'</td><td>'+r.days+' hari</td><td>'+escapeHTML(r.reason)+'</td><td><span class="leave-status leave-'+r.status+'">'+statusLabel(r.status)+'</span></td><td>'+escapeHTML(r.decisionNote||"—")+'</td><td class="leave-action-col">'+(manager()&&r.status==="pending"?'<div class="leave-actions"><button class="btn btn-primary btn-small" data-leave-action="approved" data-id="'+r.id+'">Setujui</button><button class="btn btn-light btn-small" data-leave-action="rejected" data-id="'+r.id+'">Tolak</button></div>':"—")+'</td></tr>').join(""):'<tr><td colspan="7">Belum ada pengajuan cuti pada tahun ini.</td></tr>';
    document.querySelectorAll(".leave-action-col").forEach(el=>el.hidden=!manager());
  }
  $("leaveForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const form=$("leaveForm"),button=form.querySelector('button[type="submit"]'),message=$("leaveFormMessage");
    const payload={startDate:$("leaveStart").value,endDate:$("leaveEnd").value,reason:$("leaveReason").value.trim()};
    if(!payload.startDate||!payload.endDate||!payload.reason){
      message.textContent="Lengkapi tanggal mulai, tanggal selesai, dan alasan cuti.";
      return;
    }
    if(payload.endDate<payload.startDate){
      message.textContent="Tanggal selesai tidak boleh lebih awal dari tanggal mulai.";
      return;
    }
    if(manager()){
      payload.employeeId=Number($("leaveEmployee").value);
      if(!payload.employeeId){message.textContent="Pilih karyawan yang mengajukan cuti.";return;}
    }else if(!balances.length){
      message.textContent="Data karyawan belum terhubung dengan akun Anda. Hubungi Admin/HR.";
      return;
    }
    button.disabled=true;
    button.textContent="Mengirim...";
    message.textContent="Mengirim pengajuan cuti...";
    message.dataset.kind="sending";
    try{
      const result=await apiRequest("/api/leave-requests",{method:"POST",body:JSON.stringify(payload)});
      message.textContent=(result.message||"Pengajuan cuti berhasil dikirim.")+" ("+result.days+" hari kerja).";
      message.dataset.kind="success";
      $("leaveReason").value="";
      await loadLeave();
      showToast("Pengajuan cuti berhasil dikirim.");
    }catch(err){
      message.textContent=err.message||"Pengajuan gagal dikirim. Silakan coba kembali.";
      message.dataset.kind="error";
    }finally{
      button.textContent="Kirim Pengajuan";
      const list=manager()?balances:balances.slice(0,1);
      button.disabled=!manager()&&(!list.length||!list[0].eligible);
    }
  });
  $("leaveRows").addEventListener("click",async e=>{
    const b=e.target.closest("[data-leave-action]");if(!b)return;
    const decisionNote=prompt(b.dataset.leaveAction==="approved"?"Catatan persetujuan (opsional):":"Alasan penolakan:");
    if(decisionNote===null)return;
    if(b.dataset.leaveAction==="rejected"&&!decisionNote.trim()){showToast("Alasan penolakan wajib diisi.");return;}
    b.disabled=true;
    try{
      const result=await apiRequest("/api/leave-requests/"+encodeURIComponent(b.dataset.id),{method:"PUT",body:JSON.stringify({status:b.dataset.leaveAction,decisionNote})});
      showToast(result.message);await loadLeave();
    }catch(err){showToast(err.message||"Gagal memproses pengajuan.");b.disabled=false;}
  });
  $("leaveYear").addEventListener("change",()=>loadLeave().catch(e=>{
    $("leaveFormMessage").textContent=e.message||"Gagal memuat data cuti.";
    showToast(e.message||"Gagal memuat cuti.");
  }));
  $("leaveForm").querySelectorAll("input,textarea,select").forEach(field=>{
    field.addEventListener("invalid",()=>{
      $("leaveFormMessage").textContent="Mohon lengkapi seluruh kolom yang wajib diisi.";
    });
  });
  const observer=setInterval(()=>{
    if(currentUser&&employees.length){
      prepareLeave();
      clearInterval(observer);
    }
  },400);
})();