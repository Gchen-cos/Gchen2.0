// app2b.js - calendar and views
function getLeadingDaysMon(y,m){return(new Date(y,m,1).getDay()+6)%7;}
function renderWorkerChips(workers){
  let h='<div class="cell-workers">';
  workers.forEach(w=>{
    const emp=getEmpById(w.id);if(!emp)return;
    const sh=w.shift||'full',lock=w.locked;
    const tag=sh!=='full'?`<span class="shift-badge shift-${sh}">${SHIFT_LABEL[sh]}</span>`:'';
    h+=`<div class="worker-chip working${lock?' locked':''} shift-${sh}" style="background:${lock?state.colors.locked:state.colors.work};color:${lock?state.colors.lockedText:state.colors.workText};border-color:${lock?state.colors.lockedText:state.colors.workText}">${lock?'🔒':''}${tag}${emp.name}</div>`;
  });
  h+='</div>';return h;
}
function renderCalendar(){
  if(state.tableMode==='compliance'){renderComplianceCalendar();return;}
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),ld=getLeadingDaysMon(y,m);
  const now=new Date(),ts=dateStr(now.getFullYear(),now.getMonth(),now.getDate());
  document.getElementById('calendarHeader').innerHTML=['一','二','三','四','五','六','日'].map((d,i)=>`<div class="calendar-day-name${i>=5?' weekend':''}">${d}</div>`).join('');
  const g=document.getElementById('calendarGrid');g.innerHTML='';
  const pY=m===0?y-1:y,pM=m===0?11:m-1,pD=getDaysInMonth(pY,pM);
  function addCell(ds,num,isOther){
    const inR=isInScheduleRange(ds),p=parseDateStr(ds),wknd=isWeekend(p.y,p.m,p.d);
    const ws=getDayData(ds).workers.filter(w=>w.isWork);
    const req=state.specialDates[ds]!==undefined?state.specialDates[ds]:state.dailyWorkCount;
    const cell=document.createElement('div');
    cell.className=(isOther?'calendar-cell other-month':'calendar-cell')+(wknd?' weekend-bg':(!isOther?' unscheduled-bg':''))+(inR?'':' range-outside');
    if(!isOther){cell.dataset.ds=ds;cell.dataset.d=num;}
    let html=`<div class="cell-date${ds===ts&&!isOther?' today-marker':''}">${num}</div>`;
    if(inR&&ws.length){html+=renderWorkerChips(ws);html+=`<div class="cell-required">${ws.length}/${req}</div>`;}
    else if(!inR){const lk=ws.filter(w=>w.locked);if(lk.length){html+='<div class="cell-workers">';lk.forEach(w=>{const e=getEmpById(w.id);if(e)html+=`<div class="worker-chip working locked" style="background:${state.colors.locked};color:${state.colors.lockedText};">🔒${e.name}</div>`;});html+='</div>';}}
    cell.innerHTML=html;
    cell.addEventListener('click',()=>openCellModal(ds,num,inR));
    cell.addEventListener('mouseenter',e=>showTooltip(e,ds,num,inR));
    cell.addEventListener('mouseleave',hideTooltip);
    g.appendChild(cell);
  }
  for(let i=0;i<ld;i++)addCell(dateStr(pY,pM,pD-ld+1+i),pD-ld+1+i,true);
  for(let d=1;d<=td;d++)addCell(dateStr(y,m,d),d,false);
  const rem=(ld+td)%7;
  if(rem){const nY=m===11?y+1:y,nM=m===11?0:m+1;for(let i=1;i<=7-rem;i++)addCell(dateStr(nY,nM,i),i,true);}
}
function renderComplianceCalendar(){
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),ld=getLeadingDaysMon(y,m);
  document.getElementById('calendarHeader').innerHTML=['一','二','三','四','五','六','日'].map((d,i)=>`<div class="calendar-day-name${i>=5?' weekend':''}">${d}</div>`).join('');
  const g=document.getElementById('calendarGrid');g.innerHTML='';
  const pY=m===0?y-1:y,pM=m===0?11:m-1,pD=getDaysInMonth(pY,pM);
  const now=new Date(),ts=dateStr(now.getFullYear(),now.getMonth(),now.getDate());
  function addCompCell(ds,num,isOther){
    const inR=isInScheduleRange(ds),p=parseDateStr(ds),wknd=isWeekend(p.y,p.m,p.d);
    const cd=getComplianceDayData(ds);
    const cell=document.createElement('div');
    cell.className=(isOther?'calendar-cell other-month':'calendar-cell')+(wknd?' weekend-bg':(!isOther?' unscheduled-bg':''))+(inR?'':' range-outside')+' compliance-cell';
    let html=`<div class="cell-date${ds===ts&&!isOther?' today-marker':''}">${num}</div>`;
    if(inR){
      if(cd.am.length){
        html+='<div class="compliance-slot"><span class="slot-label am">上午</span>';
        cd.am.forEach(id=>{const e=getEmpById(id);if(e)html+=`<span class="compliance-chip am">${e.name}</span>`;});
        html+='</div>';
      }
      if(cd.pm.length){
        html+='<div class="compliance-slot"><span class="slot-label pm">下午</span>';
        cd.pm.forEach(id=>{const e=getEmpById(id);if(e)html+=`<span class="compliance-chip pm">${e.name}</span>`;});
        html+='</div>';
      }
    }
    cell.innerHTML=html;
    g.appendChild(cell);
  }
  for(let i=0;i<ld;i++)addCompCell(dateStr(pY,pM,pD-ld+1+i),pD-ld+1+i,true);
  for(let d=1;d<=td;d++)addCompCell(dateStr(y,m,d),d,false);
  const rem=(ld+td)%7;
  if(rem){const nY=m===11?y+1:y,nM=m===11?0:m+1;for(let i=1;i<=7-rem;i++)addCompCell(dateStr(nY,nM,i),i,true);}
}
function renderPersonView(){
  finishEmployeeSelect();
  const empId=parseInt(document.getElementById('personSelect').value);
  if(!empId)return;
  const emp=getEmpById(empId);if(!emp)return;
  const idx=getEmpIndex(empId),bc=getBadgeColor(idx);
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),ld=getLeadingDaysMon(y,m),dates=getScheduleDateList();
  let wDays=0,oDays=0,totH=0;
  dates.forEach(ds=>{const w=getWorkerEntry(ds,empId);if(w&&w.isWork){wDays++;totH+=getWorkerHours(w);}else if(w)oDays++;});
  let html=`<div class="person-view-header"><div class="employee-badge" style="background:${bc.bg};color:${bc.text};width:36px;height:36px;font-size:14px">${idx+1}</div><div style="font-size:16px;font-weight:700">${emp.name}</div><div class="person-summary"><div class="person-stat"><div class="person-stat-val" style="color:var(--accent-green)">${wDays}</div><div class="person-stat-label">上班天</div></div><div class="person-stat"><div class="person-stat-val" style="color:var(--accent-cyan)">${totH}h</div><div class="person-stat-label">总工时</div></div><div class="person-stat"><div class="person-stat-val" style="color:var(--text-muted)">${oDays}</div><div class="person-stat-label">休假天</div></div></div></div>`;
  html+='<div class="person-month-grid">';
  ['一','二','三','四','五','六','日'].forEach((d,i)=>{html+=`<div style="text-align:center;font-size:10px;font-weight:600;color:${i>=5?'var(--accent-orange)':'var(--text-muted)'};padding:6px 0">${d}</div>`;});
  for(let i=0;i<ld;i++)html+='<div class="person-day-card other-month"></div>';
  for(let d=1;d<=td;d++){
    const ds=dateStr(y,m,d),inR=isInScheduleRange(ds),w=getWorkerEntry(ds,empId);
    const isWork=w&&w.isWork,locked=w&&w.locked,wknd=isWeekend(y,m,d);
    const sh=w?(w.shift||'full'):'full',hrs=isWork?getWorkerHours(w):0;
    const shTag=isWork&&sh!=='full'?`[${SHIFT_LABEL[sh]}]`:'';
    let partners='';
    if(isWork&&inR){const ps=getDayData(ds).workers.filter(pw=>pw.isWork&&pw.id!==empId).map(pw=>{const pe=getEmpById(pw.id);return pe?pe.name:'';}).filter(Boolean);if(ps.length)partners=`<div class="person-partners">${ps.join('/')}</div>`;}
    const cls='person-day-card'+(inR?locked?' locked':isWork?' working':'':' range-outside');
    html+=`<div class="${cls}" data-ds="${ds}" data-d="${d}"><div class="person-day-num" style="${wknd?'color:var(--accent-orange)':''}">${d}</div><div class="person-day-status">${inR&&isWork?shTag+(hrs<12?hrs+'h':'上班'):inR?'休假':''}</div>${partners}</div>`;
  }
  html+='</div>';
  document.getElementById('personViewContainer').innerHTML=html;
  document.querySelectorAll('#personViewContainer .person-day-card:not(.other-month)').forEach(el=>{el.addEventListener('click',()=>openCellModal(el.dataset.ds,parseInt(el.dataset.d),true));});
}
function renderListView(){
  const y=state.year,m=state.month,td=getDaysInMonth(y,m);
  let html='';
  for(let d=1;d<=td;d++){
    const ds=dateStr(y,m,d),inR=isInScheduleRange(ds),wknd=isWeekend(y,m,d);
    const dow=new Date(y,m,d).getDay(),day=getDayData(ds);
    const wlist=day.workers.filter(w=>w.isWork);
    const req=state.specialDates[ds]!==undefined?state.specialDates[ds]:state.dailyWorkCount;
    const rowCls='list-day-row'+(wknd?' weekend-row':'')+(inR?'':' unscheduled-row');
    const wHtml=inR&&wlist.length>0?wlist.map(w=>{const e=getEmpById(w.id);if(!e)return'';const sh=w.shift||'full';return`<span class="list-worker-tag${w.locked?' locked':''}">${sh!=='full'?SHIFT_LABEL[sh]+' ':''}${e.name}</span>`;}).join(''):`<span class="list-no-schedule">${inR?'未排班':'不参与排班'}</span>`;
    html+=`<div class="${rowCls}" data-ds="${ds}" data-d="${d}"><div class="list-date">${m+1}/${d}</div><div class="list-weekday" style="color:${wknd?'var(--accent-orange)':'var(--text-muted)'}">${'日一二三四五六'[dow]}</div><div class="list-workers">${wHtml}</div>${inR?`<div class="list-count">${wlist.length}/${req}</div>`:''}</div>`;
  }
  document.getElementById('listViewContainer').innerHTML=html;
  document.querySelectorAll('.list-day-row:not(.unscheduled-row)').forEach(el=>{el.addEventListener('click',()=>openCellModal(el.dataset.ds,parseInt(el.dataset.d),true));});
}
