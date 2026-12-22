const path = require('node:path');
const fs = require('node:fs');
const {readActivity} = require('./read-activity.cjs');

// Original Codex app artwork, embedded locally so each SVG is self-contained on GitHub.
const codexIcon = fs.readFileSync(path.join(__dirname,'../assets/codex-icon.png')).toString('base64');
const iso = d => d.toISOString().slice(0,10);
const month = d => d.toLocaleString('en-US',{timeZone:'UTC',month:'short'});
const label = d => month(d)+' '+d.getUTCDate()+', '+d.getUTCFullYear();
const r1 = n => +n.toFixed(1);
const r2 = n => +n.toFixed(2);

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
const DETAIL_GRID = {x0:70,dx:17,y0:120,dy:24};

// Faceted hexagonal Blue Archive Pyroxene crystal (青辉石) centered at (cx, cy).
function pyroxene(cx, cy, r, tier) {
  const w=r1(r*.84), h=r1(r*.5), iw=r1(r*.45), ih=r1(r*.28), my=r1(r*.56);
  const leftP = tier>=3 ? '#f0b8ff' : tier===2 ? '#d4ecff' : '#e6f5ff';
  const core1 = tier>=4 ? '#00e5ff' : tier===3 ? '#29d0ff' : tier===2 ? '#52beff' : '#78ccff';
  const core2 = tier>=4 ? '#0b6ee0' : tier===3 ? '#1586f0' : tier===2 ? '#1e88eb' : '#2e95f2';
  const rim = tier>=3 ? '#5ad6ff' : '#1b7fe0';
  return '<g transform="translate('+cx+' '+cy+')">'
    +'<path d="M0 '+(-r)+'L'+w+' '+(-h)+'V'+h+'L0 '+r+' '+(-w)+' '+h+'V'+(-h)+'Z" fill="'+core2+'" stroke="'+rim+'" stroke-width=".5"/>'
    +'<path d="M0 '+(-r)+'L'+w+' '+(-h)+' '+iw+' '+(-ih)+' 0 '+(-my)+'Z" fill="#fff" opacity=".96"/>'
    +'<path d="M'+(-w)+' '+(-h)+'L'+(-iw)+' '+(-ih)+'V'+ih+'L'+(-w)+' '+h+'Z" fill="'+leftP+'" opacity=".94"/>'
    +'<path d="M'+(-iw)+' '+(-ih)+'H'+iw+'V'+ih+'H'+(-iw)+'Z" fill="'+core1+'"/>'
    +'<path d="M'+(-iw)+' '+(-ih)+'H'+iw+'L0 0Z" fill="#fff" opacity="'+(tier>=3?.58:.42)+'"/>'
    +'</g>';
}

// Official Arona Whale 2D emblem (low-poly cerulean body, upturned V-tail, twin white spout plumes, minimalist vertical eye).
function whaleSprite(isDark, accent) {
  const navy = isDark ? '#1a315c' : '#233c6e';
  const bodyD = 'M3.2-7.1C8.8-7.1 12.5-3.6 12.5 1C12.5 5.3 8.4 7.8 2.4 7.8-4.2 7.8-9.6 5-12.4.2-14.2-2.6-15.4-5.2-15.6-6.6-13.6-6.9-11.9-6-11-4.9-11.2-6.8-10.5-8.6-9.1-9.6-7.9-7.5-7.8-4.7-8.7-2.6-6.9-1.4-4.9-1.7-3-3.4-.9-5.4 1-7.1 3.2-7.1Z';
  const spoutD = 'M2.6-6.9C.2-10.3-5.5-10.8-8.4-8.8-6.2-6.4-1.5-5.9 2.6-6.9ZM3.2-6.9C4.4-10.8 1.7-12.9-1.4-11.6-1.1-9.2.9-7.5 3.2-6.9Z';
  return '<g class="wbob"><g transform="scale(1.14)">'
    +'<circle class="bb1" cx="-17.5" cy="-2.2" r="1.2" fill="'+accent+'" opacity=".55"/>'
    +'<circle class="bb2" cx="-21" cy="-4.2" r=".85" fill="#fff" opacity=".7"/>'
    +'<ellipse cx="1" cy="9.4" rx="9.6" ry="1.9" fill="#07192e" opacity="'+(isDark?'.34':'.16')+'"/>'
    +(isDark?'<path d="'+bodyD+'" fill="none" stroke="#6fd0ff" stroke-width="2.1" stroke-linejoin="round" opacity=".55"/>':'')
    +'<g class="wsp">'
    +(isDark?'<path d="'+spoutD+'" fill="none" stroke="#6fd0ff" stroke-width="2" stroke-linejoin="round" opacity=".55"/>':'')
    +'<path d="M2.6-6.9C.2-10.3-5.5-10.8-8.4-8.8-6.2-6.4-1.5-5.9 2.6-6.9Z" fill="#fff" stroke="'+navy+'" stroke-width="1.05" stroke-linejoin="round"/>'
    +'<path d="M3.2-6.9C4.4-10.8 1.7-12.9-1.4-11.6-1.1-9.2.9-7.5 3.2-6.9Z" fill="#fff" stroke="'+navy+'" stroke-width="1.05" stroke-linejoin="round"/>'
    +'<path d="M1.8-7.4c-1.4-.9-3.1-1.2-4.6-1M2.5-7.6c-.1-1.2-.6-2.1-1.4-2.8" fill="none" stroke="'+navy+'" stroke-width=".65" stroke-linecap="round"/>'
    +'</g>'
    +'<path d="'+bodyD+'" fill="#46addc"/>'
    +'<path d="M3.2-7.1L11.2-3.4 5.4-.4 1.2-3.6Z" fill="#5ec3ef"/>'
    +'<path d="M11.2-3.4C12.2-2 12.5-.5 12.5 1L12.1 3.1 5.4-.4Z" fill="#52bae8"/>'
    +'<path d="M3.2-7.1L1.2-3.6-3-3.4C-.9-5.4 1-7.1 3.2-7.1Z" fill="#55bce9"/>'
    +'<path d="M1.2-3.6L5.4-.4-.4 3.4-5.6.8-3-3.4Z" fill="#3fa3d3"/>'
    +'<path d="M-3-3.4L-5.6.8-10.8.8-8.7-2.6C-6.9-1.4-4.9-1.7-3-3.4Z" fill="#3596c6"/>'
    +'<path d="M-8.7-2.6L-10.8.8-12.4.2C-14.2-2.6-15.4-5.2-15.6-6.6-13.6-6.9-11.9-6-11-4.9-11.2-6.8-10.5-8.6-9.1-9.6-7.9-7.5-7.8-4.7-8.7-2.6Z" fill="#3b9ece"/>'
    +'<path d="M12.1 3.1C9.5 1.8 6 1.8 2.6 3.2L-7.2 4.3C-4.5 6.6-.9 7.8 2.4 7.8 7.8 7.8 11.6 5.8 12.1 3.1Z" fill="#fff"/>'
    +'<path d="M7.8 2.1L4.6 7.7 1 7.7 2.6 3.2Z" fill="#e6f0f9"/>'
    +'<path d="M1 7.7L-3.8 6.6-7.2 4.3 2.6 3.2Z" fill="#dce9f5"/>'
    +'<path d="M12.1 3.1C9.6 1.8 6.2 1.8 2.8 3.1" fill="none" stroke="'+navy+'" stroke-width=".9" stroke-linecap="round"/>'
    +'<path d="M2.8 3.1C.8 2.5-2.6 2.8-5.4 3.9-6 4.2-5.9 5.1-4.8 5.4-2.4 5.9.8 5.4 2.9 4.3" fill="#46addc" stroke="'+navy+'" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>'
    +'<path d="'+bodyD+'" fill="none" stroke="'+navy+'" stroke-width="1.15" stroke-linejoin="round"/>'
    +'<path d="M5.4-1.5V1.2" fill="none" stroke="'+navy+'" stroke-width="1.35" stroke-linecap="round"/>'
    +'</g></g>';
}

// Build smooth cruise trajectory and unified single-clock CSS keyframes with exact vx=0 instant turning.
function buildCruise(days, xFn, yFn) {
  const byRow = new Map();
  for (const d of days) {
    if (!d.level) continue;
    if (!byRow.has(d.index)) byRow.set(d.index, []);
    byRow.get(d.index).push(d);
  }
  const rows = [...byRow.keys()].sort((a,b)=>a-b);
  if (!rows.length) return null;

  const stops = [];
  let prevEndX = null, prevDir = -1;
  rows.forEach((rIdx, i) => {
    const asc = byRow.get(rIdx).slice().sort((a,b)=>a.dom-b.dom);
    const minX = xFn(asc[0].dom)+7, maxX = xFn(asc.at(-1).dom)+7;
    let dir;
    if (prevEndX === null) {
      dir = 1;
    } else if (asc.length === 1) {
      const dx = minX - prevEndX;
      dir = Math.abs(dx) > 4 ? (dx > 0 ? 1 : -1) : -prevDir;
    } else {
      const dLeft = Math.abs(minX - prevEndX), dRight = Math.abs(maxX - prevEndX);
      dir = Math.abs(dLeft - dRight) < 20 ? -prevDir : (dLeft <= dRight ? 1 : -1);
    }
    const ordered = dir === 1 ? asc : asc.slice().reverse();
    for (const d of ordered) {
      stops.push({cx: xFn(d.dom)+7, cy: yFn(d.index)+7, x: xFn(d.dom), y: yFn(d.index), level: d.level, dir, rowPos: i});
    }
    prevEndX = stops.at(-1).cx;
    prevDir = dir;
  });

  const cubic = (p0,p1,p2,p3,t) => {
    const u=1-t;
    return [
      u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],
      u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]
    ];
  };

  const first = stops[0];
  let cur = [Math.max(48, Math.min(600, first.cx - first.dir * 22)), first.cy - 2];
  let dPath = 'M'+r1(cur[0])+' '+r1(cur[1]);
  let total = 0;
  let curDir = first.dir;
  const samples = [{x: cur[0], y: cur[1], s: 0, dir: curDir, force: true}];

  stops.forEach((st, idx) => {
    const next = [st.cx, st.cy];
    let c1, c2;
    if (idx === 0) {
      c1 = [cur[0] + st.dir * 8, cur[1]];
      c2 = [next[0] - st.dir * 8, next[1]];
    } else {
      const prev = stops[idx - 1];
      if (prev.rowPos === st.rowPos) {
        const dx = next[0] - cur[0];
        const amp = Math.abs(dx) <= 35 ? 1.2 : Math.min(3.2, Math.abs(dx) * 0.065);
        const wave = (idx % 2 ? 1 : -1) * amp;
        c1 = [cur[0] + dx * 0.35, cur[1] + wave];
        c2 = [cur[0] + dx * 0.65, next[1] + wave];
      } else {
        const dy = next[1] - cur[1];
        const leadOut = Math.max(50, Math.min(602, cur[0] + prev.dir * 14));
        const leadIn = Math.max(50, Math.min(602, next[0] - st.dir * Math.min(32, Math.abs(next[0] - cur[0]) * 0.3 + 14)));
        c1 = [leadOut, cur[1] + dy * 0.48];
        c2 = [leadIn, next[1] - dy * 0.12];
      }
    }

    const STEPS = 28;
    let prevPt = cur;
    for (let s = 1; s <= STEPS; s++) {
      const pt = cubic(cur, c1, c2, next, s / STEPS);
      const ds = Math.hypot(pt[0] - prevPt[0], pt[1] - prevPt[1]);
      const dx = pt[0] - prevPt[0];
      total += ds;
      let flipped = false;
      if (Math.abs(dx) > 0.06) {
        const instDir = dx > 0 ? 1 : -1;
        if (instDir !== curDir) {
          samples.at(-1).force = true;
          curDir = instDir;
          flipped = true;
        }
      }
      samples.push({x: pt[0], y: pt[1], s: total, dir: curDir, force: flipped || s === STEPS});
      prevPt = pt;
    }
    st.dist = total;
    dPath += 'C'+r1(c1[0])+' '+r1(c1[1])+','+r1(c2[0])+' '+r1(c2[1])+','+r1(next[0])+' '+r1(next[1]);
    cur = next;
  });

  const safeTotal = Math.max(1, total);
  const CRUISE_PCT = 85;
  const dur = Math.max(12, Math.min(26, Math.round(8 + Math.sqrt(stops.length) * 2.1)));
  const mouthLead = (10 / safeTotal) * CRUISE_PCT;
  for (const st of stops) {
    st.pct = r2(Math.max(0.4, (st.dist / safeTotal) * CRUISE_PCT - mouthLead));
  }

  const kfPts = [];
  let lastS = -999;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    if (p.force || p.s - lastS >= 15 || i === samples.length - 1) {
      kfPts.push(p);
      lastS = p.s;
    }
  }

  let moveKf = '@keyframes wmove{';
  let lastPct = -1;
  for (const p of kfPts) {
    let pct = r2((p.s / safeTotal) * CRUISE_PCT);
    if (pct <= lastPct) pct = r2(lastPct + 0.05);
    if (pct > CRUISE_PCT) pct = CRUISE_PCT;
    moveKf += pct+'%{transform:translate('+r1(p.x)+'px,'+r1(p.y)+'px) scaleX('+p.dir+')}';
    lastPct = pct;
  }
  const endPt = kfPts.at(-1), startPt = kfPts[0];
  moveKf += (CRUISE_PCT+12)+'%{transform:translate('+r1(endPt.x)+'px,'+r1(endPt.y)+'px) scaleX('+endPt.dir+')}'
    +'100%{transform:translate('+r1(startPt.x)+'px,'+r1(startPt.y)+'px) scaleX('+startPt.dir+')}}';

  return {stops, dPath, dur, CRUISE_PCT, moveKf};
}

function render(chart,theme,detail=false){
  const isDark = theme === 'dark';
  const {bg,panel,stripe,edge,ink,sub,accent,tint,colors}=themes[theme];
  const {days,months,start,end,active,longest}=chart;
  const w=760,h=detail?174+months.length*DETAIL_GRID.dy:112;
  const range=label(start)+' – '+label(end);
  const title='ChatGPT Activity | '+active+' active '+(active===1?'day':'days');
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-labelledby="t d">',
    '<title id="t">'+title+'</title><desc id="d">'+range+' (JST). Blue shows relative activity across Chat, Codex and Work, including estimates. Gray means unknown.</desc>',
    '<rect x=".5" y=".5" rx="12" width="759" height="'+(h-1)+'" fill="'+bg+'" stroke="'+edge+'"/>',
    '<g font-family="Segoe UI,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif">'];
  const text=(x,y,s,size,fill=ink,weight=400,anchor='start')=>parts.push(
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+s+'</text>');
  const line=(d,op)=>parts.push('<path d="'+d+'" fill="none" stroke="'+edge+'"'+(op?' opacity="'+op+'"':'')+'/>');
  const box=(x,y,w,h,color,r=2)=>parts.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>');
  const cells=colors.map(()=>'');

  if(!detail){
    parts.push(
      '<path fill="'+tint+'" d="M12 1H106L74 111H12Q1 111 1 100V12Q1 1 12 1Z"/>',
      '<path fill="'+accent+'" d="M18 1h42l-4 4H14zm46 0h7l-4 4h-7z"/>',
      '<path d="M106 1L74 111" fill="none" stroke="'+edge+'" opacity=".8"/>',
      '<image x="21" y="29" width="54" height="54" xlink:href="data:image/png;base64,'+codexIcon+'"/>');
    text(104,40,'ChatGPT',22,ink,700);
    text(104,63,'Activity',20,accent,700);
    text(104,86,'6 months · JST',12.5,sub,500);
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
    cells.forEach((p,i)=>{if(p)parts.push('<path fill="'+colors[i]+'" d="'+p+'"/>');});
  } else {
    const x=n=>DETAIL_GRID.x0+(n-1)*DETAIL_GRID.dx, y=i=>DETAIL_GRID.y0+i*DETAIL_GRID.dy;
    const cruise=buildCruise(days,x,y);

    if (cruise) {
      const {stops,dur,CRUISE_PCT,moveKf}=cruise;
      const rEnd=CRUISE_PCT+10, rReset=CRUISE_PCT+14;
      const css=[
        '.wmove{animation:wmove '+dur+'s linear infinite}',
        '.wbob{animation:wbob .85s ease-in-out infinite alternate}',
        '.wsp{transform-origin:3px -6.9px;animation:wsp .52s ease-in-out infinite alternate}',
        '.bb1{animation:bb .8s ease-out infinite}',
        '.bb2{animation:bb .8s ease-out -.4s infinite}',
        '.wfade{animation:wfade '+dur+'s linear infinite}',
        '.pbar{transform-origin:28px 11px;animation:pbar '+dur+'s linear infinite}',
        '.pfin{animation:pfin '+dur+'s linear infinite}',
        '.cur{animation:cur 1.2s linear infinite}',
        '.sp{animation:spop '+dur+'s ease-out infinite backwards}',
        moveKf,
        '@keyframes wbob{0%{transform:translateY(-1.3px) rotate(-2.2deg)}100%{transform:translateY(1.3px) rotate(2.2deg)}}',
        '@keyframes wsp{0%{transform:rotate(-5deg) scaleY(.94)}100%{transform:rotate(6deg) scaleY(1.05)}}',
        '@keyframes bb{0%{opacity:.7;transform:translate(0,0) scale(.8)}100%{opacity:0;transform:translate(-5px,-3px) scale(1.3)}}',
        '@keyframes cur{to{stroke-dashoffset:-14}}',
        '@keyframes wfade{0%{opacity:0}2%,'+(CRUISE_PCT+9)+'%{opacity:1}'+(CRUISE_PCT+11.8)+'%,100%{opacity:0}}',
        '@keyframes spop{0%{opacity:0;transform:scale(.3)}1%{opacity:1;transform:scale(1.12)}3.6%,100%{opacity:0;transform:scale(1.55)}}',
        '@keyframes pbar{0%{transform:scaleX(0);fill:'+accent+'}'+CRUISE_PCT+'%{transform:scaleX(1);fill:#35c9ff}'
          +(CRUISE_PCT+2)+'%,'+(CRUISE_PCT+9.5)+'%{transform:scaleX(1);fill:#ff7eb8}'+(CRUISE_PCT+13)+'%,100%{transform:scaleX(0);fill:'+accent+'}}',
        '@keyframes pfin{0%,'+(CRUISE_PCT-.4)+'%{opacity:0}'+(CRUISE_PCT+1)+'%,'+(CRUISE_PCT+9.5)+'%{opacity:1}'+(CRUISE_PCT+12.5)+'%,100%{opacity:0}}'
      ];

      stops.forEach((st,i)=>{
        const p0=r2(Math.max(0.1, st.pct-0.35)), p1=r2(st.pct+0.35);
        css.push('.v'+i+'{animation:v'+i+' '+dur+'s linear infinite}'
          +'@keyframes v'+i+'{0%,'+p0+'%{opacity:0}'+p1+'%,'+rEnd+'%{opacity:.78}'+rReset+'%,100%{opacity:0}}');
      });
      css.push('@media(prefers-reduced-motion:reduce){.wmove,.wbob,.wsp,.bb1,.bb2,.wfade,.pbar,.pfin,.cur,.sp,[class^="v"]{animation:none!important}.wh{display:none}}');
      parts.push('<style>'+css.join('')+'</style>');
    }

    // Unified Top Dashboard Dock (Official Codex Icon + Brand + KPIs + Date Range + Live Pyroxene Sync)
    parts.push(
      '<path fill="'+tint+'" d="M12 1H208L186 86H1V12Q1 1 12 1Z"/>',
      '<path fill="'+tint+'" d="M510 1h238Q759 1 759 12v74H488Z" opacity=".48"/>',
      '<path fill="'+accent+'" d="M18 1h42l-4 4H14zm46 0h7l-4 4h-7z"/>',
      '<path d="M208 1L186 86" fill="none" stroke="'+edge+'" opacity=".8"/>',
      '<image x="20" y="19" width="48" height="48" xlink:href="data:image/png;base64,'+codexIcon+'"/>');
    text(80,32,'ChatGPT',20,ink,700);
    text(80,52,'Activity',17,accent,700);
    text(81,70,'6 months · JST',11.5,sub,500);

    text(234,44,active,27,ink,700);
    text(234,63,active===1?'Active day':'Active days',12.5,sub,500);
    box(234,71,20,2.6,accent,1.3);

    line('M332 20l-10 48','.75');

    parts.push('<text x="350" y="44" font-size="27" fill="'+ink+'" font-weight="700">'+longest+'<tspan dx="4.5" font-size="12.5" fill="'+accent+'" font-weight="600">'+(longest===1?'day':'days')+'</tspan></text>');
    text(350,63,'Best streak',12.5,sub,500);
    box(350,71,20,2.6,colors[2],1.3);

    text(738,31,range+' · JST',12.5,sub,500,'end');
    if (cruise) {
      parts.push('<g transform="translate(534 44)">'
        +'<rect x="0" y="0" width="204" height="22" rx="11" fill="'+panel+'" stroke="'+edge+'"/>'
        +pyroxene(15, 11, 6.2, 4)
        +'<rect x="28" y="8" width="128" height="6" rx="3" fill="'+colors[0]+'"/>'
        +'<rect class="pbar" x="28" y="8" width="128" height="6" rx="3" fill="'+accent+'"/>'
        +'<text x="191" y="14.8" font-size="9.5" font-weight="700" letter-spacing=".8" fill="'+sub+'" text-anchor="end">SYNC</text>'
        +'<circle class="pfin" cx="15" cy="11" r="8.2" fill="none" stroke="#ff7eb8" stroke-width="1.4" opacity="0"/>'
        +'</g>');
    } else {
      parts.push('<g transform="translate(584 44)">'
        +'<rect x="0" y="0" width="154" height="22" rx="11" fill="'+panel+'" stroke="'+edge+'"/>'
        +pyroxene(15, 11, 6, 2)
        +'<text x="141" y="14.8" font-size="10" font-weight="600" letter-spacing=".6" fill="'+sub+'" text-anchor="end">STANDBY</text>'
        +'</g>');
    }

    line('M1 86h758','.85');

    let ticks='';
    for(const n of [1,5,10,15,20,25,31]){text(x(n)+7,106,n,11.5,sub,600,'middle');ticks+='M'+(x(n)+7)+' 110.5v3';}
    line(ticks,'.85');
    parts.push('<text x="738" y="106" font-size="11" fill="'+sub+'" font-weight="600" letter-spacing=".8" text-anchor="end">ACTIVE</text>');
    months.forEach(({name,count},i)=>{
      if(i%2===1) box(16,y(i)-4,728,22,stripe,5);
      text(22,y(i)+12,name,13.5,ink,600);
      box(614,y(i)+4,90,6,colors[0],3);
      if(count) box(614,y(i)+4,Math.max(4,Math.round(count/31*90)),6,accent,3);
      text(738,y(i)+12,count||'–',13.5,count?ink:sub,700,'end');
    });
    for(const d of days)cells[d.level]+='M'+x(d.dom)+' '+y(d.index)+'h14v14h-14z';
    cells.forEach((p,i)=>{if(p)parts.push('<path fill="'+colors[i]+'" d="'+p+'" stroke="'+colors[i]+'" stroke-width=".8" stroke-linejoin="round"/>');});

    if (cruise) {
      const {stops,dPath,dur}=cruise;
      parts.push('<path class="cur" d="'+dPath+'" fill="none" stroke="'+accent+'" stroke-width=".95" stroke-dasharray="2.5 4.5" stroke-linecap="round" opacity=".18"/>');
      for(let i=0;i<stops.length;i++){
        const st=stops[i];
        const delay=r2((st.pct/100)*dur);
        parts.push(pyroxene(st.cx,st.cy,5.1,st.level)
          +'<rect class="v'+i+'" x="'+(st.x-.6)+'" y="'+(st.y-.6)+'" width="15.2" height="15.2" rx="2" fill="'+bg+'" opacity="0"/>'
          +'<g transform="translate('+st.cx+' '+st.cy+')"><path class="sp" style="animation-delay:'+delay+'s" d="M0-6.5L1.6-1.6 6.5 0 1.6 1.6 0 6.5-1.6 1.6-6.5 0-1.6-1.6Z" fill="'+(st.level>=3?'#ff9ce3':'#6be6ff')+'"/></g>');
      }
      const last=stops.at(-1);
      parts.push('<g class="pfin" transform="translate('+last.cx+' '+last.cy+')" opacity="0">'
        +'<circle r="15.5" fill="none" stroke="#ff85c0" stroke-width="1.5" stroke-dasharray="4 3"/>'
        +'<path d="M0-19l1.3-3.2L4.5-23.5l-3.2-1.3L0-28l-1.3 3.2-3.2 1.3 3.2 1.3z" fill="#ff85c0" transform="translate(12 4) scale(.7)"/>'
        +'</g>');
      // Static SVG readers skip the animation and would clip the whale at (0, 0).
      parts.push('<g class="wh"><g class="wfade" opacity="0"><g class="wmove">'+whaleSprite(isDark,accent)+'</g></g></g>');
    }

    line('M20 '+(h-46)+'h720','.85');
    parts.push('<text x="22" y="'+(h-17)+'" font-size="13.5" fill="'+sub+'" font-weight="500"><tspan fill="'+ink+'" font-weight="700">'+active+'</tspan> of '+days.length+' days active</text>');
    text(202,h-17,'Chat + Codex + Work · Includes estimates',12,sub,500);
    box(482,h-29,14,14,colors[0],2.5);
    text(502,h-17,'Unknown',12.5,sub,500);
    line('M570 '+(h-28)+'v12','.85');
    text(612,h-17,'Less',12.5,sub,500,'end');
    colors.slice(1).forEach((c,i)=>{
      box(621+i*20,h-29,14,14,c,2.5);
      parts.push(pyroxene(628+i*20,h-22,4.6,i+1));
    });
    text(705,h-17,'More',12.5,sub,500);
  }
  return parts.join('')+'</g></svg>\n';
}

function readme(old,chart) {
  const picture=(name,alt)=>'<picture><source media="(prefers-color-scheme: dark)" srcset="assets/'+name+'-dark.svg"><img width="100%" alt="'+alt+'" src="assets/'+name+'.svg"></picture>';
  const alt='ChatGPT Activity · '+chart.active+' active '+(chart.active===1?'day':'days')+' in six months · Chat, Codex and Work in Japan time, including estimates. Gray indicates unknown usage';
  const block=['<!-- CODEX-BADGE:START -->','<!-- CODEX-TOKEN-ACTIVITY:START -->',
    picture('codex-token-activity',alt),
    '<!-- CODEX-TOKEN-ACTIVITY:END -->','<!-- CODEX-BADGE:END -->'].join('\n');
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
  const target=process.argv[2];
  if(target && fs.realpathSync(target)===fs.realpathSync(path.join(__dirname,'..')) &&
     fs.existsSync(path.join(__dirname,'server-activity.cjs'))) {
    console.log('Server-managed profile. Local checkout left unchanged.');
  } else {
    generate(...process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
  }
}
