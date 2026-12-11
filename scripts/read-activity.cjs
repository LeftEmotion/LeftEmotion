// Stream local Codex logs. Never emit chat text, paths, or token counts.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const readline = require('node:readline');
const { pipeline } = require('node:stream/promises');

async function* files(dir) {
  for (const entry of await fs.promises.readdir(dir, {withFileTypes:true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(file);
    else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(file)) yield file;
  }
}

async function readActivity(root, from, to) {
  const seen = new Set(), days = new Map();
  let sessions = 0, latest = '';
  for (const folder of ['sessions','archived_sessions']) {
    const dir = path.join(root, folder);
    if (!fs.existsSync(dir)) continue;
    for await (const file of files(dir)) {
      sessions++;
      const id = path.basename(file).replace(/\.jsonl(?:\.zst)?$/, '').slice(-36);
      const streams = [fs.createReadStream(file)];
      if (file.endsWith('.zst')) streams.push(zlib.createZstdDecompress());
      await pipeline(...streams, async function consume(input) {
        const lines = readline.createInterface({input, crlfDelay:Infinity});
        for await (const line of lines) {
          if (!line.includes('"token_count"')) continue;
          let row;
          try { row = JSON.parse(line); } catch { continue; } // Incomplete live log tail.
          if (row.payload?.type !== 'token_count') continue;
          const usage = row.payload.info?.last_token_usage;
          const total = usage?.total_tokens, time = Date.parse(row.timestamp);
          if (!Number.isSafeInteger(total) || total <= 0 || !Number.isFinite(time)) continue;
          const day = new Date(time + 9*3600000).toISOString().slice(0,10);
          if (day > to) continue;
          if (day > latest) latest = day;
          if (day < from) continue;
          const key = [id,time,total,usage.input_tokens,usage.cached_input_tokens,
            usage.output_tokens,usage.reasoning_output_tokens].join('/');
          if (seen.has(key)) continue;
          seen.add(key);
          days.set(day, (days.get(day) || 0) + total);
        }
      });
    }
  }
  if (!latest) throw new Error('No readable usage events. Retaining previous chart.');
  const values = [...days.values()].sort((a,b)=>a-b);
  const cuts = [0.25,0.5,0.75].map(q=>values[Math.ceil(values.length*q)-1]);
  const levels = Object.fromEntries([...days].sort().map(([date,value]) =>
    [date,1+cuts.filter(cut=>value>cut).length]));
  return {sessions, latest, levels};
}

module.exports = { readActivity };
if (require.main === module) {
  readActivity(...process.argv.slice(2)).then(data=>console.log(JSON.stringify(data)))
    .catch(err=>{ console.error('Cannot read local Codex activity:',err.code || err.message); process.exitCode=1; });
}
