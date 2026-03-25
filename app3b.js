// app3b.js - exports
function exportExcel(){
  if(state.tableMode==='compliance'){exportComplianceExcel();return;}
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),emps=state.employees;
  const ld=getLeadingDaysMon(y,m);
  const pY=m===0?y-1:y,pM=m===0?11:m-1,pD=getDaysInMonth(pY,pM);
  const nY=m===11?y+1:y,nM=m===11?0:m+1;
  const raw=ld+td,trail=raw%7===0?0:7-raw%7,nw=(raw+trail)/7;
  const cells=[];
  for(let i=0;i<ld;i++)cells.push(dateStr(pY,pM,pD-ld+1+i));
  for(let d=1;d<=td;d++)cells.push(dateStr(y,m,d));
  for(let i=1;i<=trail;i++)cells.push(dateStr(nY,nM,i));
  const rows=[[`${y}年${m+1}月内部班表`,'','','','','','',''],['','周一','周二','周三','周四','周五','周六','周日'],['','','','','','','','']];
  for(let w=0;w<nw;w++){
    const dr=['日期'];
    for(let c=0;c<7;c++){const ds=cells[w*7+c],p=ds.split('-').map(Number),dow=new Date(p[0],p[1]-1,p[2]).getDay();dr.push(`${p[1]}/${p[2]}${'日一二三四五六'[dow]}${isInScheduleRange(ds)?'':'[外]'}`);}
    rows.push(dr);
    emps.forEach(emp=>{
      const er=[emp.name];
      for(let c=0;c<7;c++){const ds=cells[w*7+c],day=getDayData(ds),wk=day.workers.find(x=>x.id===emp.id);er.push(!isInScheduleRange(ds)?(wk&&wk.locked?(wk.isWork?'上班':'休假'):''):(wk&&wk.isWork?(SHIFT_LABEL[wk.shift||'full']+(wk.locked?'L':'')):(wk?'休假':'')));}
      rows.push(er);
    });
    const hr=['工时'];
    for(let c=0;c<7;c++){const ds=cells[w*7+c];hr.push(isInScheduleRange(ds)?getDayData(ds).workers.filter(w=>w.isWork).reduce((s,w)=>s+getWorkerHours(w),0)+'h':'');}
    rows.push(hr);rows.push(['','','','','','','','']);
  }
  const wsSh=XLSX.utils.aoa_to_sheet(rows);
  wsSh['!cols']=[{wch:10},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14}];
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,wsSh,`${y}年${m+1}月`);
  const h=calcHours(),hr2=[['姓名','总工时h','全天x','上午x','下午x','天数']];
  [...emps].sort((a,b)=>(h[b.id]?.total||0)-(h[a.id]?.total||0)).forEach(emp=>{const hd=h[emp.id]||{};hr2.push([emp.name,hd.total||0,hd.full||0,hd.am||0,hd.pm||0,hd.days||0]);});
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(hr2),'工时统计');
  XLSX.writeFile(wb,`内部班表_${y}年${m+1}月.xlsx`);
}
function exportComplianceExcel(){
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),emps=state.employees;
  const rows=[[`${y}年${m+1}月领导合规班表`,'',''],['日期','上午班','下午班']];
  for(let d=1;d<=td;d++){
    const ds=dateStr(y,m,d);
    if(!isInScheduleRange(ds))continue;
    const cd=getComplianceDayData(ds),dow=new Date(y,m,d).getDay();
    const amNames=cd.am.map(id=>{const e=getEmpById(id);return e?e.name:'';}).filter(Boolean).join('、');
    const pmNames=cd.pm.map(id=>{const e=getEmpById(id);return e?e.name:'';}).filter(Boolean).join('、');
    rows.push([`${m+1}/${d}(${'日一二三四五六'[dow]})`,amNames,pmNames]);
  }
  rows.push(['']);
  rows.push(['员工','本月上午班次','本月下午班次','合计半天','合计工时h','是否达标(>=36h)']);
  const ch=calcComplianceHours();
  emps.forEach(emp=>{
    const hd=ch[emp.id]||{total:0,am:0,pm:0};
    rows.push([emp.name,hd.am,hd.pm,hd.am+hd.pm,hd.total,hd.total>=36?'达标':'不足']);
  });
  const ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=[{wch:14},{wch:30},{wch:30},{wch:10},{wch:12},{wch:16}];
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'合规班表');
  XLSX.writeFile(wb,`合规班表_${y}年${m+1}月.xlsx`);
}
function exportPartnerExcel(){
  const emps=state.employees,wb=XLSX.utils.book_new();
  if(state.partnerDetailEmp){
    const emp=getEmpById(state.partnerDetailEmp),detail=calcPartnerDetail(state.partnerDetailEmp);
    const rows=[['同事','合计','全天','半天']];
    Object.entries(detail).map(([id,v])=>({emp:getEmpById(parseInt(id)),...v})).filter(r=>r.emp).sort((a,b)=>b.total-a.total).forEach(r=>rows.push([r.emp.name,r.total,r.full,r.half]));
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),emp?.name+'搭档');
  } else {
    const freq=calcPartnerFreq(),rows=[['搭档A','搭档B','合计','全天','半天']];
    const pairs=[];
    emps.forEach(a=>emps.forEach(b=>{if(a.id<b.id){const f=freq[`${a.id}_${b.id}`]||{total:0,full:0,half:0};pairs.push([a.name,b.name,f.total,f.full,f.half]);}}));
    pairs.sort((a,b)=>b[2]-a[2]).forEach(r=>rows.push(r));
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'搭档统计');
  }
  XLSX.writeFile(wb,'搭档统计.xlsx');
}
function exportCSV(){
  const y=state.year,m=state.month,td=getDaysInMonth(y,m),emps=state.employees;
  const lines=[['日期','星期',...emps.map(e=>e.name),'工时','状态'].join(',')];
  for(let d=1;d<=td;d++){
    const ds=dateStr(y,m,d),dow=new Date(y,m,d).getDay(),inR=isInScheduleRange(ds);
    const day=getDayData(ds),row=[`${m+1}/${d}`,'日一二三四五六'[dow]];
    let tot=0;
    emps.forEach(emp=>{if(!inR){row.push('');return;}const w=day.workers.find(x=>x.id===emp.id);if(w&&w.isWork){row.push(SHIFT_LABEL[w.shift||'full']);tot+=getWorkerHours(w);}else row.push(w?'休假':'');});
    row.push(inR?tot+'h':'');row.push(inR?'排班内':'范围外');
    lines.push(row.join(','));
  }
  const blob=new Blob(['\uFEFF'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`排班表_${y}年${m+1}月.csv`;a.click();
}
function exportImage(){
  html2canvas(document.getElementById('calendarContainer'),{backgroundColor:'#1c2128',scale:2}).then(canvas=>{
    const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download=`排班表_${state.year}年${state.month+1}月.png`;a.click();
  });
}
function exportBackup(){
  const data={global:JSON.parse(localStorage.getItem('scheduler_v2_global')||'{}'),schedules:state.schedules,compliance:state.complianceSchedules};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`排班备份_${state.year}年${state.month+1}月.json`;a.click();
}
function importBackup(file){
  const reader=new FileReader();
  reader.onload=e=>{
    try{
      const data=JSON.parse(e.target.result);
      if(data.global){const g=data.global;state.employees=g.employees||state.employees;state.nextEmpId=g.nextEmpId||state.nextEmpId;state.dailyWorkCount=g.dailyWorkCount||state.dailyWorkCount;state.scheduleMode=g.scheduleMode||state.scheduleMode;state.specialDates=g.specialDates||{};state.colors=g.colors||state.colors;state.scheduleRange=g.scheduleRange||{start:null,end:null};}
      if(data.schedules)state.schedules=data.schedules;
      if(data.compliance)state.complianceSchedules=data.compliance;
      saveState();renderAll();alert('数据恢复成功！');
    }catch(err){alert('导入失败：文件格式错误');}
  };
  reader.readAsText(file);
}
