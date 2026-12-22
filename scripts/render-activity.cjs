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
  light:{bg:'#f6fbff',edge:'#d2e6f5',ink:'#153654',sub:'#496780',accent:'#0086d6',tint:'#e1f3ff',
    colors:['#dfebf2','#a1e5da','#48c4af','#119787','#00675f']},
  dark:{bg:'#112238',edge:'#304967',ink:'#eff8ff',sub:'#a9c2dc',accent:'#65d2ff',tint:'#1a3855',
    colors:['#263e56','#155752','#148878','#25bda3','#6bf0d1']}
};
function render(chart,theme,detail=false){
  const {bg,edge,ink,sub,accent,tint,colors}=themes[theme];
  const {days,months,start,end,active,longest}=chart;
  const w=760,h=detail?121+months.length*23:112;
  const range=label(start)+' – '+label(end);
  const title='Codex token activity | '+active+' active '+(active===1?'day':'days');
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-labelledby="t d">',
    '<title id="t">'+title+'</title><desc id="d">'+range+' (JST). One square per day. Teal indicates relative activity, gray means usage is unknown.</desc>',
    '<rect x=".5" y=".5" rx="12" width="759" height="'+(h-1)+'" fill="'+bg+'" stroke="'+edge+'"/>',
    '<g font-family="Segoe UI,Arial,sans-serif">'];
  const text=(x,y,s,size,fill=ink,weight=400,anchor='start')=>parts.push(
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+s+'</text>');
  const line=d=>parts.push('<path d="'+d+'" fill="none" stroke="'+edge+'"/>');
  const box=(x,y,w,h,color,r=2)=>parts.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>');
  const cells=colors.map(()=>'');
  if(!detail){
    parts.push('<path fill="'+tint+'" d="M12 1H118L52 111H12Q1 111 1 100V12Q1 1 12 1Z"/>',
      '<path fill="'+accent+'" d="M18 1h42l-4 5H14zm46 0h6l-4 5h-6z"/>',
      '<image x="18" y="29" width="54" height="54" xlink:href="data:image/png;base64,'+codexIcon+'"/>');
    text(83,53,'Codex',25,ink,700);
    text(84,76,'6 months',15,sub,500);
    line('M196 26v60');
    text(220,57,active,34,ink,700);
    text(220,79,active===1?'Active day':'Active days',14,sub,500);
    text(328,57,longest,34,ink,700);
    text(longest>99?392:longest>9?371:350,56,longest===1?'day':'days',13,accent,600);
    text(328,79,'Best streak',14,sub,500);
    const x0=735-(days.at(-1).col*10+8);
    for(const d of days)cells[d.level]+='M'+(x0+d.col*10)+' '+(22+d.row*10)+'h8v8h-8z';
  } else {
    parts.push('<path fill="'+accent+'" d="M25 18h5l-5 17h-5zm9 0h2l-5 17h-2z"/>');
    text(45,34,'Daily activity',19,ink,700);
    text(738,33,range+' · JST',14,sub,500,'end');
    const x=n=>70+(n-1)*17, y=i=>73+i*23;
    for(const n of [1,5,10,15,20,25,31])text(x(n)+7,61,n,12,sub,500,'middle');
    text(737,61,'Active days',12,sub,600,'end');
    months.forEach(({name,count},i)=>{
      text(21,y(i)+12,name,14,ink,600);
      box(622,y(i)+4,80,6,colors[0],3);
      if(count) box(622,y(i)+4,Math.max(3,Math.round(count/31*80)),6,accent,3);
      text(737,y(i)+12,count||'–',14,count?ink:sub,600,'end');
    });
    for(const d of days)cells[d.level]+='M'+x(d.dom)+' '+y(d.index)+'h14v14h-14z';
    line('M21 '+(h-43)+'h718');
    text(21,h-16,active+' of '+days.length+' days active',14,ink,600);
    box(285,h-29,15,15,colors[0]);
    text(308,h-16,'Unknown',13,sub,500);
    text(585,h-16,'Less',13,sub,500,'end');
    colors.slice(1).forEach((c,i)=>box(597+i*22,h-29,15,15,c,2));
    text(693,h-16,'More',13,sub,500);
  }
  cells.forEach((p,i)=>{if(p)parts.push('<path fill="'+colors[i]+'" d="'+p+'"/>');});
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
module.exports={interval,calendar,generate,readme,render};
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
