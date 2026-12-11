(function(){
  const $ = id => document.getElementById(id);
  let records = [];
  const isManager = () => currentUser && ['admin','hr'].includes(currentUser.role);
  const localISODate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const monthValue = () => $('attendanceMonth').value || localISODate().slice(0,7);
  const periodMode = () => $('attendancePeriodMode')?.value || 'month';
  function selectedRange(){
    if(periodMode()==='week'){
      const raw=$('attendanceWeek').value||localISODate();
      const d=new Date(raw+'T00:00:00Z'),day=d.getUTCDay()||7;
      d.setUTCDate(d.getUTCDate()-day+1);
      const start=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);
      return {start,end:d.toISOString().slice(0,10),label:'Minggu '+new Date(start+'T00:00:00Z').toLocaleDateString('id-ID')+' – '+new Date(d.toISOString().slice(0,10)+'T00:00:00Z').toLocaleDateString('id-ID')};
    }
    const month=monthValue(),start=month+'-01',d=new Date(start+'T00:00:00Z');
    d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);
    return {start,end:d.toISOString().slice(0,10),label:new Date(start+'T00:00:00Z').toLocaleDateString('id-ID',{month:'long',year:'numeric'})};
  }
  function updateAttendanceTodayLabel(){
    const label=$('attendanceTodayLabel');
    if(!label) return;
    label.textContent=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
  }
  updateAttendanceTodayLabel();
  const originalShowPage = window.showPage;
  window.showPage = function(page){ originalShowPage(page); if(page==='attendance'){ $('pageTitle').textContent='Absensi'; updateAttendanceTodayLabel(); prepareForm(); loadAttendance().catch(e=>showToast(e.message||'Gagal memuat absensi.')); } };
  function prepareForm(){
    if(!isManager() || !$('attendanceEmployee') || !$('attendanceDepartment') || !$('attendanceDate')) return;
    $('attendanceEmployee').innerHTML='<option value="">Pilih karyawan</option>'+employees.map(e=>'<option value="'+escapeHTML(e.id)+'">'+escapeHTML(e.name)+' — '+escapeHTML(e.nik)+'</option>').join('');
    const deps=[...new Set(employees.map(e=>String(e.department||'').trim()).filter(Boolean))].sort();
    $('attendanceDepartment').innerHTML='<option value="">Semua Departemen</option>'+deps.map(d=>'<option value="'+escapeHTML(d)+'">'+escapeHTML(d)+'</option>').join('');
    if(!$('attendanceDate').value)$('attendanceDate').value=localISODate();
  }
  async function loadAttendance(){
    $('attendanceRows').innerHTML='<tr><td colspan="9">Memuat data...</td></tr>';
    const range=selectedRange();
    const result=await apiRequest('/api/attendance?from='+encodeURIComponent(range.start)+'&to='+encodeURIComponent(range.end),{method:'GET'});
    records=Array.isArray(result.attendance)?result.attendance:[];
    renderUserHistory();
    updateCameraPunchState();
    if(!isManager()) return;
    $('attendancePeriodLabel').textContent=range.label;
    prepareForm(); renderAttendance();
  }
  function filtered(){
    const q=$('attendanceSearch').value.trim().toLowerCase(),dep=$('attendanceDepartment').value;
    return records.filter(r=>(!dep||r.department===dep)&&(!q||String(r.name||'').toLowerCase().includes(q)||String(r.nik||'').toLowerCase().includes(q)));
  }
  function renderAttendance(){
    const list=filtered();
    $('attendanceTotal').textContent=list.length;
    $('attendancePresent').textContent=list.filter(r=>r.status==='Hadir').length;
    $('attendancePermit').textContent=list.filter(r=>r.status==='Izin').length;
    $('attendanceSick').textContent=list.filter(r=>r.status==='Sakit').length;
    $('attendanceAbsent').textContent=list.filter(r=>r.status==='Alpha').length;
    $('attendanceRows').innerHTML=list.length?list.map(r=>{const date=new Date(r.attendanceDate+'T00:00:00').toLocaleDateString('id-ID');return '<tr><td>'+date+'</td><td>'+escapeHTML(r.nik)+'</td><td>'+escapeHTML(r.name)+'</td><td>'+escapeHTML(r.department||'—')+'</td><td><span class="attendance-status status-'+r.status.toLowerCase()+'">'+r.status+'</span></td><td>'+escapeHTML(r.checkIn||'—')+'</td><td>'+escapeHTML(r.checkOut||'—')+'</td><td>'+escapeHTML(r.notes||'—')+'<div class="attendance-photo-links">'+(r.hasCheckInPhoto?'<a href="/api/attendance/'+r.id+'/photo/check-in" target="_blank" rel="noopener">Foto masuk</a>':'')+(r.hasCheckOutPhoto?' <a href="/api/attendance/'+r.id+'/photo/check-out" target="_blank" rel="noopener">Foto pulang</a>':'')+'</div></td><td class="attendance-manage-col">'+(isManager()?'<button class="btn btn-light btn-small" data-attendance-edit="'+r.employeeId+'" data-date="'+r.attendanceDate+'">Edit</button>':'—')+'</td></tr>';}).join(''):'<tr><td colspan="9">Belum ada catatan absensi untuk periode/filter ini.</td></tr>';
    $('attendanceEntry').hidden=!isManager();$('attendanceAdminActions').hidden=false;
    document.querySelectorAll('.attendance-manage-col').forEach(el=>el.hidden=!isManager());
  }
  if($('attendanceForm')) $('attendanceForm').addEventListener('submit',async ev=>{
    ev.preventDefault();if(!isManager())return;
    $('attendanceFormMessage').textContent='Menyimpan...';
    const payload={employeeId:Number($('attendanceEmployee').value),date:$('attendanceDate').value,status:$('attendanceStatus').value,checkIn:$('attendanceCheckIn').value,checkOut:$('attendanceCheckOut').value,notes:$('attendanceNotes').value};
    try{const result=await apiRequest('/api/attendance',{method:'POST',body:JSON.stringify(payload)});$('attendanceFormMessage').textContent=result.message||'Absensi tersimpan.';await loadAttendance();$('attendanceEmployee').value='';$('attendanceDate').value=localISODate();$('attendanceCheckIn').value='';$('attendanceCheckOut').value='';$('attendanceNotes').value='';showToast('Absensi berhasil disimpan.');}
    catch(error){$('attendanceFormMessage').textContent=error.message||'Gagal menyimpan absensi.';}
  });
  $('attendanceRows').addEventListener('click',ev=>{const b=ev.target.closest('[data-attendance-edit]');if(!b)return;const r=records.find(x=>String(x.employeeId)===b.dataset.attendanceEdit&&x.attendanceDate===b.dataset.date);if(!r)return;$('attendanceEmployee').value=r.employeeId;$('attendanceDate').value=r.attendanceDate;$('attendanceStatus').value=r.status;$('attendanceCheckIn').value=r.checkIn||'';$('attendanceCheckOut').value=r.checkOut||'';$('attendanceNotes').value=r.notes||'';$('attendanceFormMessage').textContent='Mode edit: '+r.name+' — '+r.attendanceDate;window.scrollTo({top:$('attendanceEntry').offsetTop,behavior:'smooth'});});
  $('attendanceRefresh').addEventListener('click',()=>loadAttendance().catch(e=>showToast(e.message)));
  $('attendanceMonth').addEventListener('change',()=>loadAttendance().catch(e=>showToast(e.message)));
  $('attendanceWeek').addEventListener('change',()=>loadAttendance().catch(e=>showToast(e.message)));
  $('attendancePeriodMode').addEventListener('change',()=>{
    const weekly=periodMode()==='week';
    $('attendanceMonthWrap').hidden=weekly;$('attendanceWeekWrap').hidden=!weekly;
    loadAttendance().catch(e=>showToast(e.message));
  });
  $('attendanceSearch').addEventListener('input',renderAttendance);$('attendanceDepartment').addEventListener('change',renderAttendance);
  if($('attendanceReset')) $('attendanceReset').addEventListener('click',()=>{setTimeout(()=>{$('attendanceDate').value=localISODate();$('attendanceFormMessage').textContent='';},0);});
  $('attendanceExport').addEventListener('click',()=>{
    const list=filtered(),range=selectedRange(),period=periodMode()==='week'?'Mingguan':'Bulanan';
    if(!window.XLSX){showToast('Library Excel belum termuat. Periksa koneksi internet lalu coba lagi.');return;}
    const visibleEmployees=employees.filter(e=>(isManager()||String(e.name).toLowerCase()===String(currentUser.fullName||'').toLowerCase())&&(!$('attendanceDepartment').value||e.department===$('attendanceDepartment').value)&&(! $('attendanceSearch').value.trim()||String(e.name).toLowerCase().includes($('attendanceSearch').value.trim().toLowerCase())||String(e.nik).toLowerCase().includes($('attendanceSearch').value.trim().toLowerCase())));
    // Kalender kerja nasional Indonesia 2026 (SKB 3 Menteri).
    // Cuti bersama diasumsikan sebagai hari nonkerja; perusahaan swasta dapat menetapkan kebijakan berbeda.
    const nonWorkingDates2026 = new Set([
      '2026-01-01','2026-01-16','2026-02-16','2026-02-17',
      '2026-03-18','2026-03-19','2026-03-20','2026-03-21','2026-03-22','2026-03-23','2026-03-24',
      '2026-04-03','2026-04-05','2026-05-01','2026-05-14','2026-05-15','2026-05-27','2026-05-28','2026-05-31',
      '2026-06-01','2026-06-16','2026-08-17','2026-08-25','2026-12-24','2026-12-25'
    ]);
    const isWorkingDay = iso => {
      const d=new Date(iso+'T00:00:00Z'),day=d.getUTCDay();
      return day!==0&&day!==6&&!(iso.startsWith('2026-')&&nonWorkingDates2026.has(iso));
    };
    const normalizeJoinDate = value => {
      const raw=String(value||'').trim();
      if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
      const m=raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):'';
    };
    const byEmployee=new Map(visibleEmployees.map(e=>[String(e.id),{nik:e.nik,name:e.name,department:e.department||'',joinDate:e.joinDate||'',Hadir:0,Izin:0,Sakit:0,Cuti:0,Alpha:0,total:0,expected:0,recordedWorkdays:0}]));
    list.forEach(r=>{
      if(!byEmployee.has(String(r.employeeId)))byEmployee.set(String(r.employeeId),{nik:r.nik,name:r.name,department:r.department||'',joinDate:'',Hadir:0,Izin:0,Sakit:0,Cuti:0,Alpha:0,total:0,expected:0,recordedWorkdays:0});
      const x=byEmployee.get(String(r.employeeId));
      if(isWorkingDay(r.attendanceDate)){x[r.status]=(x[r.status]||0)+1;x.total++;x.recordedWorkdays++;}
    });
    const summary=[...byEmployee.values()].map(x=>{
      const joined=normalizeJoinDate(x.joinDate);
      const first=joined&&joined>range.start?joined:range.start;
      for(let d=new Date(first+'T00:00:00Z'),last=new Date(range.end+'T00:00:00Z');d<=last;d.setUTCDate(d.getUTCDate()+1)){
        if(isWorkingDay(d.toISOString().slice(0,10)))x.expected++;
      }
      x.Alpha+=Math.max(0,x.expected-x.recordedWorkdays);
      return {'ID Employee':x.nik,'Nama Karyawan':x.name,'Departemen':x.department,'Hari Kerja Efektif':x.expected,'Hadir':x.Hadir,'Izin':x.Izin,'Sakit':x.Sakit,'Cuti':x.Cuti,'Alpha':x.Alpha,'Total Catatan':x.total,'Persentase Hadir':x.expected?Math.round(x.Hadir/x.expected*10000)/100+'%':'0%'};
    });
    const detail=list.map(r=>({'Tanggal':r.attendanceDate,'ID Employee':r.nik,'Nama Karyawan':r.name,'Departemen':r.department||'','Status':r.status,'Jam Masuk':r.checkIn||'','Jam Pulang':r.checkOut||'','Keterangan':r.notes||''}));
    const wb=XLSX.utils.book_new();
    const ws1=XLSX.utils.json_to_sheet(summary);ws1['!cols']=[{wch:18},{wch:28},{wch:22},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10},{wch:16},{wch:20}];
    const ws2=XLSX.utils.json_to_sheet(detail);ws2['!cols']=[{wch:14},{wch:18},{wch:28},{wch:22},{wch:12},{wch:12},{wch:12},{wch:32}];
    XLSX.utils.book_append_sheet(wb,ws1,'Ringkasan');XLSX.utils.book_append_sheet(wb,ws2,'Detail Absensi');
    XLSX.writeFile(wb,'Rekap_Absensi_'+period+'_'+range.start+'_sd_'+range.end+'.xlsx');
  });
  const originalInit=window.initializeApplication;
  if(typeof originalInit==='function'){const wrapped=window.initializeApplication;}

  let cameraStream=null,capturedPhoto="";
  function stopCamera(){
    if(cameraStream)cameraStream.getTracks().forEach(track=>track.stop());
    cameraStream=null;
    const video=$('attendanceVideo');if(video){video.srcObject=null;video.hidden=true;}
  }
  async function startCamera(){
    if(!navigator.mediaDevices?.getUserMedia){showToast('Browser tidak mendukung kamera. Gunakan browser terbaru melalui HTTPS.');return;}
    try{
      stopCamera();
      cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:960}}});
      const video=$('attendanceVideo');video.srcObject=cameraStream;video.hidden=false;
      $('attendanceCameraPlaceholder').hidden=true;$('attendanceCapturedPreview').hidden=true;
      $('captureAttendancePhoto').disabled=false;$('startAttendanceCamera').textContent='Aktifkan Ulang Kamera';
      capturedPhoto='';updateCameraPunchState();
    }catch(error){showToast(error.name==='NotAllowedError'?'Izin kamera ditolak. Aktifkan izin kamera pada browser.':'Kamera tidak dapat diakses: '+error.message);}
  }
  function capturePhoto(){
    const video=$('attendanceVideo');if(!cameraStream||!video.videoWidth){showToast('Aktifkan kamera terlebih dahulu.');return;}
    const canvas=$('attendanceCaptureCanvas'),ctx=canvas.getContext('2d');
    const targetBytes=120*1024;
    let scale=Math.min(1,480/video.videoWidth),photo='',estimatedBytes=Infinity;
    const qualities=[0.50,0.40,0.30,0.22];
    // Prioritaskan ukuran file kecil: resolusi maksimum 480 px dan kualitas JPEG diturunkan bertahap.
    for(let attempt=0;attempt<12;attempt++){
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      for(const quality of qualities){
        photo=canvas.toDataURL('image/jpeg',quality);
        estimatedBytes=Math.ceil((photo.length-'data:image/jpeg;base64,'.length)*3/4);
        if(estimatedBytes<=targetBytes)break;
      }
      if(estimatedBytes<=targetBytes)break;
      scale*=0.70;
    }
    if(!photo||estimatedBytes>180*1024){
      showToast('Foto belum berhasil dikompres hingga ukuran aman. Coba ambil ulang dengan pencahayaan yang cukup.');
      return;
    }
    capturedPhoto=photo;
    $('attendanceCapturedPreview').src=capturedPhoto;$('attendanceCapturedPreview').hidden=false;
    $('captureAttendancePhoto').disabled=true;$('retakeAttendancePhoto').hidden=false;stopCamera();updateCameraPunchState();
    showToast('Foto siap diunggah: '+Math.round(estimatedBytes/1024)+' KB.');
  }
  function updateCameraPunchState(){
    if(!$('submitCheckIn'))return;
    const today=records.find(r=>r.attendanceDate===localISODate()&&String(r.name||'').trim().toLocaleLowerCase('id-ID')===String(currentUser?.fullName||'').trim().toLocaleLowerCase('id-ID')),checkedIn=Boolean(today?.checkIn),checkedOut=Boolean(today?.checkOut);
    $('submitCheckIn').disabled=!capturedPhoto||checkedIn;
    $('submitCheckOut').disabled=!capturedPhoto||!checkedIn||checkedOut;
    $('attendancePunchMessage').textContent=checkedOut?'Absensi hari ini sudah lengkap.':checkedIn?'Check-in tercatat pukul '+today.checkIn+'. Ambil foto baru untuk check-out.':'Ambil foto melalui kamera untuk melakukan check-in.';
  }
  function renderUserHistory(){
    const target=$('userAttendanceRows');if(!target)return;
    const ownRecords=records.filter(r=>String(r.name||'').trim().toLocaleLowerCase('id-ID')===String(currentUser?.fullName||'').trim().toLocaleLowerCase('id-ID'));
    target.innerHTML=ownRecords.length?ownRecords.map(r=>'<tr><td>'+new Date(r.attendanceDate+'T00:00:00').toLocaleDateString('id-ID')+'</td><td><span class="attendance-status status-hadir">Hadir</span></td><td>'+escapeHTML(r.checkIn||'—')+'</td><td>'+escapeHTML(r.checkOut||'—')+'</td><td>'+(r.hasCheckInPhoto?'<a href="/api/attendance/'+r.id+'/photo/check-in" target="_blank" rel="noopener">Foto masuk</a>':'—')+(r.hasCheckOutPhoto?' · <a href="/api/attendance/'+r.id+'/photo/check-out" target="_blank" rel="noopener">Foto pulang</a>':'')+'</td></tr>').join(''):'<tr><td colspan="5">Belum ada absensi pada bulan ini.</td></tr>';
  }
  async function punch(action){
    if(!capturedPhoto){showToast('Ambil foto dari kamera terlebih dahulu.');return;}
    const button=$(action==='check-in'?'submitCheckIn':'submitCheckOut');button.disabled=true;button.textContent='Menyimpan...';
    try{
      const result=await apiRequest('/api/attendance/punch',{method:'POST',body:JSON.stringify({action,photo:capturedPhoto})});
      capturedPhoto='';$('attendanceCapturedPreview').removeAttribute('src');$('attendanceCapturedPreview').hidden=true;
      $('retakeAttendancePhoto').hidden=true;$('captureAttendancePhoto').disabled=true;$('attendanceCameraPlaceholder').hidden=false;
      $('attendanceCameraPlaceholder').innerHTML='<span>✓</span><strong>Foto berhasil disimpan</strong><small>Aktifkan kamera kembali untuk absensi berikutnya.</small>';
      $('attendancePunchMessage').textContent=result.message+' · '+new Date(result.date+'T'+result.time+':00+07:00').toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';
      await loadAttendance();showToast(result.message);
    }catch(error){showToast(error.message||'Gagal menyimpan absensi.');}
    finally{button.textContent=action==='check-in'?'Check-in':'Check-out';updateCameraPunchState();}
  }
  if($('startAttendanceCamera'))$('startAttendanceCamera').addEventListener('click',startCamera);
  if($('captureAttendancePhoto'))$('captureAttendancePhoto').addEventListener('click',capturePhoto);
  if($('retakeAttendancePhoto'))$('retakeAttendancePhoto').addEventListener('click',()=>{capturedPhoto='';$('attendanceCapturedPreview').hidden=true;$('retakeAttendancePhoto').hidden=true;startCamera();});
  if($('submitCheckIn'))$('submitCheckIn').addEventListener('click',()=>punch('check-in'));
  if($('submitCheckOut'))$('submitCheckOut').addEventListener('click',()=>punch('check-out'));
  window.addEventListener('pagehide',stopCamera);

  const observer=setInterval(()=>{if(currentUser&&employees.length){prepareForm();clearInterval(observer);}},500);
})();