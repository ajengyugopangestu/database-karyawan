/* PeopleDesk: Departemen, Kalender, Laporan, Profil, Pengaturan */
(function(){
  const $ = id => document.getElementById(id);
  const originalShowPage = window.showPage;
  window.showPage = function(page){ originalShowPage(page); if(page==="departments") renderDepartments(); if(page==="calendar") renderCalendar(); if(page==="reports") renderReports(); if(page==="profile") renderProfile(); if(page==="settings") renderSettings(); };
  function countBy(key){ const map=new Map(); employees.forEach(e=>{const v=String(e[key]||"Belum diisi").trim();map.set(v,(map.get(v)||0)+1);});return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],"id")); }
  function renderDepartments(){
    const deps=countBy("department"), pos=new Map();
    employees.forEach(e=>{const p=String(e.position||"Belum diisi").trim(),d=String(e.department||"Belum diisi").trim(),k=p+"|||"+d;pos.set(k,(pos.get(k)||0)+1);});
    $("departmentTable").innerHTML=deps.length?deps.map(x=>"<tr><td>"+escapeHTML(x[0])+"</td><td>"+x[1]+"</td></tr>").join(""):"<tr><td colspan=2>Belum ada data.</td></tr>";
    $("positionTable").innerHTML=pos.size?[...pos.entries()].sort().map(x=>{const p=x[0].split("|||");return "<tr><td>"+escapeHTML(p[0])+"</td><td>"+escapeHTML(p[1])+"</td><td>"+x[1]+"</td></tr>";}).join(""):"<tr><td colspan=3>Belum ada data.</td></tr>";
  }
  const holidayCalendarData={
    2025:{
      national:[
        ["2025-01-01","Tahun Baru 2025 Masehi"],["2025-01-27","Isra Mikraj Nabi Muhammad S.A.W."],
        ["2025-01-29","Tahun Baru Imlek 2576 Kongzili"],["2025-03-29","Hari Suci Nyepi (Tahun Baru Saka 1947)"],
        ["2025-03-31","Hari Raya Idul Fitri 1446 Hijriah"],["2025-04-01","Hari Raya Idul Fitri 1446 Hijriah"],
        ["2025-04-18","Wafat Yesus Kristus"],["2025-04-20","Kebangkitan Yesus Kristus (Paskah)"],
        ["2025-05-01","Hari Buruh Internasional"],["2025-05-12","Hari Raya Waisak 2569 BE"],
        ["2025-05-29","Kenaikan Yesus Kristus"],["2025-06-01","Hari Lahir Pancasila"],
        ["2025-06-06","Hari Raya Idul Adha 1446 Hijriah"],["2025-06-27","1 Muharam Tahun Baru Islam 1447 Hijriah"],
        ["2025-08-17","Proklamasi Kemerdekaan Republik Indonesia"],["2025-09-05","Maulid Nabi Muhammad S.A.W."],
        ["2025-12-25","Kelahiran Yesus Kristus"]
      ],
      collective:[
        ["2025-01-28","Cuti Bersama Tahun Baru Imlek 2576 Kongzili"],["2025-03-28","Cuti Bersama Hari Suci Nyepi"],
        ["2025-04-02","Cuti Bersama Idul Fitri 1446 Hijriah"],["2025-04-03","Cuti Bersama Idul Fitri 1446 Hijriah"],
        ["2025-04-04","Cuti Bersama Idul Fitri 1446 Hijriah"],["2025-04-07","Cuti Bersama Idul Fitri 1446 Hijriah"],
        ["2025-05-13","Cuti Bersama Hari Raya Waisak 2569 BE"],["2025-05-30","Cuti Bersama Kenaikan Yesus Kristus"],
        ["2025-06-09","Cuti Bersama Hari Raya Idul Adha 1446 Hijriah"],["2025-08-18","Cuti Bersama HUT ke-80 Kemerdekaan Republik Indonesia"],
        ["2025-12-26","Cuti Bersama Kelahiran Yesus Kristus"]
      ]
    },

    2026:{
      national:[
        ["2026-01-01","Tahun Baru 2026 Masehi"],["2026-01-16","Isra Mikraj Nabi Muhammad S.A.W."],
        ["2026-02-17","Tahun Baru Imlek 2577 Kongzili"],["2026-03-19","Hari Suci Nyepi (Tahun Baru Saka 1948)"],
        ["2026-03-21","Hari Raya Idul Fitri 1447 Hijriah"],["2026-03-22","Hari Raya Idul Fitri 1447 Hijriah"],
        ["2026-04-03","Wafat Yesus Kristus"],["2026-04-05","Kebangkitan Yesus Kristus (Paskah)"],
        ["2026-05-01","Hari Buruh Internasional"],["2026-05-14","Kenaikan Yesus Kristus"],
        ["2026-05-27","Hari Raya Idul Adha 1447 Hijriah"],["2026-05-31","Hari Raya Waisak 2570 BE"],
        ["2026-06-01","Hari Lahir Pancasila"],["2026-06-16","1 Muharam Tahun Baru Islam 1448 H"],
        ["2026-08-17","Proklamasi Kemerdekaan Republik Indonesia"],["2026-08-25","Maulid Nabi Muhammad S.A.W."],
        ["2026-12-25","Kelahiran Yesus Kristus"]
      ],
      collective:[
        ["2026-02-16","Cuti Bersama Tahun Baru Imlek 2577 Kongzili"],["2026-03-18","Cuti Bersama Hari Suci Nyepi"],
        ["2026-03-20","Cuti Bersama Idul Fitri 1447 Hijriah"],["2026-03-23","Cuti Bersama Idul Fitri 1447 Hijriah"],
        ["2026-03-24","Cuti Bersama Idul Fitri 1447 Hijriah"],["2026-05-15","Cuti Bersama Kenaikan Yesus Kristus"],
        ["2026-05-28","Cuti Bersama Idul Adha 1447 Hijriah"],["2026-12-24","Cuti Bersama Kelahiran Yesus Kristus"]
      ]
    },
    2027:{
      national:[
        ["2027-01-01","Tahun Baru 2027 Masehi"],["2027-01-05","Isra Mikraj Nabi Muhammad S.A.W. 1448 Hijriah"],
        ["2027-02-06","Tahun Baru Imlek 2578 Kongzili"],["2027-03-08","Hari Suci Nyepi (Tahun Baru Saka 1949)"],
        ["2027-03-10","Hari Raya Idul Fitri 1448 Hijriah"],["2027-03-11","Hari Raya Idul Fitri 1448 Hijriah"],
        ["2027-03-26","Wafat Yesus Kristus"],["2027-03-28","Kebangkitan Yesus Kristus (Paskah)"],
        ["2027-05-01","Hari Buruh Internasional"],["2027-05-06","Kenaikan Yesus Kristus"],
        ["2027-05-17","Hari Raya Idul Adha 1448 Hijriah"],["2027-05-20","Hari Raya Waisak 2571 BE"],
        ["2027-06-01","Hari Lahir Pancasila"],["2027-06-06","1 Muharam Tahun Baru Islam 1449 Hijriah"],
        ["2027-08-15","Maulid Nabi Muhammad S.A.W."],["2027-08-17","Proklamasi Kemerdekaan Republik Indonesia"],
        ["2027-12-25","Kelahiran Yesus Kristus"],["2027-12-26","Isra Mikraj Nabi Muhammad S.A.W. 1449 Hijriah"]
      ],
      collective:[
        ["2027-02-05","Cuti Bersama Tahun Baru Imlek 2578 Kongzili"],["2027-03-09","Cuti Bersama Hari Raya Idul Fitri 1448 Hijriah"],
        ["2027-03-12","Cuti Bersama Hari Raya Idul Fitri 1448 Hijriah"],["2027-03-15","Cuti Bersama Hari Raya Idul Fitri 1448 Hijriah"],
        ["2027-03-25","Cuti Bersama Wafat Yesus Kristus"],["2027-05-18","Cuti Bersama Hari Raya Idul Adha 1448 Hijriah"],
        ["2027-05-19","Cuti Bersama Hari Raya Waisak 2571 BE"],["2027-12-24","Cuti Bersama Kelahiran Yesus Kristus"]
      ]
    }
  };
  let holidayListYear=new Date().getFullYear()>=2027?2027:2026;
  function renderHolidayLists(){
    const national=$("calendarHolidayNational"),collective=$("calendarHolidayCollective"),data=holidayCalendarData[holidayListYear];
    if(!data)return;
    const row=(item,type)=>{const dt=new Date(item[0]+"T00:00:00");return "<div class=\"holiday-list-item\"><div class=\"holiday-date-block "+type+"\"><strong>"+dt.getDate()+"</strong><small>"+dt.toLocaleDateString("id-ID",{month:"short"}).replace(".","")+"</small></div><div class=\"holiday-list-copy\"><strong>"+escapeHTML(item[1])+"</strong><small>"+dt.toLocaleDateString("id-ID",{weekday:"long"})+"</small></div></div>";};
    national.innerHTML=data.national.map(x=>row(x,"national-date")).join("");
    collective.innerHTML=data.collective.map(x=>row(x,"collective-date")).join("");
    $("calendarHolidayYear").textContent=holidayListYear;
    $("calendarHolidayYearDescription").textContent="Daftar resmi hari libur dan cuti bersama Indonesia tahun "+holidayListYear+".";
    $("calendarNationalCount").textContent=data.national.length+" hari yang ditetapkan pemerintah";
    $("calendarCollectiveCount").textContent=data.collective.length+" hari yang ditetapkan pemerintah";
    $("calendarHolidaySource").textContent="Sumber: SKB 3 Menteri tentang Hari Libur Nasional dan Cuti Bersama Tahun "+holidayListYear+". Pelaksanaan cuti bersama di perusahaan swasta mengikuti kebijakan perusahaan. Geser daftar ke kiri atau kanan untuk berpindah tahun.";
    $("calendarHolidayPrevYear").disabled=!holidayCalendarData[holidayListYear-1];
    $("calendarHolidayNextYear").disabled=!holidayCalendarData[holidayListYear+1];
  }
  function changeHolidayYear(direction){
    const next=holidayListYear+direction;
    if(!holidayCalendarData[next])return;
    holidayListYear=next;renderHolidayLists();
  }
  $("calendarHolidayPrevYear").addEventListener("click",()=>changeHolidayYear(-1));
  $("calendarHolidayNextYear").addEventListener("click",()=>changeHolidayYear(1));
  (function bindHolidayYearSwipe(){
    const area=$("calendarHolidaySwipeArea");let startX=0,startY=0;
    area.addEventListener("touchstart",event=>{if(!event.touches.length)return;startX=event.touches[0].clientX;startY=event.touches[0].clientY;},{passive:true});
    area.addEventListener("touchend",event=>{if(!event.changedTouches.length)return;const dx=event.changedTouches[0].clientX-startX,dy=event.changedTouches[0].clientY-startY;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.25)changeHolidayYear(dx<0?1:-1);},{passive:true});
    let pointerX=null;
    area.addEventListener("pointerdown",event=>{if(event.pointerType==="mouse")pointerX=event.clientX;});
    area.addEventListener("pointerup",event=>{if(pointerX===null)return;const dx=event.clientX-pointerX;pointerX=null;if(Math.abs(dx)>85)changeHolidayYear(dx<0?1:-1);});
  })();
  const calendarDateLabel=value=>new Date(value+"T00:00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const calendarEventsFor=value=>[
    ...Object.values(holidayCalendarData).flatMap(year=>year.national).filter(x=>x[0]===value).map(x=>({type:"national",title:x[1]})),
    ...Object.values(holidayCalendarData).flatMap(year=>year.collective).filter(x=>x[0]===value).map(x=>({type:"collective",title:x[1]}))
  ];
  let cursor=new Date(new Date().getFullYear(),new Date().getMonth(),1);
  function renderCalendar(){
    const y=cursor.getFullYear(),m=cursor.getMonth();
    $("calendarMonthTitle").textContent=cursor.toLocaleDateString("id-ID",{month:"long",year:"numeric"});
    const labels=["Sen","Sel","Rab","Kam","Jum","Sab","Min"];
    let out=labels.map(x=>"<div class=\"calendar-weekday\">"+x+"</div>").join("");
    const offset=(new Date(y,m,1).getDay()+6)%7,total=new Date(y,m+1,0).getDate(),now=new Date();
    for(let i=0;i<offset;i++)out+="<div class=\"calendar-day calendar-empty\" aria-hidden=\"true\"></div>";
    for(let d=1;d<=total;d++){
      const value=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
      const birthdays=employees.filter(e=>{if(!e.birthDate)return false;const p=e.birthDate.split("-").map(Number);return p[1]===m+1&&p[2]===d;});
      const holidays=calendarEventsFor(value),today=now.getFullYear()===y&&now.getMonth()===m&&now.getDate()===d;
      const classes=["calendar-day",today?"today":"",birthdays.length?"has-birthday":"",holidays.some(e=>e.type==="national")?"has-national":"",holidays.some(e=>e.type==="collective")?"has-collective":""].filter(Boolean).join(" ");
      const chips=(holidays.length?holidays.map(e=>"<small class=\"calendar-event-chip "+e.type+"\">"+(e.type==="national"?"Libur":"Cuti")+"</small>").join(""):"")+(birthdays.length?"<small class=\"calendar-birthday-chip\">🎂 "+birthdays.length+" ulang tahun</small>":"");
      out+="<button type=\"button\" class=\""+classes+"\" data-day=\""+d+"\" aria-label=\""+calendarDateLabel(value)+"\"><span class=\"calendar-day-number\">"+d+"</span>"+(chips?"<span class=\"calendar-day-events\">"+chips+"</span>":"")+"</button>";
    }
    const cells=offset+total;for(let i=cells;i%7!==0;i++)out+="<div class=\"calendar-day calendar-empty\" aria-hidden=\"true\"></div>";
    $("birthdayCalendar").innerHTML=out;
    if(!$("calendarHolidayNational").dataset.loaded){renderHolidayLists();$("calendarHolidayNational").dataset.loaded="1";}
    $("calendarSelected").textContent="Pilih tanggal untuk melihat ulang tahun dan informasi hari libur.";
  }
  $("calendarPrev").addEventListener("click",()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()-1,1);renderCalendar();});
  $("calendarNext").addEventListener("click",()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1);renderCalendar();});
  $("calendarToday").addEventListener("click",()=>{const n=new Date();cursor=new Date(n.getFullYear(),n.getMonth(),1);renderCalendar();});
  $("birthdayCalendar").addEventListener("click",ev=>{
    const b=ev.target.closest("[data-day]");if(!b)return;
    const d=Number(b.dataset.day),m=cursor.getMonth(),y=cursor.getFullYear(),value=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
    const list=employees.filter(e=>{if(!e.birthDate)return false;const p=e.birthDate.split("-").map(Number);return p[1]===m+1&&p[2]===d;});
    const events=calendarEventsFor(value),parts=[];
    parts.push("<strong>"+calendarDateLabel(value)+"</strong>");
    if(events.length)parts.push(events.map(e=>"<span class=\"calendar-detail-tag "+e.type+"\">"+(e.type==="national"?"Libur Nasional":"Cuti Bersama")+"</span> "+escapeHTML(e.title)).join("<br>"));
    if(list.length)parts.push("<strong>🎂 Ulang tahun</strong><br>"+list.map(e=>escapeHTML(e.name)+" — "+escapeHTML(e.department||"")).join("<br>"));
    if(!events.length&&!list.length)parts.push("Tidak ada hari libur atau ulang tahun pada tanggal ini.");
    $("calendarSelected").innerHTML=parts.join("<br>");
  });
  function renderReports(){
    $("reportTotal").textContent=employees.length;$("reportPermanent").textContent=employees.filter(e=>e.status==="Tetap").length;$("reportContract").textContent=employees.filter(e=>e.status==="Kontrak").length;$("reportIntern").textContent=employees.filter(e=>e.status==="Magang").length;
    const deps=countBy("department");$("reportDepartmentTable").innerHTML=deps.length?deps.map(x=>{const list=employees.filter(e=>(e.department||"Belum diisi").trim()===x[0]);return "<tr><td>"+escapeHTML(x[0])+"</td><td>"+list.length+"</td><td>"+list.filter(e=>e.status==="Tetap").length+"</td><td>"+list.filter(e=>e.status==="Kontrak").length+"</td><td>"+list.filter(e=>e.status==="Magang").length+"</td></tr>";}).join(""):"<tr><td colspan=5>Belum ada data.</td></tr>";
  }
  $("reportCsv").addEventListener("click",()=>{const rows=[["Departemen","Total","Tetap","Kontrak","Magang"]];countBy("department").forEach(x=>{const a=employees.filter(e=>(e.department||"Belum diisi").trim()===x[0]);rows.push([x[0],a.length,a.filter(e=>e.status==="Tetap").length,a.filter(e=>e.status==="Kontrak").length,a.filter(e=>e.status==="Magang").length]);});const csv=rows.map(r=>r.map(v=>"\""+String(v).replace(/"/g,"\"\"")+"\"").join(",")).join("\r\n");const u=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="laporan_karyawan_"+new Date().toISOString().slice(0,10)+".csv";a.click();URL.revokeObjectURL(u);});
  $("printReport").addEventListener("click",()=>window.print());
  async function renderProfile(){
    if(!currentUser)return;
    $("profileAvatar").textContent=initials(currentUser.fullName||currentUser.username);
    $("profileFullName").textContent=currentUser.fullName||currentUser.username;
    $("profileUsername").textContent="@"+currentUser.username;
    $("profileRole").textContent=String(currentUser.role).toUpperCase();

    const card=$("myEmployeeProfileCard");
    if(!card || currentUser.role!=="user")return;
    $("myEmployeeProfileLoading").hidden=false;
    $("myEmployeeProfileError").textContent="";
    $("myEmployeeProfileFields").innerHTML="";
    try{
      const result=await apiRequest("/api/my-employee",{method:"GET"});
      const e=result.employee||{};
      $("myEmployeeProfileLoading").hidden=true;
      $("myEmployeeProfileInitials").textContent=initials(e.name||currentUser.fullName);
      const photo=$("myEmployeeProfilePhoto");
      photo.hidden=true;
      photo.removeAttribute("src");
      if(e.photoUrl){
        photo.onload=()=>{photo.hidden=false;$("myEmployeeProfileInitials").hidden=true;};
        photo.onerror=()=>{photo.hidden=true;$("myEmployeeProfileInitials").hidden=false;};
        photo.src=e.photoUrl+"?v="+encodeURIComponent(e.updatedAt||e.id||"");
      }
      const date=value=>value?formatDate(value):"—";
      const rows=[
        ["Nama",e.name],["ID Employee",e.nik],["Jenis Kelamin",e.gender],
        ["Tempat, Tanggal Lahir",[e.birthPlace,date(e.birthDate)].filter(Boolean).join(", ")],
        ["Agama",e.religion],["Office",e.office],["Alamat",e.address],
        ["Email",e.email],["No. HP",e.phone],["Pendidikan",e.education],
        ["Departemen",e.department],["Jabatan",e.position],
        ["Tanggal Masuk",date(e.joinDate)],["Status",e.status]
      ];
      $("myEmployeeProfileFields").innerHTML=rows.map(([label,value])=>"<div><dt>"+escapeHTML(label)+"</dt><dd>"+escapeHTML(value||"—")+"</dd></div>").join("");
    }catch(error){
      $("myEmployeeProfileLoading").hidden=true;
      $("myEmployeeProfileError").textContent=error.message||"Data karyawan pribadi tidak dapat dimuat.";
    }
  }
  $("changePasswordForm").addEventListener("submit",async ev=>{ev.preventDefault();$("passwordChangeError").textContent="";const currentPassword=$("currentPassword").value,newPassword=$("newPassword").value;if(newPassword.length<6){$("passwordChangeError").textContent="Password baru minimal 6 karakter.";return;}if(newPassword!==$("confirmPassword").value){$("passwordChangeError").textContent="Konfirmasi password tidak sama.";return;}try{const r=await apiRequest("/api/change-password",{method:"POST",body:JSON.stringify({currentPassword,newPassword})});$("changePasswordForm").reset();showToast(r.message||"Password berhasil diperbarui.");}catch(e){$("passwordChangeError").textContent=e.message||"Gagal mengganti password.";}});
  function renderSettings(){if(currentUser)$("settingsRole").textContent=String(currentUser.role).toUpperCase();}
  $("settingsBirthdayNotify").addEventListener("click",()=>$("enableBirthdayNotifications").click());
})();