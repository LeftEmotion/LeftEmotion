'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {parseDaily,outputs,generateDaily,priorSnapshot,fromDaily}=require('./server-activity.cjs');
const now='2026-12-22';
test('only positive daily integer totals can enter the renderer',()=>{
  for (const raw of ['null','[]','{}','{"prompt":1}','{"2026-12-01":0}','{"2026-02-30":1}','{"2026-12-23":1}','{"2026-12-01":"5"}'])
    assert.throws(()=>parseDaily(raw,now));
});
test('rebuild without totals, unknown dates, no silent loss and no raw counts',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'activity-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'assets'));
  const sample={'2026-10-10':123456789,'2026-11-12':6000,'2026-11-13':7000};
  const chart=fromDaily(sample,'2026-12-12');
  const files=outputs(chart,'<!-- CODEX-BADGE:START -->old<!-- CODEX-BADGE:END -->');
  for (const [name,value] of Object.entries(files)) {
    assert.ok(!value.includes('123456789'));
    if(name.includes('token-activity'))assert.match(value,/Unknown/);
    fs.writeFileSync(path.join(dir,name),value);
  }
  assert.equal(priorSnapshot(files['assets/codex-token-activity.svg']).recorded.size,3);
  assert.equal(generateDaily(dir,null,now),'unchanged');
  assert.equal(generateDaily(dir,sample,now),'stale');
  assert.throws(()=>generateDaily(dir,{[now]:4},now),/lose recorded/);
  assert.equal(generateDaily(dir,{...sample,[now]:4},now),'changed');
  assert.equal(generateDaily(dir,{...sample,[now]:4},now),'unchanged');
});
test('recovers history from legacy teal v1 SVG and upgrades cleanly via baseline',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'activity-legacy-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'assets'));
  const legacySvg='<svg><title id="t">Codex token activity | 2 active days</title>'
    +'<desc id="d">Jun 13, 2026 – Dec 12, 2026 (JST).</desc>'
    +'<path fill="#dfebf2" d="M70 73h14v14h-14z"/>'
    +'<path fill="#48c4af" d="M223 165h14v14h-14z"/>'
    +'<path fill="#00675f" d="M257 188h14v14h-14z"/></svg>';
  const snap=priorSnapshot(legacySvg);
  assert.equal(snap.to,'2026-12-12');
  assert.deepEqual(snap.levels,{'2026-10-10':2,'2026-11-12':4});
  fs.writeFileSync(path.join(dir,'README.md'),'<!-- CODEX-BADGE:START -->old<!-- CODEX-BADGE:END -->');
  for(const f of ['codex-badge.svg','codex-badge-dark.svg','codex-token-activity-dark.svg'])
    fs.writeFileSync(path.join(dir,'assets',f),'old');
  fs.writeFileSync(path.join(dir,'assets/codex-token-activity.svg'),legacySvg);
  assert.equal(generateDaily(dir,null,now),'changed');
  assert.deepEqual(priorSnapshot(fs.readFileSync(path.join(dir,'assets/codex-token-activity.svg'),'utf8')).levels,snap.levels);
  assert.equal(generateDaily(dir,null,now),'unchanged');
});
