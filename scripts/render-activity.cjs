const path = require('node:path');
const fs = require('node:fs');
const {readActivity} = require('./read-activity.cjs');

// Original Codex app artwork, embedded locally so each SVG is self-contained on GitHub.
const codexIcon = fs.readFileSync(path.join(__dirname,'../assets/codex-icon.png')).toString('base64');
const iso = d => d.toISOString().slice(0,10);
const month = d => d.toLocaleString('en-US',{timeZone:'UTC',month:'short'});
const label = d => month(d)+' '+d.getUTCDate()+', '+d.getUTCFullYear();
function interval(to) {
  const end = new Date(to+'T00:00:00Z');
  const y = end.getUTCFullYear(), m = end.getUTCMonth()-6;
  const last = new Date(Date.UTC(y,m+1,0)).getUTCDate();
  const start = new Date(Date.UTC(y,m,Math.min(end.getUTCDate(),last)+1));
  return {start,end};
}
function calendar(to,levels) {
  const {start,end}=interval(to);
  const days=[], months=new Map();
  let active=0, run=0, longest=0;
  for(let d=new Date(start); d<=end; d.setUTCDate(d.getUTCDate()+1)){
    const date=iso(d), name=month(d), level=levels[date]||0;
    if(!months.has(name)) months.set(name,{name,count:0});
    const entry=months.get(name);
    if(level){ active++; entry.count++; run++; longest=Math.max(longest,run); }
    else run=0;
    const n=days.length+start.getUTCDay();
    days.push({date,level,col:Math.floor(n/7),row:n%7,dom:d.getUTCDate(),index:months.size-1});
  }
  return {days,months:[...months.values()],start,end,active,longest};
}
const themes = {
  light:{bg:'#f7fbff',panel:'#ffffff',stripe:'#eff6fc',edge:'#cfe2f3',ink:'#132c47',sub:'#526d87',accent:'#128afa',tint:'#e6f4ff',
    colors:['#e6edf4','#9ed8ff','#47b2ff','#0f84f0','#0a4b94']},
  dark:{bg:'#0e1f36',panel:'#122640',stripe:'#132944',edge:'#264060',ink:'#eef6ff',sub:'#93b0cc',accent:'#4cc8ff',tint:'#152d4b',
    colors:['#23364c','#165a96','#1b8be0','#42beff','#96ebff']}
};
const DETAIL_GRID = {x0:70,dx:17,y0:82,dy:24};
function render(chart,theme,detail=false){
  const {bg,panel,stripe,edge,ink,sub,accent,tint,colors}=themes[theme];
  const {days,months,start,end,active,longest}=chart;
  const w=760,h=detail?136+months.length*DETAIL_GRID.dy:112;
  const range=label(start)+' – '+label(end);
  const title='Codex token activity | '+active+' active '+(active===1?'day':'days');
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-labelledby="t d">',
    '<title id="t">'+title+'</title><desc id="d">'+range+' (JST). One square per day. Blue indicates relative activity, gray means usage is unknown.</desc>',
    '<rect x=".5" y=".5" rx="12" width="759" height="'+(h-1)+'" fill="'+bg+'" stroke="'+edge+'"/>',
    '<g font-family="Segoe UI,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif">'];
  const text=(x,y,s,size,fill=ink,weight=400,anchor='start')=>parts.push(
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+s+'</text>');
  const line=(d,op)=>parts.push('<path d="'+d+'" fill="none" stroke="'+edge+'"'+(op?' opacity="'+op+'"':'')+'/>');
  const box=(x,y,w,h,color,r=2)=>parts.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>');
  const cells=colors.map(()=>'');
  if(!detail){
    parts.push('<path fill="'+tint+'" d="M12 1H106L74 111H12Q1 111 1 100V12Q1 1 12 1Z"/>',
      '<path fill="'+accent+'" d="M18 1h42l-4 4H14zm46 0h7l-4 4h-7z"/>',
      '<path d="M106 1L74 111" fill="none" stroke="'+edge+'" opacity=".8"/>',
      '<image x="21" y="29" width="54" height="54" xlink:href="data:image/png;base64,'+codexIcon+'"/>');
    text(107,48,'Codex',24,ink,700);
    text(107,69,'6 months · JST',13.5,sub,500);
    text(107,91,'Daily log',12,accent,600);
    parts.push('<path d="M162 85.5l3.5 3.8 3.5-3.8" fill="none" stroke="'+accent+'" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>');
    line('M224 20l-14 72');
    text(238,55,active,32,ink,700);
    text(238,76,active===1?'Active day':'Active days',13.5,sub,500);
    box(238,85,24,3,accent,1.5);
    line('M334 28l-11 56','.7');
    parts.push('<text x="348" y="55" font-size="32" fill="'+ink+'" font-weight="700">'+longest+'<tspan dx="5" font-size="13" fill="'+accent+'" font-weight="600">'+(longest===1?'day':'days')+'</tspan></text>');
    text(348,76,'Best streak',13.5,sub,500);
    box(348,85,24,3,colors[2],1.5);
    parts.push('<rect x="447" y="14" width="298" height="84" rx="8" fill="'+panel+'" stroke="'+edge+'"/>');
    const x0=Math.round(596-(days.at(-1).col*10+8)/2);
    for(const d of days)cells[d.level]+='M'+(x0+d.col*10)+' '+(22+d.row*10)+'h8v8h-8z';
  } else {
    parts.push('<path fill="'+tint+'" d="M505 1h243Q759 1 759 12v38H485Z" opacity=".65"/>',
      '<path fill="'+accent+'" d="M22 18h5l-5 17h-5zm9 0h2.5l-5 17H26z"/>');
    text(42,33,'Daily activity',19,ink,700);
    text(738,32,range+' · JST',13.5,sub,500,'end');
    line('M20 50h720','.85');
    const x=n=>DETAIL_GRID.x0+(n-1)*DETAIL_GRID.dx, y=i=>DETAIL_GRID.y0+i*DETAIL_GRID.dy;
    let ticks='';
    for(const n of [1,5,10,15,20,25,31]){text(x(n)+7,68,n,11.5,sub,600,'middle');ticks+='M'+(x(n)+7)+' 72.5v3';}
    line(ticks,'.85');
    parts.push('<text x="738" y="68" font-size="11" fill="'+sub+'" font-weight="600" letter-spacing=".8" text-anchor="end">ACTIVE</text>');
    months.forEach(({name,count},i)=>{
      if(i%2===1) box(16,y(i)-4,728,22,stripe,5);
      text(22,y(i)+12,name,13.5,ink,600);
      box(614,y(i)+4,90,6,colors[0],3);
      if(count) box(614,y(i)+4,Math.max(4,Math.round(count/31*90)),6,accent,3);
      text(738,y(i)+12,count||'–',13.5,count?ink:sub,700,'end');
    });
    for(const d of days)cells[d.level]+='M'+x(d.dom)+' '+y(d.index)+'h14v14h-14z';
    line('M20 '+(h-46)+'h720','.85');
    parts.push('<text x="22" y="'+(h-17)+'" font-size="13.5" fill="'+sub+'" font-weight="500"><tspan fill="'+ink+'" font-weight="700">'+active+'</tspan> of '+days.length+' days active</text>');
    box(482,h-29,14,14,colors[0],2.5);
    text(502,h-17,'Unknown',12.5,sub,500);
    line('M570 '+(h-28)+'v12','.85');
    text(612,h-17,'Less',12.5,sub,500,'end');
    colors.slice(1).forEach((c,i)=>box(621+i*20,h-29,14,14,c,2.5));
    text(705,h-17,'More',12.5,sub,500);
  }
  cells.forEach((p,i)=>{if(p)parts.push('<path fill="'+colors[i]+'" d="'+p+'"'+(detail?' stroke="'+colors[i]+'" stroke-width=".8" stroke-linejoin="round"':'')+'/>');});
  return parts.join('')+'</g></svg>\n';
}
function readme(old,chart) {
  const picture=(name,alt,width)=>'<picture><source media="(prefers-color-scheme: dark)" srcset="assets/'+name+'-dark.svg"><img align="middle" width="'+width+'" alt="'+alt+'" src="assets/'+name+'.svg"></picture>';
  const block=['<!-- CODEX-BADGE:START -->','<details>',
    '<summary>'+picture('codex-badge','Codex · '+chart.active+' active '+(chart.active===1?'day':'days')+' in six months · Toggle calendar','95%')+'</summary>',
    '','<!-- CODEX-TOKEN-ACTIVITY:START -->',picture('codex-token-activity','Monthly token activity by day, Japan time. Gray indicates unknown usage','100%'),'<!-- CODEX-TOKEN-ACTIVITY:END -->','','</details>','<!-- CODEX-BADGE:END -->'].join('\n');
  const pattern=old.includes('<!-- CODEX-BADGE:START -->') ? /<!-- CODEX-BADGE:START -->[\s\S]*?<!-- CODEX-BADGE:END -->/g : /(?:## Codex Token Activity\r?\n\s*)?<!-- CODEX-TOKEN-ACTIVITY:START -->[\s\S]*?<!-- CODEX-TOKEN-ACTIVITY:END -->/g;
  if(old.match(pattern)?.length!==1) throw Error('Expected one activity section. README unchanged.');
  return old.replace(pattern,block).replace(/\r\n/g,'\n');
}
async function generate(repo,root,to=iso(new Date(Date.now()+9*3600000))){
  const data=await readActivity(root,iso(interval(to).start),to);
  const chart=calendar(to,data.levels);
  const output={'README.md':readme(fs.readFileSync(path.join(repo,'README.md'),'utf8'),chart)};
  for(const theme of ['light','dark']) for(const detail of [false,true]){
    const name=detail?'codex-token-activity':'codex-badge';
    output['assets/'+name+(theme==='light'?'':'-dark')+'.svg']=render(chart,theme,detail);
  }
  fs.mkdirSync(path.join(repo,'assets'),{recursive:true});
  for(const [file,content] of Object.entries(output)) fs.writeFileSync(path.join(repo,file),content);
  console.log('JST '+to+': '+chart.active+' active days. Latest local event: '+data.latest+'.');
}
module.exports={interval,calendar,generate,readme,render,themes,DETAIL_GRID};
if(require.main===module) {
  // A legacy scheduled updater can pull this version halfway through its own run.
  const target=process.argv[2];
  if(target && fs.realpathSync(target)===fs.realpathSync(path.join(__dirname,'..')) &&
     fs.existsSync(path.join(__dirname,'server-activity.cjs'))) {
    console.log('Server-managed profile. Local checkout left unchanged.');
  } else {
    generate(...process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
  }
}
