'use strict';
// Run from the profile checkout. Daily totals stay in a private directory outside Git.
const fs=require('node:fs');
const path=require('node:path');
const {interval,calendar,readme,render,themes,DETAIL_GRID}=require('./render-activity.cjs');
const iso=ms=>new Date(ms).toISOString().slice(0,10);
const today=()=>iso(Date.now()+9*3600000);
const SVG_SCHEMAS=[
  {colors:themes.light.colors,grid:DETAIL_GRID},
  {colors:themes.light.colors,grid:{x0:70,dx:17,y0:82,dy:24}},
  {colors:['#e5ecf2','#a8dcff','#4eb6ff','#128afa','#0a4c96'],grid:{x0:70,dx:17,y0:82,dy:24}},
  {colors:['#dfebf2','#a1e5da','#48c4af','#119787','#00675f'],grid:{x0:70,dx:17,y0:73,dy:23}}
];
function parseDaily(json,now=today()){
  if(Buffer.byteLength(json)>8192)throw Error('Unexpected snapshot size.');
  const days=JSON.parse(json);
  if(!days||typeof days!=='object'||Array.isArray(days)||Object.keys(days).length>201||!Object.keys(days).length)throw Error('Empty or invalid snapshot.');
  for(const [d,v] of Object.entries(days)){
    if(!/^\d{4}-\d\d-\d\d$/.test(d)||iso(d)!==d||d>now||!Number.isSafeInteger(v)||v<=0||v>1e12)
      throw Error('Invalid daily record.');
  }
  return days;
}
function fromDaily(days,to){
  const from=iso(interval(to).start);
  const events=Object.entries(days).filter(([d])=>d>=from && d<=to);
  if(!events.length)throw Error('No recent data. Keeping previous chart.');
  const totals=events.map(([,v])=>v).sort((a,b)=>a-b);
  const cuts=[.25,.5,.75].map(q=>totals[Math.ceil(totals.length*q)-1]);
  return calendar(to,Object.fromEntries(events.map(([d,v])=>[d,1+cuts.filter(x=>v>x).length])));
}
function outputs(chart,old){
  const next={'README.md':readme(old,chart)};
  for(const theme of ['light','dark'])for(const detail of [false,true]){
    const slug=detail?'token-activity':'badge';
    next['assets/codex-'+slug+(theme==='dark'?'-dark':'')+'.svg']=render(chart,theme,detail);
  }
  return next;
}
function priorSnapshot(svg){
  const match=svg.match(/<desc id="d">[^<]+ – ([A-Za-z]{3} \d{1,2}, \d{4}) \(JST\)/);
  if(!match)throw Error('Unexpected calendar metadata.');
  const to=iso(Date.parse(match[1]+' 00:00:00 GMT'));
  const previous=calendar(to,{});
  const paths=[...svg.matchAll(/<path fill="(#[a-f0-9]+)" d="(M\d+ \d+h14v14h-14z[^"]*)"/g)];
  if(!paths.length||!SVG_SCHEMAS.some(s=>paths.every(p=>s.colors.includes(p[1]))))throw Error('Unexpected cell color.');
  const count=svg.match(/ \| (\d+) active day/);
  for(const schema of SVG_SCHEMAS){
    if(!paths.every(p=>schema.colors.includes(p[1])))continue;
    const {x0,dx,y0,dy}=schema.grid;
    const recorded=new Set(),levels={};
    let allMapped=true;
    for(const path of paths){
      const level=schema.colors.indexOf(path[1]);
      if(!level)continue;
      for(const [,x,y] of path[2].matchAll(/M(\d+) (\d+)h14v14h-14z/g)){
        const day=previous.days.find(d=>d.dom===(+x-x0)/dx+1&&d.index===(+y-y0)/dy);
        if(!day){allMapped=false;break;}
        recorded.add(day.date);levels[day.date]=level;
      }
      if(!allMapped)break;
    }
    if(allMapped&&count&&+count[1]===recorded.size)return {to,recorded,levels};
  }
  throw Error('Unexpected calendar cells.');
}
function generateDaily(repo,days,now=today(),verify=false){
  if(!fs.lstatSync(path.join(repo,'assets')).isDirectory())throw Error('Expected assets directory.');
  const old=fs.readFileSync(path.join(repo,'assets/codex-token-activity.svg'),'utf8');
  const {to:prev,recorded,levels}=priorSnapshot(old);
  const latest=days===null?prev:Object.keys(days).sort().at(-1);
  // Never slide the graph across an interval the source did not report.
  const to=verify?prev:latest;
  if(to>now)throw Error('Future data.');
  if(to<prev)return 'stale';
  const chart=days===null?calendar(prev,levels):fromDaily(days,to);
  if(chart.days.some(d=>recorded.has(d.date)&&!d.level))throw Error('Snapshot would lose recorded activity.');
  const files=outputs(chart,fs.readFileSync(path.join(repo,'README.md'),'utf8'));
  let changes=0;
  for(const [name,content] of Object.entries(files)){
    const file=path.join(repo,name);
    if(fs.lstatSync(file).isSymbolicLink())throw Error('Unexpected symlink.');
    if(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')===content)continue;
    if(verify)throw Error('Different baseline: '+name);
    fs.writeFileSync(file,content);
    changes++;
  }
  return changes?'changed':'unchanged';
}
module.exports={parseDaily,fromDaily,outputs,priorSnapshot,generateDaily};
if(require.main===module){
 const input=process.argv[2], verify=process.argv.includes('--verify');
 if(input==='--baseline'){console.log(generateDaily(process.cwd(),null));process.exit(0)}
 if(!input||!fs.existsSync(input)){console.log('Waiting for first upload.');process.exit(0)}
 if(!fs.lstatSync(input).isFile()||fs.statSync(input).size>8192)throw Error('Invalid input file.');
 const days=parseDaily(fs.readFileSync(input,'utf8'));
 console.log(generateDaily(process.cwd(),days,today(),verify));
}
