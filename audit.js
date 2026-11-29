async function loadAuditLogs() {
 const body=document.getElementById("auditRows"), count=document.getElementById("auditCount"); if(!body)return;
 body.innerHTML='<tr><td colspan="7">Memuat riwayat aktivitas...</td></tr>';
 const query=new URLSearchParams({limit:document.getElementById("auditLimit")?.value||"100",q:document.getElementById("auditSearch")?.value.trim()||""});
 try {
  const result=await apiRequest("/api/audit-logs?"+query.toString(),{method:"GET"}); const logs=result.logs||[];
  const safe=value=>String(value??"—").replace(/[&<>"\']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","\'":"&#39;"}[char]));
  body.innerHTML=logs.length?logs.map(item=>{const raw=String(item.created_at||"");const date=new Date(raw.replace(" ","T")+"Z");const time=!Number.isNaN(date.getTime())?date.toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}):safe(raw);return "<tr><td>"+safe(time)+"</td><td><strong>"+safe(item.full_name||item.username)+"</strong><br><small>"+safe(item.username)+"</small></td><td><span class=\"audit-role\">"+safe((item.role||"").toUpperCase())+"</span></td><td><strong>"+safe(item.action)+"</strong></td><td>"+safe(item.description)+"</td><td>"+safe(item.method)+" "+safe(item.endpoint)+"</td><td>"+safe(item.ip_address||"—")+"</td></tr>";}).join(""):'<tr><td colspan="7" style="text-align:center;padding:28px">Belum ada aktivitas yang tercatat.</td></tr>';
  count.textContent=logs.length+" aktivitas ditampilkan";
 } catch(error) {body.innerHTML='<tr><td colspan="7" style="text-align:center;color:#c44;padding:28px">Gagal memuat data. Periksa akses Admin dan koneksi.</td></tr>';count.textContent="Gagal memuat data";}
}
document.getElementById("auditRefresh")?.addEventListener("click",loadAuditLogs);
document.getElementById("auditApply")?.addEventListener("click",loadAuditLogs);
document.getElementById("auditSearch")?.addEventListener("keydown",event=>{if(event.key==="Enter")loadAuditLogs();});