// npm run verify:code — runs every JavaScript / Node.js riddle in the Coding Challenge and checks the answer marked correct.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CODE_BANK } from '../src/modules/games/codeBank.js';

const dir = mkdtempSync(path.join(tmpdir(), 'riddles-'));
const norm = (s: string) => s.replace(/\s+/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']').replace(/\{ /g, '{').replace(/ \}/g, '}').replace(/'/g, '"').trim();
let ok = 0, bad = 0, skipped = 0;
for (const [i, r] of CODE_BANK.entries()) {
  if (r.lang !== 'JavaScript' && r.lang !== 'Node.js') { skipped++; continue; }
  let code = r.q;
  if (code.includes('// sleigh.js')) {
    writeFileSync(path.join(dir, 'sleigh.js'), "exports = { ready: true };\n");
    code = "console.log(require('./sleigh'));";
  }
  if (code.includes('// on Linux / macOS')) code = code.replace("require('node:path')", "require('node:path').posix");
  const file = path.join(dir, `r${i}.cjs`);
  writeFileSync(file, code);
  let out: string;
  try { out = execFileSync(process.execPath, [file], { cwd: dir, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { out = `THREW: ${(e as { stderr?: string }).stderr?.split('\n').find((l) => /Error/.test(l)) ?? e}`; }
  const expected = r.options[r.answer];
  const match = norm(out).replace(/"/g, '') === norm(expected).replace(/"/g, '');
  match ? ok++ : bad++;
  console.log(`${match ? 'OK  ' : 'DIFF'} #${i} [${r.lang}] expected ${JSON.stringify(expected)}  got ${JSON.stringify(out.trim())}`);
}
console.log(`\n${ok} match, ${bad} to review, ${skipped} non-JS skipped`);
process.exit(bad ? 1 : 0);
