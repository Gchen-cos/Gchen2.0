// app3.js - tooltip, modal, renderAll
let tooltipTimeout;
function showTooltip(e,ds,d,inRange){
  clearTimeout(tooltipTimeout);
  const tip=document.getElementById('tooltip'),day=getDayData(ds),stats=calcStats(),h=calcHours();
  const p=ds.split('-').map(Number);
  let html=`<div class="tooltip-title">${p[1]}月${p[2]}日</div>`;
  if(inRange){
    const workers=day.workers.filter(w=>w.isWork);
    if(!workers.length)html+='<div style="color:var(--text-muted)">未排班</div>';
    workers.forEach(w=>{
      const emp=getEmpById(w.id);if(!emp)return;
      const s=stats[w.id]||{work:0},hd=h[w.id]||{total:0},sh=SHIFT_LABEL[w.shift||'full'];
      html+=`<div class="tooltip-row"><span>${emp.name}${w.locked?' 🔒':''} <small>${sh}</small></span><strong>${s.work}天/${hd.total}h</strong></div>`;
    });
  } else {
    html+='<div style="color:var(--text-muted)">排班范围外</div>';
    day.workers.filter(w=>w.locked&&w.isWork).forEach(w=>{const emp=getEmpById(w.id);if(emp)html+=`<div class="tooltip-row"><span>${emp.name} 🔒</span></div>`;});
  }
  tip.innerHTML=html;tip.style.display='block';
  tip.style.left=Math.min(e.clientX+12,window.innerWidth-230)+'px';
  tip.style.top=Math.min(e.clientY+12,window.innerHeight-120)+'px';
}
function hideTooltip(){
  clearTimeout(tooltipTimeout);
  tooltipTimeout=setTimeout(()=>{document.getElementById('tooltip').style.display='none';},80);
}
let cellModalState={};
function openCellModal(ds,d,canEdit){
  if(!canEdit||state.tableMode==='compliance')return;
  const p=ds.split('-').map(Number),dow=new Date(p[0],p[1]-1,p[2]).getDay();
  const req=state.specialDates[ds]!==undefined?state.specialDates[ds]:state.dailyWorkCount;
  document.getElementById('cellModalTitle').textContent=`编辑排班 — ${p[1]}月${p[2]}日（${'日一二三四五六'[dow]}）`;
  const day=getDayData(ds);
  cellModalState={ds,required:req,tempWorkers:state.employees.map(emp=>{
    const w=day.workers.find(x=>x.id===emp.id);
    return{id:emp.id,isWork:w?w.isWork:false,locked:w?w.locked:false,shift:w?(w.shift||'full'):'full'};
  })};
  renderCellModalBody();document.getElementById('cellModal').style.display='flex';
}
function renderCellModalBody(){
  const{ds,required,tempWorkers}=cellModalState;
  const wc=tempWorkers.filter(w=>w.isWork).length;
  let html=`<div class="modal-date-info">需上班：<strong style="color:var(--accent-blue)">${required}</strong> 人 &nbsp;|&nbsp; 已选：<strong style="color:${wc===required?'var(--accent-green)':'var(--accent-orange)'}">${wc}</strong> 人</div><div class="modal-employee-list">`;
  state.employees.forEach((emp,idx)=>{
    const bc=getBadgeColor(idx),w=tempWorkers.find(x=>x.id===emp.id);
    const isWork=w?w.isWork:false,locked=w?w.locked:false,sh=w?(w.shift||'full'):'full';
    html+=`<div class="modal-emp-row"><div class="modal-emp-badge" style="background:${bc.bg};color:${bc.text}">${idx+1}</div><div class="modal-emp-name">${emp.name}</div><div class="modal-emp-controls"><button class="status-btn ${isWork?'active-work':''}" data-empid="${emp.id}" data-action="setWork">上班</button><button class="status-btn ${!isWork?'active-off':''}" data-empid="${emp.id}" data-action="setOff">休假</button><select class="shift-select" data-empid="${emp.id}" data-action="setShift" ${!isWork?'disabled':''}><option value="full" ${sh==='full'?'selected':''}>全天12h</option><option value="am" ${sh==='am'?'selected':''}>上午6h</option><option value="pm" ${sh==='pm'?'selected':''}>下午6h</option></select><button class="lock-toggle ${locked?'locked':''}" data-empid="${emp.id}" data-action="toggleLock">${locked?'🔒':'🔓'}</button></div></div>`;
  });
  html+='</div>';
  const container=document.getElementById('cellModalBody');container.innerHTML=html;
  container.querySelectorAll('[data-action]').forEach(el=>{
    el.addEventListener('change',e=>{
      const id=parseInt(el.dataset.empid),w=cellModalState.tempWorkers.find(x=>x.id===id);
      if(w&&el.dataset.action==='setShift')w.shift=el.value;
      renderCellModalBody();
    });
    el.addEventListener('click',e=>{
      e.stopPropagation();
      const id=parseInt(el.dataset.empid),w=cellModalState.tempWorkers.find(x=>x.id===id);
      if(!w)return;
      if(el.dataset.action==='setWork')w.isWork=true;
      if(el.dataset.action==='setOff')w.isWork=false;
      if(el.dataset.action==='toggleLock')w.locked=!w.locked;
      renderCellModalBody();
    });
  });
}
function saveCellModal(){
  const{ds,tempWorkers}=cellModalState;
  getDayData(ds).workers=tempWorkers.map(w=>({...w}));
  saveState();document.getElementById('cellModal').style.display='none';renderAll();
}
function renderAlerts(){
  const conflicts=detectConflicts(),box=document.getElementById('alertBox');
  if(!conflicts.length){box.style.display='none';return;}
  box.style.display='flex';box.innerHTML=`<span>${conflicts.join('<br>')}</span>`;
}
function renderAll(){
  document.getElementById('monthDisplay').textContent=`${state.year}年${state.month+1}月`;
  document.getElementById('dailyWorkCount').value=state.dailyWorkCount;
  document.getElementById('scheduleMode').value=state.scheduleMode;
  ['colorWork','colorWorkText','colorOff','colorOffText','colorLocked','colorLockedText','colorWeekend','colorWeekendText'].forEach((id,i)=>{
    const keys=['work','workText','off','offText','locked','lockedText','weekend','weekendText'];
    const el=document.getElementById(id);if(el)el.value=state.colors[keys[i]];
  });
  const range=getEffectiveRange();
  const sEl=document.getElementById('rangeStart'),eEl=document.getElementById('rangeEnd');
  if(sEl)sEl.value=state.scheduleRange.start||range.start;
  if(eEl)eEl.value=state.scheduleRange.end||range.end;
  // table mode tabs
  document.querySelectorAll('.table-mode-tab').forEach(t=>{
    t.classList.toggle('active',t.dataset.mode===state.tableMode);
  });
  const isComp=state.tableMode==='compliance';
  const genCompBtn=document.getElementById('genComplianceBtn');
  if(genCompBtn)genCompBtn.style.display=isComp?'':'none';
  applyColors();renderEmployeeList();finishEmployeeSelect();
  renderSpecialDates();renderStats();renderHoursPanel();renderAlerts();
  if(state.currentView==='calendar')renderCalendar();
  else if(state.currentView==='person')renderPersonView();
  else renderListView();
}
