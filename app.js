// app.js - core state, logic, schedule generation
const BADGE_COLORS=[
  {bg:'#1f4068',text:'#388bfd'},{bg:'#1a3a23',text:'#3fb950'},
  {bg:'#3d1a1a',text:'#f85149'},{bg:'#3d2a00',text:'#d29922'},
  {bg:'#2d1f4e',text:'#bc8cff'},{bg:'#0d2e30',text:'#39d0d8'},
  {bg:'#2e1f1f',text:'#ff7b72'},{bg:'#1a2e1a',text:'#7ee787'},
];
const SHIFT_HOURS={full:12,am:6,pm:6};
const SHIFT_LABEL={full:'全天',am:'上午',pm:'下午'};

let state={
  year:new Date().getFullYear(),
  month:new Date().getMonth(),
  employees:[
    {id:1,name:'员工A'},{id:2,name:'员工B'},
    {id:3,name:'员工C'},{id:4,name:'员工D'},{id:5,name:'员工E'}
  ],
  nextEmpId:6,
  dailyWorkCount:2,
  scheduleMode:'balanced',
  specialDates:{},
  schedules:{},
  complianceSchedules:{}, // 领导合规班表独立存储
  scheduleRange:{start:null,end:null},
  colors:{
    work:'#1a3a23',workText:'#3fb950',
    off:'#1c2128',offText:'#8b949e',
    locked:'#2d1f4e',lockedText:'#bc8cff',
    weekend:'#1f1a0d',weekendText:'#d29922'
  },
  currentView:'calendar',
  tableMode:'internal', // 'internal' | 'compliance'
  selectedPerson:null,
  partnerDetailEmp:null,
};

function monthKey(y,m){return `${y}-${String(m+1).padStart(2,'0')}`;}
function dateStr(y,m,d){return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;}
function parseDateStr(ds){const p=ds.split('-').map(Number);return{y:p[0],m:p[1]-1,d:p[2]};}
function getDaysInMonth(y,m){return new Date(y,m+1,0).getDate();}
function isWeekend(y,m,d){const dow=new Date(y,m,d).getDay();return dow===0||dow===6;}
function getLeadingDaysMon(y,m){return(new Date(y,m,1).getDay()+6)%7;}
function getEmpById(id){return state.employees.find(e=>e.id===id);}
function getBadgeColor(idx){return BADGE_COLORS[idx%BADGE_COLORS.length];}
function getEmpIndex(id){return state.employees.findIndex(e=>e.id===id);}
function getWorkerHours(w){if(!w||!w.isWork)return 0;return SHIFT_HOURS[w.shift||'full']||12;}

function saveState(){
  try{
    localStorage.setItem('scheduler_v2_global',JSON.stringify({
      employees:state.employees,nextEmpId:state.nextEmpId,
      dailyWorkCount:state.dailyWorkCount,scheduleMode:state.scheduleMode,
      specialDates:state.specialDates,colors:state.colors,
      scheduleRange:state.scheduleRange,
    }));
    localStorage.setItem('scheduler_v2_schedules',JSON.stringify(state.schedules));
    localStorage.setItem('scheduler_v2_compliance',JSON.stringify(state.complianceSchedules));
  }catch(e){console.warn(e);}
}
function loadState(){
  try{
    const g=localStorage.getItem('scheduler_v2_global');
    if(g){
      const d=JSON.parse(g);
      state.employees=d.employees||state.employees;
      state.nextEmpId=d.nextEmpId||state.nextEmpId;
      state.dailyWorkCount=d.dailyWorkCount||state.dailyWorkCount;
      state.scheduleMode=d.scheduleMode||state.scheduleMode;
      state.specialDates=d.specialDates||{};
      state.colors=d.colors||state.colors;
      state.scheduleRange=d.scheduleRange||{start:null,end:null};
    }
    const s=localStorage.getItem('scheduler_v2_schedules');
    if(s)state.schedules=JSON.parse(s);
    const c=localStorage.getItem('scheduler_v2_compliance');
    if(c)state.complianceSchedules=JSON.parse(c);
  }catch(e){console.warn(e);}
}

function getEffectiveRange(){
  const{start,end}=state.scheduleRange;
  if(start&&end)return{start,end};
  const y=state.year,m=state.month;
  return{start:dateStr(y,m,1),end:dateStr(y,m,getDaysInMonth(y,m))};
}
function isInScheduleRange(ds){const{start,end}=getEffectiveRange();return ds>=start&&ds<=end;}
function getScheduleDateList(){
  const{start,end}=getEffectiveRange();
  const sp=parseDateStr(start),ep=parseDateStr(end);
  const list=[],cur=new Date(sp.y,sp.m,sp.d),ed=new Date(ep.y,ep.m,ep.d);
  while(cur<=ed){list.push(dateStr(cur.getFullYear(),cur.getMonth(),cur.getDate()));cur.setDate(cur.getDate()+1);}
  return list;
}

// Internal schedule storage
function getScheduleForKey(ds){
  const p=ds.split('-'),k=`${p[0]}-${p[1]}`;
  if(!state.schedules[k])state.schedules[k]={};
  return state.schedules[k];
}
function getMonthSchedule(){
  const k=monthKey(state.year,state.month);
  if(!state.schedules[k])state.schedules[k]={};
  return state.schedules[k];
}
function getDayData(ds){
  const ms=getScheduleForKey(ds);
  if(!ms[ds])ms[ds]={workers:[]};
  return ms[ds];
}
function getWorkerEntry(ds,id){return getDayData(ds).workers.find(w=>w.id===id)||null;}
function setWorkerEntry(ds,empId,isWork,locked,shift){
  const day=getDayData(ds),idx=day.workers.findIndex(w=>w.id===empId);
  const e={id:empId,isWork,locked,shift:shift||'full'};
  if(idx>=0)day.workers[idx]=e;else day.workers.push(e);
}

// Compliance schedule storage
function getComplianceForKey(ds){
  const p=ds.split('-'),k=`${p[0]}-${p[1]}`;
  if(!state.complianceSchedules[k])state.complianceSchedules[k]={};
  return state.complianceSchedules[k];
}
function getComplianceDayData(ds){
  const ms=getComplianceForKey(ds);
  if(!ms[ds])ms[ds]={am:[],pm:[]};
  return ms[ds];
}
// app_part2.js - appended to app.js
function calcStats(){
  const dates=getScheduleDateList(),st={};
  state.employees.forEach(e=>st[e.id]={work:0,off:0});
  dates.forEach(ds=>getDayData(ds).workers.forEach(w=>{if(st[w.id]){if(w.isWork)st[w.id].work++;else st[w.id].off++;}}));
  return st;
}
function calcHours(){
  const dates=getScheduleDateList(),h={};
  state.employees.forEach(e=>h[e.id]={total:0,full:0,am:0,pm:0,days:0});
  dates.forEach(ds=>getDayData(ds).workers.forEach(w=>{
    if(!h[w.id]||!w.isWork)return;
    const sh=w.shift||'full';
    h[w.id].total+=SHIFT_HOURS[sh]||12;h[w.id][sh]=(h[w.id][sh]||0)+1;h[w.id].days++;
  }));
  return h;
}
function calcComplianceHours(){
  const dates=getScheduleDateList(),h={};
  state.employees.forEach(e=>h[e.id]={total:0,am:0,pm:0});
  dates.forEach(ds=>{
    const cd=getComplianceDayData(ds);
    cd.am.forEach(id=>{if(h[id])h[id].total+=6,h[id].am++;});
    cd.pm.forEach(id=>{if(h[id])h[id].total+=6,h[id].pm++;});
  });
  return h;
}
function calcPartnerFreq(){
  const dates=getScheduleDateList(),emps=state.employees,freq={};
  emps.forEach(a=>emps.forEach(b=>{if(a.id<b.id)freq[`${a.id}_${b.id}`]={total:0,full:0,half:0};}));
  dates.forEach(ds=>{
    const ws=getDayData(ds).workers.filter(w=>w.isWork);
    for(let i=0;i<ws.length;i++)for(let j=i+1;j<ws.length;j++){
      const a=ws[i],b=ws[j],k=a.id<b.id?`${a.id}_${b.id}`:`${b.id}_${a.id}`;
      if(!freq[k])continue;
      freq[k].total++;
      if((a.shift||'full')==='full'&&(b.shift||'full')==='full')freq[k].full++;else freq[k].half++;
    }
  });
  return freq;
}
function calcPartnerDetail(empId){
  const dates=getScheduleDateList(),detail={};
  state.employees.forEach(e=>{if(e.id!==empId)detail[e.id]={total:0,full:0,half:0};});
  dates.forEach(ds=>{
    const ws=getDayData(ds).workers.filter(w=>w.isWork);
    const me=ws.find(w=>w.id===empId);if(!me)return;
    ws.forEach(w=>{
      if(w.id===empId||!detail[w.id])return;
      detail[w.id].total++;
      if((me.shift||'full')==='full'&&(w.shift||'full')==='full')detail[w.id].full++;else detail[w.id].half++;
    });
  });
  return detail;
}
function detectConflicts(){
  const dates=getScheduleDateList(),conflicts=[];
  state.employees.forEach(emp=>{
    for(let i=1;i<dates.length;i++){
      const t=getWorkerEntry(dates[i],emp.id),p=getWorkerEntry(dates[i-1],emp.id);
      if(t&&t.isWork&&t.locked&&p&&p.isWork&&p.locked)
        conflicts.push(`${emp.name} 在 ${dates[i-1]} 和 ${dates[i]} 连续锁定上班`);
    }
  });
  return conflicts;
}
function autoSchedule(){
  const emps=state.employees,dates=getScheduleDateList(),locked={};
  dates.forEach(ds=>{const ms=getScheduleForKey(ds);if(ms[ds]){const lw=ms[ds].workers.filter(w=>w.locked);if(lw.length)locked[ds]=lw;}});
  dates.forEach(ds=>{const ms=getScheduleForKey(ds);if(!ms[ds])ms[ds]={workers:[]};ms[ds].workers=ms[ds].workers.filter(w=>w.locked);});
  function getReq(ds){return state.specialDates[ds]!==undefined?state.specialDates[ds]:state.dailyWorkCount;}
  const wh={};
  emps.forEach(e=>wh[e.id]=0);
  dates.forEach(ds=>{if(locked[ds])locked[ds].filter(w=>w.isWork).forEach(w=>{if(wh[w.id]!==undefined)wh[w.id]+=getWorkerHours(w);});});
  const lw={},taw={};
  emps.forEach(e=>{lw[e.id]=false;taw[e.id]=false;});
  const pc={};
  emps.forEach(a=>emps.forEach(b=>{if(a.id<b.id)pc[`${a.id}_${b.id}`]=0;}));
  function pk(a,b){return a<b?`${a}_${b}`:`${b}_${a}`;}
  dates.forEach(ds=>{
    const req=getReq(ds),locW=(locked[ds]||[]).filter(w=>w.isWork).map(w=>w.id),locO=(locked[ds]||[]).filter(w=>!w.isWork).map(w=>w.id);
    const need=Math.max(0,req-locW.length);
    let cands=emps.filter(e=>!locW.includes(e.id)&&!locO.includes(e.id));
    let elig=cands.filter(e=>!lw[e.id]);
    if(state.scheduleMode==='1on2off')elig=cands.filter(e=>!lw[e.id]&&!taw[e.id]);
    if(elig.length<need)elig=cands.filter(e=>!lw[e.id]);
    if(elig.length<need)elig=cands.slice();
    elig.sort((a,b)=>{const hd=wh[a.id]-wh[b.id];if(hd!==0)return hd;return locW.reduce((s,id)=>s+(pc[pk(a.id,id)]||0),0)-locW.reduce((s,id)=>s+(pc[pk(b.id,id)]||0),0);});
    const chosen=elig.slice(0,need).map(e=>e.id),tw=[...locW,...chosen];
    chosen.forEach(id=>setWorkerEntry(ds,id,true,false,'full'));
    cands.filter(e=>!chosen.includes(e.id)&&!locO.includes(e.id)).forEach(e=>setWorkerEntry(ds,e.id,false,false,'full'));
    chosen.forEach(id=>wh[id]+=12);
    for(let i=0;i<tw.length;i++)for(let j=i+1;j<tw.length;j++)pc[pk(tw[i],tw[j])]++;
    emps.forEach(e=>{taw[e.id]=lw[e.id];lw[e.id]=tw.includes(e.id);});
  });
  saveState();
}
function generateComplianceSchedule(){
  const emps=state.employees,dates=getScheduleDateList();
  dates.forEach(ds=>{
    const p=ds.split('-'),k=`${p[0]}-${p[1]}`;
    if(!state.complianceSchedules[k])state.complianceSchedules[k]={};
    state.complianceSchedules[k][ds]={am:[],pm:[]};
  });
  function getWeekStart(ds){
    const p=parseDateStr(ds),d=new Date(p.y,p.m,p.d),dow=d.getDay();
    const diff=dow===0?-6:1-dow;const mon=new Date(d);mon.setDate(d.getDate()+diff);
    return dateStr(mon.getFullYear(),mon.getMonth(),mon.getDate());
  }
  const weeks={};
  dates.forEach(ds=>{const wk=getWeekStart(ds);if(!weeks[wk])weeks[wk]=[];weeks[wk].push(ds);});
  const pmRound={};
  emps.forEach(e=>pmRound[e.id]=0);
  Object.keys(weeks).sort().forEach(wk=>{
    const wDates=weeks[wk];
    // Step1: AM = internal workers
    wDates.forEach(ds=>{
      const cd=getComplianceDayData(ds);
      cd.am=getDayData(ds).workers.filter(w=>w.isWork).map(w=>w.id);
    });
    // Step2: PM = same count, non-AM employees, round-robin
    wDates.forEach(ds=>{
      const cd=getComplianceDayData(ds);
      const amSet=new Set(cd.am),pool=emps.filter(e=>!amSet.has(e.id));
      pool.sort((a,b)=>pmRound[a.id]-pmRound[b.id]);
      cd.pm=pool.slice(0,cd.am.length).map(e=>e.id);
      cd.pm.forEach(id=>pmRound[id]++);
    });
    // Step3: Gap fill to 6 half-shifts per employee
    const hc={};
    emps.forEach(e=>hc[e.id]=0);
    wDates.forEach(ds=>{
      const cd=getComplianceDayData(ds);
      cd.am.forEach(id=>{if(hc[id]!==undefined)hc[id]++;});
      cd.pm.forEach(id=>{if(hc[id]!==undefined)hc[id]++;});
    });
    const short=emps.filter(e=>hc[e.id]<6).sort((a,b)=>hc[a.id]-hc[b.id]);
    short.forEach(emp=>{
      let need=6-hc[emp.id];
      for(let i=0;i<wDates.length&&need>0;i++){
        const ds=wDates[i],cd=getComplianceDayData(ds);
        if(!cd.am.includes(emp.id)&&!cd.pm.includes(emp.id)){
          cd.am.push(emp.id);hc[emp.id]++;need--;
        }
      }
      for(let i=0;i<wDates.length&&need>0;i++){
        const ds=wDates[i],cd=getComplianceDayData(ds);
        if(!cd.pm.includes(emp.id)&&!cd.am.includes(emp.id)){
          cd.pm.push(emp.id);hc[emp.id]++;need--;
        }
      }
    });
  });
  saveState();
}
function applyColors(){
  const r=document.documentElement.style;
  r.setProperty('--color-work',state.colors.work);r.setProperty('--color-work-text',state.colors.workText);r.setProperty('--color-work-border',state.colors.workText);
  r.setProperty('--color-off',state.colors.off);r.setProperty('--color-off-text',state.colors.offText);
  r.setProperty('--color-locked',state.colors.locked);r.setProperty('--color-locked-text',state.colors.lockedText);r.setProperty('--color-locked-border',state.colors.lockedText);
  r.setProperty('--color-weekend',state.colors.weekend);r.setProperty('--color-weekend-text',state.colors.weekendText);
}
function renderEmployeeList(){
  const container=document.getElementById('employeeList');container.innerHTML='';
  state.employees.forEach((emp,idx)=>{
    const bc=getBadgeColor(idx),item=document.createElement('div');item.className='employee-item';
    item.innerHTML=`<div class="employee-badge" style="background:${bc.bg};color:${bc.text}">${idx+1}</div><input class="employee-name-input" value="${emp.name}" data-id="${emp.id}" /><div class="employee-actions"><button class="btn btn-ghost btn-icon" data-action="up" data-id="${emp.id}">↑</button><button class="btn btn-ghost btn-icon" data-action="down" data-id="${emp.id}">↓</button><button class="btn btn-ghost btn-icon" style="color:var(--accent-red)" data-action="del" data-id="${emp.id}">✕</button></div>`;
    container.appendChild(item);
  });
}
