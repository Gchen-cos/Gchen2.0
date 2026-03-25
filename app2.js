// app2.js - stats panels
function finishEmployeeSelect(){
  const sel=document.getElementById('personSelect');
  sel.innerHTML=state.employees.map(e=>`<option value="${e.id}">${e.name}</option>`).join('');
  if(state.selectedPerson===null&&state.employees.length>0)state.selectedPerson=state.employees[0].id;
  if(state.selectedPerson!==null)sel.value=state.selectedPerson;
}
function renderSpecialDates(){
  const container=document.getElementById('specialDatesList');
  const entries=Object.entries(state.specialDates).filter(([k])=>{const[y,mo]=k.split('-').map(Number);return y===state.year&&mo===state.month+1;}).sort(([a],[b])=>a.localeCompare(b));
  container.innerHTML=entries.map(([ds,cnt])=>{const d=new Date(ds+'T00:00:00');return`<div class="special-date-item"><span>${d.getMonth()+1}月${d.getDate()}日</span><strong>${cnt}人</strong><button class="btn btn-ghost btn-icon" style="font-size:10px;color:var(--accent-red)" data-ds="${ds}" data-action="delSpecial">✕</button></div>`;}).join('');
}
function renderStats(){
  const stats=calcStats(),h=calcHours();
  const vals=Object.values(stats).map(s=>s.work);
  const maxWork=Math.max(...vals,1),minWork=Math.min(...vals);
  let html='';
  state.employees.forEach((emp,idx)=>{
    const bc=getBadgeColor(idx),s=stats[emp.id]||{work:0},hd=h[emp.id]||{total:0};
    const pct=Math.round(s.work/maxWork*100);
    html+=`<div class="stats-row"><div class="stats-name"><div class="stats-badge" style="background:${bc.bg};color:${bc.text}">${idx+1}</div>${emp.name}</div><div style="text-align:right"><div class="stats-count">${s.work}天 <span style="color:var(--accent-cyan)">${hd.total}h</span></div><div class="stats-bar-wrap"><div class="stats-bar" style="width:${pct}%"></div></div></div></div>`;
  });
  const diff=maxWork-minWork;
  html+=`<div class="balance-indicator ${diff<=1?'good':diff<=3?'warn':''}">均衡差值：${diff}天</div>`;
  document.getElementById('statsPanel').innerHTML=html;
}
function renderHoursPanel(){
  if(state.tableMode==='compliance'){
    renderComplianceHoursPanel();
    return;
  }
  const h=calcHours();
  const vals=Object.values(h).map(x=>x.total);
  const maxH=Math.max(...vals,1),minH=Math.min(...vals);
  const sorted=[...state.employees].sort((a,b)=>(h[b.id]?.total||0)-(h[a.id]?.total||0));
  let html='<div class="hours-header"><span>姓名</span><span>工时</span><span>班次</span></div>';
  sorted.forEach((emp,i)=>{
    const idx=state.employees.findIndex(e=>e.id===emp.id);
    const bc=getBadgeColor(idx),hd=h[emp.id]||{total:0,full:0,am:0,pm:0};
    const pct=Math.round(hd.total/maxH*100);
    const det=[hd.full>0?`全天x${hd.full}`:'',hd.am>0?`上午x${hd.am}`:'',hd.pm>0?`下午x${hd.pm}`:''].filter(Boolean).join(' ');
    html+=`<div class="hours-row"><div class="stats-name"><div class="stats-badge" style="background:${bc.bg};color:${bc.text}">${i+1}</div>${emp.name}</div><div class="hours-right"><span class="hours-val">${hd.total}h</span><div class="stats-bar-wrap"><div class="stats-bar" style="width:${pct}%;background:var(--accent-cyan)"></div></div><span class="hours-detail">${det||'—'}</span></div></div>`;
  });
  const diff=maxH-minH;
  html+=`<div class="balance-indicator ${diff<=6?'good':diff<=18?'warn':''}">工时差：${diff}h</div>`;
  const el=document.getElementById('hoursPanel');if(el)el.innerHTML=html;
}
function renderComplianceHoursPanel(){
  const h=calcComplianceHours();
  const target=36; // 6 half-shifts * 6h
  let html='<div class="hours-header"><span>姓名</span><span>工时/目标</span><span>上午/下午</span></div>';
  const sorted=[...state.employees].sort((a,b)=>(h[b.id]?.total||0)-(h[a.id]?.total||0));
  sorted.forEach((emp,i)=>{
    const idx=state.employees.findIndex(e=>e.id===emp.id);
    const bc=getBadgeColor(idx),hd=h[emp.id]||{total:0,am:0,pm:0};
    const ok=hd.total>=target;
    const pct=Math.min(100,Math.round(hd.total/target*100));
    html+=`<div class="hours-row${ok?'':' hours-short'}"><div class="stats-name"><div class="stats-badge" style="background:${bc.bg};color:${bc.text}">${i+1}</div>${emp.name}${ok?'':' ⚠'}</div><div class="hours-right"><span class="hours-val" style="color:${ok?'var(--accent-cyan)':'var(--accent-red)'}">${hd.total}/${target}h</span><div class="stats-bar-wrap"><div class="stats-bar" style="width:${pct}%;background:${ok?'var(--accent-cyan)':'var(--accent-red)'}"></div></div><span class="hours-detail">上午${hd.am} 下午${hd.pm}</span></div></div>`;
  });
  const el=document.getElementById('hoursPanel');if(el)el.innerHTML=html;
}
function renderPartnerStats(){
  const freq=calcPartnerFreq(),rows=[];
  state.employees.forEach(a=>state.employees.forEach(b=>{
    if(a.id<b.id){const f=freq[`${a.id}_${b.id}`]||{total:0,full:0,half:0};rows.push({aid:a.id,bid:b.id,a:a.name,b:b.name,...f});}
  }));
  rows.sort((x,y)=>y.total-x.total);
  const container=document.getElementById('partnerStats');
  if(!rows.length){container.innerHTML='<div style="font-size:11px;color:var(--text-muted)">暂无数据</div>';return;}
  const empOpts=state.employees.map(e=>`<option value="${e.id}"${state.partnerDetailEmp===e.id?' selected':''}>${e.name}</option>`).join('');
  let html=`<div class="partner-controls"><select id="partnerDetailSel" class="form-select" style="font-size:11px"><option value="">全部搭档</option>${empOpts}</select><button class="btn btn-ghost btn-sm" id="exportPartnerBtn" style="font-size:10px">导出</button></div>`;
  if(state.partnerDetailEmp){
    const detail=calcPartnerDetail(state.partnerDetailEmp),emp=getEmpById(state.partnerDetailEmp);
    const drows=Object.entries(detail).map(([id,v])=>({emp:getEmpById(parseInt(id)),...v})).filter(r=>r.emp).sort((a,b)=>b.total-a.total);
    html+=`<div class="partner-detail-title">${emp?.name} 的搭档明细</div><table class="partner-table"><thead><tr><th>同事</th><th>合计</th><th>全天</th><th>半天</th></tr></thead><tbody>${drows.map(r=>`<tr><td>${r.emp.name}</td><td>${r.total}</td><td>${r.full}</td><td>${r.half}</td></tr>`).join('')}</tbody></table>`;
  } else {
    html+=`<table class="partner-table"><thead><tr><th>搭档</th><th>合计</th><th>全天</th><th>半天</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.a}+${r.b}</td><td>${r.total}</td><td>${r.full}</td><td>${r.half}</td></tr>`).join('')}</tbody></table>`;
  }
  container.innerHTML=html;
  const sel=document.getElementById('partnerDetailSel');
  if(sel)sel.addEventListener('change',e=>{state.partnerDetailEmp=e.target.value?parseInt(e.target.value):null;renderPartnerStats();});
  const expBtn=document.getElementById('exportPartnerBtn');
  if(expBtn)expBtn.addEventListener('click',exportPartnerExcel);
}
