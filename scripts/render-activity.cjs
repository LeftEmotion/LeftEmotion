const path = require('node:path');
const fs = require('node:fs');
const {readActivity} = require('./read-activity.cjs');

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
  light:{bg:'#ffffff',edge:'#d4dee5',ink:'#192c40',sub:'#50667a',accent:'#00766c',
    colors:['#e7edf2','#a1e5da','#48c4af','#119787','#00675f']},
  dark:{bg:'#111923',edge:'#334357',ink:'#f2f7fd',sub:'#aabdcf',accent:'#60e3ca',
    colors:['#253344','#155752','#148878','#25bda3','#6bf0d1']}
};
function render(chart,theme,detail=false){
  const {bg,edge,ink,sub,accent,colors}=themes[theme];
  const {days,months,start,end,active,longest}=chart;
  const w=detail?480:324,h=detail?112+months.length*17:68;
  const title='Codex token activity | '+active+' active '+(active===1?'day':'days');
  const range=label(start)+' – '+label(end);
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-labelledby="t d">',
    '<title id="t">'+title+'</title><desc id="d">'+range+' (JST). Each square is a day. Teal indicates activity, gray means no recorded usage.</desc>',
    '<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1ac5ac"/><stop offset="1" stop-color="#08677b"/></linearGradient></defs>',
    '<rect x=".5" y=".5" rx="13" width="'+(w-1)+'" height="'+(h-1)+'" fill="'+bg+'" stroke="'+edge+'"/>',
    '<g font-family="Segoe UI,Arial,sans-serif">'];
  const text=(x,y,s,size,fill=ink,weight=400,anchor='start')=>parts.push(
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+s+'</text>');
  const box=(x,y,size,level,r)=>'<rect x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'" rx="'+r+'" fill="'+colors[level]+'"/>';
  if(!detail){
    parts.push('<g transform="translate(13 17)"><rect width="34" height="34" rx="10" fill="url(#a)"/>'+
      '<path d="M8.5 11l6 6-6 6M17 23h8" stroke="white" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<path d="M24 5l1.4 4.3L30 11l-4.6 1.5L24 17l-1.6-4.5L18 11l4.4-1.7Z" fill="#bfffee"/></g>');
    text(57,30,'Codex',16,ink,700);
    text(111,29,'6M',10,accent,700);
    text(57,48,active+' active '+(active===1?'day':'days'),12,sub);
    const x0=310-(days.at(-1).col*6+5);
    // Compact paths keep the collapsed SVG small, one per intensity.
    const dots=colors.map(()=>'');
    for(const d of days) dots[d.level]+='M'+(x0+d.col*6)+' '+(14+d.row*6)+'h4.5v4.5h-4.5z';
    dots.forEach((p,i)=>{ if(p)parts.push('<path fill="'+colors[i]+'" d="'+p+'"/>'); });
  } else {
    text(16,26,'Token activity',15,ink,700);
    text(463,26,range+'  /  JST',12,sub,400,'end');
    const x=n=>57+(n-1)*12, y=i=>58+i*17;
    for(const n of [1,5,10,15,20,25,31]) text(x(n)+5,48,n,10,sub,400,'middle');
    text(463,48,'Days',10,sub,500,'end');
    months.forEach(({name,count},i)=>{
      text(16,y(i)+9,name,11,sub,500);
      text(463,y(i)+9,count,12,count?accent:sub,600,'end');
    });
    for(const d of days) parts.push(box(x(d.dom),y(d.index),10,d.level,2));
    parts.push('<path d="M16 '+(h-41)+'h448" stroke="'+edge+'"/>');
    text(16,h-16,'Longest streak',12,sub);
    text(109,h-16,longest+' '+(longest===1?'day':'days'),12,ink,600);
    text(340,h-16,'Less',11,sub,400,'end');
    colors.forEach((_,i)=>parts.push(box(348+i*14,h-25,10,i,2)));
    text(424,h-16,'More',11,sub);
  }
  return parts.join('')+'</g></svg>\n';
}
function readme(old,chart) {
  const picture=(name,alt,width)=>'<picture><source media="(prefers-color-scheme: dark)" srcset="assets/'+name+'-dark.svg"><img width="'+width+'" alt="'+alt+'" src="assets/'+name+'.svg"></picture>';
  const block=['<!-- CODEX-BADGE:START -->','<details>',
    '<summary>'+picture('codex-badge','Codex · '+chart.active+' active '+(chart.active===1?'day':'days')+' in six months · Toggle calendar',324)+'</summary>',
    '','<!-- CODEX-TOKEN-ACTIVITY:START -->',picture('codex-token-activity','Monthly token activity by day, Japan time',480),'<!-- CODEX-TOKEN-ACTIVITY:END -->','','</details>','<!-- CODEX-BADGE:END -->'].join('\n');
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
if(require.main===module) generate(...process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
