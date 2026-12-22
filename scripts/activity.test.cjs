const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os'), z=require('node:zlib');
const {readActivity}=require('./read-activity.cjs');
const {calendar,render,readme,generate}=require('./render-activity.cjs');

test('JST boundaries, archives, duplicate sessions, incomplete tail and four levels',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'codex-activity-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const events=['2026-03-07T14:59:59Z','2026-03-07T15:00:00Z','2026-05-02T00:00:00Z',
    '2026-06-02T00:00:00Z','2026-09-07T14:59:59Z','2026-09-07T15:00:00Z'].map((timestamp,i)=>
    JSON.stringify({timestamp,payload:{type:'token_count',info:{last_token_usage:{total_tokens:10000+i}}}}));
  for (const name of ['sessions','archived_sessions']) fs.mkdirSync(path.join(root,name));
  const log=path.join(root,'sessions','rollout-example.jsonl');
  fs.writeFileSync(log,events.join('\n')+'\n{"type":"token_count"');
  const archive=path.join(root,'archived_sessions','rollout-example.jsonl.zst');
  fs.writeFileSync(archive,z.zstdCompressSync(events.slice(0,3).join('\n')));
  const data=await readActivity(root,'2026-03-08','2026-09-07');
  assert.deepEqual(data.levels,{'2026-03-08':1,'2026-05-02':2,'2026-06-02':3,'2026-09-07':4});
  fs.writeFileSync(log,'');
  assert.equal((await readActivity(root,'2026-03-08','2026-03-09')).levels['2026-03-08'],1);
  fs.writeFileSync(archive,'invalid');
  await assert.rejects(generate(root,root,'2026-09-07'));
  fs.unlinkSync(archive);
  await assert.rejects(readActivity(root,'2026-03-08','2026-09-07'),/No readable/);
});
test('six rolling months, leap year, chart bounds and privacy',()=>{
  for(const [end,first] of Object.entries({'2024-08-31':'2024-03-01','2024-02-29':'2023-08-30',
    '2026-09-07':'2026-03-08','2026-12-12':'2026-06-13','2027-01-01':'2026-07-02'})){
    const c=calendar(end,{});
    assert.equal(c.days[0].date,first);
    assert.equal(c.days.at(-1).date,end);
    assert.equal(c.active,0);
    assert.ok(c.days.every(d=>d.col<=27 && d.row<=6 && d.dom<=31));
    for (const mode of ['light','dark']) for(const detail of [false,true]){
      const svg=render(c,mode,detail);
      assert.match(svg,/<title id="t">ChatGPT Activity \| /);
      assert.match(svg,/Chat, Codex and Work, including estimates/);
      assert.doesNotMatch(svg,/data-tokens|[0-9][0-9,.]*\s+tokens|<script|href="(?!data:image\/png;base64,)/i);
      const icon=fs.readFileSync(path.join(__dirname,'../assets/codex-icon.png')).toString('base64');
      assert.ok(svg.includes('data:image/png;base64,'+icon));
      assert.ok(svg.length < (detail?14000:8500)+icon.length);
    }
  }
});
test('monthly counts, consecutive days, both themes and legacy README migration',()=>{
  const c=calendar('2026-12-12',{'2026-10-31':1,'2026-11-01':3,'2026-11-05':2});
  assert.equal(c.longest,2);
  assert.equal(c.active,3);
  assert.equal(c.months.at(-2).count,2);
  const old='Intro\n## Codex Token Activity\n\n<!-- CODEX-TOKEN-ACTIVITY:START -->\nold\n<!-- CODEX-TOKEN-ACTIVITY:END -->\nBio';
  const next=readme(old,c);
  assert.ok(next.startsWith('Intro\n<!-- CODEX-BADGE:START -->') && next.endsWith('Bio'));
  assert.doesNotMatch(next,/<details|<summary/);
  assert.match(next,/ChatGPT Activity · 3 active days in six months · Chat, Codex and Work in Japan time, including estimates/);
  assert.match(next,/codex-token-activity-dark\.svg[\s\S]*width="100%"[\s\S]*3 active days/);
  assert.equal(readme(next,c),next);
  assert.equal(readme(next.replace(/<!-- CODEX-TOKEN-ACTIVITY:START -->[\s\S]*?<!-- CODEX-TOKEN-ACTIVITY:END -->/,old),c),next);
  assert.throws(()=>readme('foreign document',c));
});

test('both cards show every day once, including 28-column ranges',()=>{
  for(const end of ['2026-12-12','2026-08-31','2024-02-29','2025-12-31']){
    const days=calendar(end,{}).days;
    const all=calendar(end,Object.fromEntries(days.map(d=>[d.date,4])));
    for(const detail of [false,true]){
      const svg=render(all,'dark',detail);
      const squares=[...svg.matchAll(/M(\d+) (\d+)h(8|14)v\3h-\3z/g)];
      assert.equal(squares.length,days.length);
      assert.equal(new Set(squares.map(m=>m[0])).size,days.length);
      assert.ok(squares.every(([,x,y])=>detail?+x>=70&&+x<=580&&+y>=73:+x>=450&&+x<=727&&+y<=82));
      assert.ok(svg.includes('JST'));
    }
  }
});
