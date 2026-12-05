// Content checker. Run from the repo folder:   node tools/verify.mjs
// 1. Reads every content file and checks required fields and tags.
// 2. Runs each code question and confirms the output matches the keyed answer.
// 3. Checks that no answer letter dominates a quiz.
// Exits with code 1 if anything fails, so it can run on every push.
import fs from 'node:fs';
import path from 'node:path';
import { parseYAML, BIG_IDEAS } from '../assets/js/content.js';
import { runJS, runAP, runKarel, runRobot } from './run.mjs';
import { parseWorld, worldToText } from '../assets/js/grid.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const C = p => path.join(ROOT, 'content', p);
const read = p => parseYAML(fs.readFileSync(p, 'utf8'));
const fails = [], warns = [];
let verified = 0, conceptual = 0, total = 0, verifiedExamples = 0, frqCount = 0, frqRuns = 0;
const LETTERS = ['A', 'B', 'C', 'D'];
const DIFF = ['recall', 'application', 'analysis'];
const LANGS = ['js', 'ap', 'karel', 'robot', 'none'];
const ids = new Set();
const blind = [];

const strip = s => String(s ?? '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
const outText = out => out.join('\n').replace(/\s+/g, ' ').trim();

function runFor(q, code, lang, inputs, world) {
  const opts = { inputs: inputs || q.inputs || [] };
  if (lang === 'ap') return runAP(code, opts);
  if (lang === 'karel') return runKarel(code, world || q.world, opts);
  if (lang === 'robot') return runRobot(code, world || q.world, opts);
  return runJS(code, opts);
}

function matchesChoice(c, out) {
  if (c.out != null) {
    const want = String(c.out).replace(/\n$/, '').split('\n').map(s => s.trimEnd());
    return want.length === out.length && want.every((w, k) => w === out[k].trimEnd());
  }
  return strip(c.text) === outText(out);
}

function check(q, where) {
  total++;
  const tag = `${where} ${q.id || '(no id)'}`;
  const err = m => fails.push(`${tag}: ${m}`);
  for (const k of ['id', 'prompt', 'choices', 'answer']) if (q[k] == null) err(`missing ${k}`);
  if (!q.id) return;
  if (ids.has(q.id)) err('duplicate id'); ids.add(q.id);
  const scored = q.source !== 'check';
  if (scored) {
    for (const k of ['unit', 'bigIdea', 'difficulty', 'type', 'lang']) if (q[k] == null) err(`missing tag ${k}`);
    if (q.source === 'quiz' && q.lesson == null) err('missing tag lesson');
    if (!(q.bigIdea in BIG_IDEAS)) err(`unknown bigIdea ${q.bigIdea}`);
    if (!DIFF.includes(q.difficulty)) err(`difficulty must be one of ${DIFF.join(', ')}`);
    const letters = Object.keys(q.choices || {});
    if (letters.join('') !== 'ABCD') err('needs exactly four choices A, B, C, D');
  }
  if (!LANGS.includes(q.lang || 'none')) err(`unknown lang ${q.lang}`);
  const keys = Array.isArray(q.answer) ? q.answer.map(String) : [String(q.answer)];
  if ((q.type || 'single') === 'selectTwo' ? keys.length !== 2 : keys.length !== 1) err('answer count does not match type');
  for (const k of keys) if (!q.choices?.[k]) err(`answer ${k} is not a choice`);
  for (const [L, c] of Object.entries(q.choices || {})) {
    if (!c || (c.text == null && c.code == null && c.world == null && c.out == null)) err(`choice ${L} is empty`);
    if (!c?.why) err(`choice ${L} has no explanation`);
  }
  blind.push(q);

  // ---- run the code ----
  const v = q.verify;
  if (v === 'none') { conceptual++; return; }
  const lang = q.lang || (q.code ? 'js' : 'none');
  try {
    if (v && v.program) {
      let got = null;
      const answer = x => { got = (Array.isArray(x) ? x : [x]).map(String).sort(); };
      const answerByText = t => {
        const hits = Object.entries(q.choices).filter(([, c]) => strip(c.text) === strip(t)).map(([L]) => L);
        if (hits.length !== 1) throw new Error(`answerByText(${JSON.stringify(t)}) matched ${hits.length} choices`);
        answer(hits[0]);
      };
      const fn = new Function('q', 'choices', 'runJS', 'runAP', 'runKarel', 'runRobot', 'parseWorld', 'worldToText', 'answer', 'answerByText', 'strip', v.program);
      fn(q, q.choices, runJS, runAP, runKarel, runRobot, parseWorld, worldToText, answer, answerByText, strip);
      if (!got) return err('verify program did not call answer()');
      if (got.join(',') !== keys.slice().sort().join(',')) return err(`KEY MISMATCH: program says ${got.join(',')}, key says ${keys.join(',')}`);
      verified++; return;
    }
    if (!q.code) { if (lang === 'none') { conceptual++; return; } return err('no code to run; add verify: none or a verify program'); }
    const code = q.code + (v && v.append ? '\n' + v.append : '');
    const r = runFor(q, code, lang);
    if (r.error) return err(`code threw: ${r.error.message}`);
    if (r.timedOut) return err('code never finished (infinite loop?)');
    let out = r.out;
    if (v && v.expect === 'world') {
      const final = worldToText(r.api.world);
      const hits = Object.entries(q.choices).filter(([, c]) => c.world && worldToText(parseWorld(c.world)) === final).map(([L]) => L);
      if (hits.length !== 1 || hits[0] !== keys[0]) return err(`KEY MISMATCH: final world matches ${hits.join(',') || 'no choice'}, key says ${keys[0]}\n${final}`);
      verified++; return;
    }
    const hits = Object.entries(q.choices).filter(([, c]) => matchesChoice(c, out)).map(([L]) => L);
    if (hits.length !== 1) return err(`output ${JSON.stringify(out)} matches ${hits.length ? 'choices ' + hits.join(',') : 'no choice'}`);
    if (hits[0] !== keys[0]) return err(`KEY MISMATCH: output ${JSON.stringify(out)} is choice ${hits[0]}, key says ${keys[0]}`);
    verified++;
  } catch (e) { err(`checker error: ${e.message}`); }
}

function balance(list, label) {
  const singles = list.filter(q => (q.type || 'single') !== 'selectTwo');
  if (singles.length < 4) return;
  const count = Object.fromEntries(LETTERS.map(L => [L, 0]));
  singles.forEach(q => { count[String(q.answer)]++; });
  const max = Math.max(...Object.values(count));
  const desc = LETTERS.map(L => `${L}${count[L]}`).join(' ');
  if (max / singles.length > 0.35) fails.push(`${label}: answer letters unbalanced (${desc})`);
  if (LETTERS.some(L => count[L] === 0) && singles.length >= 6) warns.push(`${label}: some letter is never the answer (${desc})`);
  return desc;
}

// ---- free-response questions ----
function checkFRQ(f, where) {
  const tag = `${where} ${f.id || '(no id)'}`;
  const err = m => fails.push(`${tag}: ${m}`);
  for (const k of ['id', 'title', 'blurb', 'lessons', 'task', 'rubric', 'sample', 'runs']) if (f[k] == null) err(`missing ${k}`);
  if (!f.id) return;
  if (ids.has(f.id)) err('duplicate id'); ids.add(f.id);
  frqCount++;
  let pts = 0;
  for (const p of f.rubric || []) {
    if (!p.key || !p.name || p.points == null || !(p.levels || []).length) { err(`rubric part ${p.key || '?'} needs key, name, points and levels`); continue; }
    pts += Number(p.points);
    const lv = p.levels.map(l => Number(l.points));
    if (lv[0] !== Number(p.points)) err(`rubric part ${p.key}: top level is ${lv[0]} but the part is worth ${p.points}`);
    if (lv.at(-1) !== 0) err(`rubric part ${p.key}: lowest level should be 0 points`);
    if (lv.some((x, i) => i && x >= lv[i - 1])) err(`rubric part ${p.key}: levels should go from most to fewest points`);
    for (const l of p.levels) if (!l.text) err(`rubric part ${p.key}: a level has no description`);
  }
  if (!pts) err('rubric is worth 0 points');
  // When students write only a function and start() is given, the sample answer runs together with the starter code.
  const js = f.sample?.js && (f.sample.runWithStarter ? `${f.starter}\n${f.sample.js}` : f.sample.js);
  if (!js) return err('sample.js is missing');
  if (f.sample.runWithStarter && !f.starter) return err('runWithStarter is set but there is no starter code');
  for (const [n, run] of (f.runs || []).entries()) {
    const r = runJS(js, { inputs: run.inputs || [], echo: true });
    const want = String(run.transcript || '').replace(/\n+$/, '').split('\n').map(x => x.trimEnd());
    const got = r.out.map(x => x.trimEnd());
    if (r.error) { err(`sample run ${n + 1}: sample answer threw ${r.error.message}`); continue; }
    if (r.timedOut) { err(`sample run ${n + 1}: sample answer never finished`); continue; }
    if (want.join('\n') !== got.join('\n')) { err(`sample run ${n + 1} does not match what the sample answer prints.\nPage shows:\n${want.join('\n')}\nSample answer prints:\n${got.join('\n')}`); continue; }
    frqRuns++;
  }
  for (const [n, c] of (f.sample.apCheck || []).entries()) {
    const r = runAP(f.sample.ap, { inputs: c.inputs || [] });
    if (r.error || r.timedOut || (r.out[0] || '') !== String(c.output)) err(`AP sample check ${n + 1}: expected ${JSON.stringify(c.output)} but got ${JSON.stringify(r.out[0] || '')}${r.error ? ' / ' + r.error.message : ''}`);
    else frqRuns++;
  }
  if (f.sample.ap && !(f.sample.apCheck || []).length) warns.push(`${tag}: the AP sample has no apCheck, so it isn't run`);
}

// ---- walk the content ----
const site = read(C('site.yml'));
const assessments = read(C('assessments.yml'));
const report = [];
for (const u of site.units) {
  if (!u.ready) continue;
  const dir = C(`units/${u.folder}`);
  const unit = read(path.join(dir, 'unit.yml'));
  for (const f of unit.lessons) {
    let L;
    try { L = read(path.join(dir, 'lessons', f)); }
    catch (e) { fails.push(`${f}: ${e.code === 'ENOENT' ? 'file not found' : e.message}`); continue; }
    const defaults = { unit: u.id, lesson: String(L.id), bigIdea: (L.bigIdeas || unit.bigIdeas)[0], ced: (L.ced || [])[0] };
    for (const k of ['id', 'title', 'blurb', 'summary', 'terms', 'examples', 'misconceptions', 'check', 'quiz']) if (L[k] == null) fails.push(`${f}: missing ${k}`);
    const tagged = src => (L[src] || []).map(q => ({ ...defaults, type: 'single', ...q, source: src }));
    const quiz = tagged('quiz'), checks = tagged('check');
    if (quiz.length < 5 || quiz.length > 10) fails.push(`${f}: lesson quiz has ${quiz.length} questions (needs 5 to 10)`);
    quiz.forEach(q => check(q, f)); checks.forEach(q => check(q, f + ' check'));
    for (const t of L.terms || []) if (!t.term || !t.def) fails.push(`${f}: a term is missing term or def`);
    // Worked examples: run each version and compare with the output the page shows.
    for (const [n, x] of (L.examples || []).entries()) {
      // A Karel or robot example with an ending world: run the code and compare the final world.
      if (x.world && x.endWorld) {
        const want = worldToText(parseWorld(x.endWorld));
        for (const [code, run, label] of [[x.js, runKarel, 'Karel'], [x.ap, runRobot, 'AP robot']]) {
          if (!code) continue;
          const r = run(code, x.world);
          const got = worldToText(r.api.world);
          if (r.error || r.timedOut || got !== want) fails.push(`${f} example ${n + 1} (${label}): ending world doesn't match.\nShows:\n${want}\nCode gives:\n${got}${r.error ? '\n' + r.error.message : ''}`);
          else verifiedExamples++;
        }
        continue;
      }
      if (x.output == null) continue;
      const want = String(x.output);
      if (x.js) {
        const r = x.world ? runKarel(x.js, x.world) : runJS(x.js, { inputs: x.inputs || [] });
        if (r.error || r.timedOut || r.out.join('\n') !== want) fails.push(`${f} example ${n + 1} (JavaScript): shows ${JSON.stringify(want)} but prints ${JSON.stringify(r.out.join('\n'))}${r.error ? ' / ' + r.error.message : ''}`);
        else verifiedExamples++;
      }
      if (x.ap) {
        const r = x.world ? runRobot(x.ap, x.world) : runAP(x.ap, { inputs: x.inputs || [] });
        if (r.error || r.timedOut || (r.out[0] || '') !== want.replace(/\n/g, ' ').trim()) fails.push(`${f} example ${n + 1} (AP): shows ${JSON.stringify(want)} but displays ${JSON.stringify(r.out[0] || '')}${r.error ? ' / ' + r.error.message : ''}`);
        else verifiedExamples++;
      }
    }
    report.push(`Lesson ${L.id}: ${quiz.length} quiz, ${checks.length} check-yourself, letters ${balance(quiz, `Lesson ${L.id} quiz`)}`);
  }
  try {
    const rev = read(path.join(dir, 'review.yml'));
    const qs = (rev.questions || []).map(q => ({ unit: u.id, bigIdea: unit.bigIdeas[0], type: 'single', ...q, source: 'review' }));
    qs.forEach(q => check(q, `${u.folder}/review.yml`));
    report.push(`Unit ${u.id} review: ${qs.length} questions, letters ${balance(qs, `Unit ${u.id} review`)}`);
  } catch (e) { if (e.code !== 'ENOENT') fails.push(`${u.folder}/review.yml: ${e.message}`); }
  if (unit.frq) {
    let F = null;
    try { F = read(path.join(dir, unit.frq)); }
    catch (e) { fails.push(`${u.folder}/${unit.frq}: ${e.code === 'ENOENT' ? 'file not found' : e.message}`); }
    const list = F?.frqs || [];
    list.forEach(f => checkFRQ(f, `${u.folder}/${unit.frq}`));
    if (F) report.push(`Unit ${u.id} FRQs: ${list.length}`);
  }
}
if (!assessments.assessments?.[assessments.current]) fails.push('assessments.yml: "current" does not name an assessment');

console.log(report.join('\n'));
console.log(`\n${total} questions: ${verified} checked by running code, ${conceptual} concept questions (reviewed by hand). ${verifiedExamples} worked-example outputs checked. ${frqCount} FRQs, ${frqRuns} sample runs checked against the sample answers.`);
if (warns.length) console.log('\nWarnings:\n- ' + warns.join('\n- '));
if (fails.length) { console.log('\nProblems:\n- ' + fails.join('\n- ')); process.exitCode = 1; }
else console.log('All checks passed.');

// A copy with no answer keys, for re-solving every question independently.
if (process.argv.includes('--blind')) {
  const out = blind.map((q, n) => `### ${n + 1}. ${q.id}\n${q.prompt}\n${q.inputs ? `Inputs: ${q.inputs.join(', ')}\n` : ''}${q.world ? '```\n' + q.world + '\n```\n' : ''}${q.code ? '```\n' + q.code + '```\n' : ''}${Object.entries(q.choices || {}).map(([L, c]) => `${L}. ${c.text ?? ''}${c.out ? '\n' + c.out : ''}${c.code ? '\n' + c.code : ''}${c.world ? '\n' + c.world : ''}`).join('\n')}\n`).join('\n');
  fs.writeFileSync(process.argv[process.argv.indexOf('--blind') + 1], out);
}
