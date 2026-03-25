// app4.js - events + init
function bindEvents(){
  document.getElementById('prevMonth').addEventListener('click',()=>{state.month--;if(state.month<0){state.month=11;state.year--;}state.scheduleRange={start:null,end:null};renderAll();});
  document.getElementById('nextMonth').addEventListener('click',()=>{state.month++;if(state.month>11){state.month=0;state.year++;}state.scheduleRange={start:null,end:null};renderAll();});
  document.getElementById('generateBtn').addEventListener('click',()=>{autoSchedule();renderAll();});
  // Generate compliance schedule button
  document.getElementById('genComplianceBtn').addEventListener('click',()=>{
    generateComplianceSchedule();renderAll();
    alert('领导合规班表已生成！');
  });
  // Table mode tabs
  document.querySelectorAll('.table-mode-tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
      state.tableMode=tab.dataset.mode;
      renderAll();
    });
  });
  document.getElementById('workCountDec').addEventListener('click',()=>{if(state.dailyWorkCount>1){state.dailyWorkCount--;saveState();renderAll();}});
  document.getElementById('workCountInc').addEventListener('click',()=>{if(state.dailyWorkCount<state.employees.length){state.dailyWorkCount++;saveState();renderAll();}});
  document.getElementById('dailyWorkCount').addEventListener('change',e=>{state.dailyWorkCount=Math.max(1,Math.min(parseInt(e.target.value)||2,state.employees.length));saveState();renderAll();});
  document.getElementById('scheduleMode').addEventListener('change',e=>{state.scheduleMode=e.target.value;saveState();});
  document.getElementById('rangeStart').addEventListener('change',e=>{state.scheduleRange.start=e.target.value||null;saveState();renderAll();});
  document.getElementById('rangeEnd').addEventListener('change',e=>{state.scheduleRange.end=e.target.value||null;saveState();renderAll();});
  document.getElementById('rangeReset').addEventListener('click',()=>{state.scheduleRange={start:null,end:null};saveState();renderAll();});
  document.getElementById('spCountDec').addEventListener('click',()=>{const i=document.getElementById('specialCount');i.value=Math.max(0,parseInt(i.value||2)-1);});
  document.getElementById('spCountInc').addEventListener('click',()=>{const i=document.getElementById('specialCount');i.value=Math.min(20,parseInt(i.value||2)+1);});
  document.getElementById('addSpecialDate').addEventListener('click',()=>{const ds=document.getElementById('specialDate').value,cnt=parseInt(document.getElementById('specialCount').value||2);if(!ds)return;state.specialDates[ds]=cnt;saveState();renderSpecialDates();});
  document.getElementById('specialDatesList').addEventListener('click',e=>{const btn=e.target.closest('[data-action="delSpecial"]');if(btn){delete state.specialDates[btn.dataset.ds];saveState();renderSpecialDates();}});
  document.getElementById('addEmployeeBtn').addEventListener('click',()=>{const names='ABCDEFGHIJKLMNOPQRSTUVWXYZ',n=state.employees.length;state.employees.push({id:state.nextEmpId++,name:`员工${names[n%26]}`});saveState();renderAll();});
  document.getElementById('employeeList').addEventListener('click',e=>{
    const btn=e.target.closest('[data-action]');if(!btn)return;
    const id=parseInt(btn.dataset.id),idx=state.employees.findIndex(emp=>emp.id===id);if(idx===-1)return;
    if(btn.dataset.action==='del'){if(state.employees.length<=1)return;if(!confirm(`确定删除「${state.employees[idx].name}」？`))return;state.employees.splice(idx,1);}
    else if(btn.dataset.action==='up'&&idx>0)[state.employees[idx-1],state.employees[idx]]=[state.employees[idx],state.employees[idx-1]];
    else if(btn.dataset.action==='down'&&idx<state.employees.length-1)[state.employees[idx],state.employees[idx+1]]=[state.employees[idx+1],state.employees[idx]];
    saveState();renderAll();
  });
  document.getElementById('employeeList').addEventListener('change',e=>{const inp=e.target.closest('.employee-name-input');if(!inp)return;const id=parseInt(inp.dataset.id),emp=state.employees.find(e2=>e2.id===id);if(emp){emp.name=inp.value.trim()||emp.name;saveState();renderAll();}});
  document.querySelectorAll('.view-tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
      document.querySelectorAll('.view-tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');
      state.currentView=tab.dataset.view;
      document.getElementById('calendarView').style.display=state.currentView==='calendar'?'':'none';
      document.getElementById('personView').style.display=state.currentView==='person'?'':'none';
      document.getElementById('listView').style.display=state.currentView==='list'?'':'none';
      document.getElementById('personSelect').style.display=state.currentView==='person'?'':'none';
      renderAll();
    });
  });
  document.getElementById('personSelect').addEventListener('change',e=>{state.selectedPerson=parseInt(e.target.value);renderPersonView();});
  document.getElementById('clearManualBtn').addEventListener('click',()=>{if(!confirm('确定清空所有手动锁定？'))return;Object.values(getMonthSchedule()).forEach(day=>day.workers.forEach(w=>w.locked=false));saveState();renderAll();});
  document.getElementById('clearAutoBtn').addEventListener('click',()=>{if(!confirm('确定清空自动排班（保留锁定）？'))return;Object.values(getMonthSchedule()).forEach(day=>{day.workers=day.workers.filter(w=>w.locked);});saveState();renderAll();});
  document.getElementById('resetAllBtn').addEventListener('click',()=>{if(!confirm('确定重置当月全部排班？'))return;const k=monthKey(state.year,state.month);state.schedules[k]={};saveState();renderAll();});
  [['colorWork','work'],['colorWorkText','workText'],['colorOff','off'],['colorOffText','offText'],['colorLocked','locked'],['colorLockedText','lockedText'],['colorWeekend','weekend'],['colorWeekendText','weekendText']].forEach(([elId,key])=>{
    document.getElementById(elId).addEventListener('input',e=>{state.colors[key]=e.target.value;applyColors();saveState();});
  });
  document.getElementById('resetColors').addEventListener('click',()=>{state.colors={work:'#1a3a23',workText:'#3fb950',off:'#1c2128',offText:'#8b949e',locked:'#2d1f4e',lockedText:'#bc8cff',weekend:'#1f1a0d',weekendText:'#d29922'};applyColors();saveState();renderAll();});
  document.getElementById('cellModalSave').addEventListener('click',saveCellModal);
  document.getElementById('cellModalCancel').addEventListener('click',()=>{document.getElementById('cellModal').style.display='none';});
  document.getElementById('closeCellModal').addEventListener('click',()=>{document.getElementById('cellModal').style.display='none';});
  document.getElementById('cellModal').addEventListener('click',e=>{if(e.target===document.getElementById('cellModal'))document.getElementById('cellModal').style.display='none';});
  document.getElementById('exportExcel').addEventListener('click',exportExcel);
  document.getElementById('exportCSV').addEventListener('click',exportCSV);
  document.getElementById('exportImage').addEventListener('click',exportImage);
  document.getElementById('exportBackup').addEventListener('click',exportBackup);
  document.getElementById('importBackupBtn').addEventListener('click',()=>{document.getElementById('importBackupInput').click();});
  document.getElementById('importBackupInput').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='';});
  document.getElementById('calcPartners').addEventListener('click',renderPartnerStats);
  document.addEventListener('click',()=>{document.getElementById('tooltip').style.display='none';});
}
function init(){loadState();applyColors();bindEvents();renderAll();}
document.addEventListener('DOMContentLoaded',init);
