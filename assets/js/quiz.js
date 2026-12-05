// Quiz engine. Practice mode checks each answer right away; test mode grades everything at the end.
import { codePanel, worldFigure } from './code.js';
import { esc, md, mdInline, icon, plural, beltHTML } from './ui.js';
import { recordAnswer } from './store.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const isMulti = q => q.type === 'selectTwo';
const keyOf = q => (Array.isArray(q.answer) ? q.answer : [q.answer]).slice().sort().join(',');
export const isCorrect = (q, picked) => picked.slice().sort().join(',') === keyOf(q);
const answerText = q => (Array.isArray(q.answer) ? q.answer.join(' and ') : q.answer);
const WHO = { karel: 'Karel', robot: 'The robot' };

function inputsNote(q) {
  if (!q.inputs || q.showInputs === false) return '';
  const list = q.inputs.map(v => `<code>${esc(v)}</code>`);
  const said = list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ', then ' + list.at(-1);
  return `<p class="q-inputs">The user types ${said} when asked.</p>`;
}

function worldsHTML(q) {
  const who = WHO[q.lang] || 'The robot';
  if (q.worlds) return `<div class="grid-row">${q.worlds.map(w => worldFigure(w.world, { caption: w.label, who })).join('')}</div>`;
  if (q.world) return `<div class="grid-row">${worldFigure(q.world, { caption: q.worldCaption || '', who })}</div>`;
  return '';
}

function choiceBody(q, c) {
  if (c.code) return `<span class="choice-code">${codePanel(c.code, c.lang || q.lang)}</span>`;
  if (c.world) return worldFigure(c.world, { who: WHO[q.lang] || 'The robot' });
  if (c.out != null) return `<pre class="out" aria-label="Printed output">${esc(String(c.out).replace(/\n$/, ''))}</pre>`;
  return `<span class="choice-text">${mdInline(c.text)}</span>`;
}

export function questionHTML(q, uid) {
  const multi = isMulti(q);
  const choices = LETTERS.filter(L => q.choices && q.choices[L]).map(L => {
    const c = q.choices[L];
    return `<label class="choice" data-letter="${L}">
      <input type="${multi ? 'checkbox' : 'radio'}" name="${uid}" value="${L}">
      <span class="choice-letter" aria-hidden="true">${L}</span>
      <span class="choice-main">${choiceBody(q, c)}<span class="why" hidden></span></span>
    </label>`;
  }).join('');
  return `<fieldset class="q-field" aria-labelledby="${uid}-p">
    <div class="q-prompt" id="${uid}-p" tabindex="-1">${md(q.prompt)}</div>
    ${inputsNote(q)}${worldsHTML(q)}${q.code ? codePanel(q.code, q.codeLang || q.lang) : ''}
    ${multi ? '<p class="q-hint">Select two answers.</p>' : ''}
    <div class="choices">${choices}</div>
  </fieldset>`;
}

export function picked(form) {
  return [...form.querySelectorAll('.choice input:checked')].map(i => i.value);
}

// Shows right/wrong on each choice and reveals every choice's explanation.
export function revealFeedback(form, q, chosen) {
  const keys = Array.isArray(q.answer) ? q.answer : [q.answer];
  form.querySelectorAll('.choice').forEach(lab => {
    const L = lab.dataset.letter, c = q.choices[L];
    const right = keys.includes(L), mine = chosen.includes(L);
    lab.classList.add(right ? 'is-right' : mine ? 'is-wrong' : 'is-other');
    lab.querySelector('input').disabled = true;
    const why = lab.querySelector('.why');
    const tag = right ? `${icon('check')}<strong>${mine ? 'Your answer is right.' : 'Right answer.'}</strong>` : mine ? `${icon('x')}<strong>Your answer.</strong>` : '';
    why.innerHTML = `${tag} ${mdInline(String(c.why || '').replace(/^Correct\.\s*/, ''))}`;
    why.hidden = false;
  });
}

function keyHandler(root, onEnter) {
  root.addEventListener('keydown', e => {
    if (e.target.matches('input[type=text], input[type=search], textarea, select')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toUpperCase();
    const idx = LETTERS.indexOf(k) >= 0 ? LETTERS.indexOf(k) : '1234'.indexOf(k);
    if (idx >= 0) {
      const input = root.querySelectorAll('.choice input')[idx];
      if (input && !input.disabled) { input.click(); input.focus(); e.preventDefault(); }
    } else if (e.key === 'Enter' && !e.target.matches('button, a, summary')) { onEnter(); e.preventDefault(); }
  });
}

// ---------- Practice mode: one question at a time, feedback after each ----------
export function runPractice(root, questions, opts = {}) {
  const { title = 'Quiz', onFinish, beltQuestions, emptyText = 'There are no questions here yet.' } = opts;
  let i = 0, score = 0;
  const missed = [];
  if (!questions.length) { root.innerHTML = `<p class="empty">${esc(emptyText)}</p>`; return; }

  function show() {
    const q = questions[i], uid = `q${Date.now().toString(36)}${i}`;
    root.innerHTML = `<div class="quiz">
      <div class="quiz-top"><h3 class="quiz-title">${esc(title)}</h3>
        <p class="quiz-count">Question ${i + 1} of ${questions.length}</p></div>
      <div class="meter" aria-hidden="true"><span style="width:${(i / questions.length) * 100}%"></span></div>
      <form class="qcard" novalidate>${questionHTML(q, uid)}
        <div class="q-result" role="status" aria-live="polite"></div>
        <div class="q-actions"><button type="submit" class="btn btn-primary" data-act="check">Check answer</button></div>
      </form></div>`;
    const form = root.querySelector('form');
    const result = form.querySelector('.q-result');
    let done = false;
    const next = () => { i++; if (i < questions.length) { show(); root.querySelector('.q-prompt').focus?.(); } else finish(); };
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (done) return next();
      const chosen = picked(form);
      const need = isMulti(q) ? 2 : 1;
      if (chosen.length !== need) { result.innerHTML = `<p class="q-warn">${need === 2 ? 'Pick two answers' : 'Pick an answer'} first.</p>`; return; }
      done = true;
      const ok = isCorrect(q, chosen);
      recordAnswer(q.id, ok);
      if (ok) score++; else missed.push(q);
      revealFeedback(form, q, chosen);
      result.innerHTML = `<p class="q-verdict ${ok ? 'ok' : 'no'}" tabindex="-1">${ok ? icon('check') + ' Correct.' : icon('x') + ` Not quite. The answer is ${answerText(q)}.`}</p>${q.explain ? `<div class="q-explain">${md(q.explain)}</div>` : ''}`;
      const btn = form.querySelector('[data-act=check]');
      btn.textContent = i + 1 < questions.length ? 'Next question' : 'See my results';
      result.querySelector('.q-verdict').focus();
    });
    keyHandler(form, () => form.requestSubmit());
  }

  function finish() {
    root.innerHTML = `<div class="quiz quiz-done">
      <h3 class="quiz-title" tabindex="-1">${esc(title)}: ${score} of ${questions.length} correct</h3>
      ${beltQuestions ? `<p class="belt-line">Your belt for this set: ${beltHTML(beltQuestions)}</p>` : ''}
      ${missed.length ? `<p>You missed ${plural(missed.length, 'question')}. They're saved in Review mode so you can try them again later.</p>` : '<p>Every question right. Nice work.</p>'}
      <div class="btn-row"><button type="button" class="btn btn-primary" data-act="again">Take it again</button>
      ${missed.length ? '<a class="btn" href="#review">Go to Review mode</a>' : ''}</div></div>`;
    root.querySelector('[data-act=again]').addEventListener('click', () => { i = 0; score = 0; missed.length = 0; show(); });
    root.querySelector('.quiz-title').focus();
    onFinish && onFinish({ score, total: questions.length, missed });
  }
  show();
}

// ---------- Test mode: navigate freely, optional timer, graded on submit ----------
export function runTest(root, questions, opts = {}) {
  const { title = 'Practice test', minutes = 0, onExit } = opts;
  const answers = questions.map(() => []);
  const flags = questions.map(() => false);
  let i = 0, timer = null, endAt = minutes ? Date.now() + minutes * 60000 : 0, warned = {};
  const started = Date.now();

  root.innerHTML = `<div class="test">
    <div class="test-bar"><h2 class="test-title">${esc(title)}</h2>
      <p class="test-status"><span data-x="answered"></span>${minutes ? `<span class="timer">${icon('clock')}<span data-x="clock"></span></span>` : ''}</p></div>
    <p class="sr-only" role="status" aria-live="polite" data-x="announce"></p>
    <nav class="qnav" aria-label="Questions"></nav>
    <form class="qcard" novalidate></form>
    <div class="test-actions">
      <button type="button" class="btn" data-act="prev">Previous</button>
      <button type="button" class="btn" data-act="flag" aria-pressed="false">${icon('flag')}<span>Flag for later</span></button>
      <button type="button" class="btn" data-act="next">Next</button>
      <button type="button" class="btn btn-primary" data-act="submit">Submit test</button>
    </div><div class="test-confirm" role="alert"></div></div>`;
  const $ = s => root.querySelector(s);
  const form = $('form'), nav = $('.qnav');

  function save() { answers[i] = picked(form); }
  function drawNav() {
    nav.innerHTML = questions.map((q, k) => `<button type="button" class="qn${k === i ? ' cur' : ''}${answers[k].length ? ' done' : ''}${flags[k] ? ' flag' : ''}" data-go="${k}" aria-label="Question ${k + 1}${answers[k].length ? ', answered' : ', not answered'}${flags[k] ? ', flagged' : ''}"${k === i ? ' aria-current="true"' : ''}>${k + 1}</button>`).join('');
    const n = answers.filter(a => a.length).length;
    $('[data-x=answered]').textContent = `${n} of ${questions.length} answered`;
  }
  function show(k) {
    save(); i = k;
    const q = questions[i];
    form.innerHTML = `<p class="quiz-count">Question ${i + 1} of ${questions.length}</p>${questionHTML(q, 't' + i)}`;
    answers[i].forEach(L => { const inp = form.querySelector(`input[value="${L}"]`); if (inp) inp.checked = true; });
    $('[data-act=prev]').disabled = i === 0;
    $('[data-act=next]').disabled = i === questions.length - 1;
    const fb = $('[data-act=flag]'); fb.setAttribute('aria-pressed', String(flags[i])); fb.querySelector('span').textContent = flags[i] ? 'Flagged' : 'Flag for later';
    $('.test-confirm').innerHTML = '';
    drawNav();
  }
  form.addEventListener('change', () => { save(); drawNav(); });
  form.addEventListener('submit', e => { e.preventDefault(); if (i < questions.length - 1) show(i + 1); });
  nav.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { show(Number(b.dataset.go)); form.querySelector('.q-prompt').scrollIntoView({ block: 'nearest' }); } });
  $('[data-act=prev]').addEventListener('click', () => i > 0 && show(i - 1));
  $('[data-act=next]').addEventListener('click', () => i < questions.length - 1 && show(i + 1));
  $('[data-act=flag]').addEventListener('click', () => { flags[i] = !flags[i]; show(i); });
  $('[data-act=submit]').addEventListener('click', () => {
    save();
    const open = answers.filter(a => !a.length).length;
    const box = $('.test-confirm');
    if (open && !box.dataset.armed) {
      box.dataset.armed = '1';
      box.innerHTML = `<p>${plural(open, 'question is', 'questions are')} unanswered. Press Submit test again to finish anyway.</p>`;
      return;
    }
    grade(false);
  });
  keyHandler(form, () => form.requestSubmit());

  function tick() {
    const left = Math.max(0, endAt - Date.now());
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    $('[data-x=clock]').textContent = `${m}:${String(s).padStart(2, '0')} left`;
    for (const mark of [5, 1]) if (left <= mark * 60000 && !warned[mark] && minutes > mark) { warned[mark] = 1; $('[data-x=announce]').textContent = `${mark} minute${mark > 1 ? 's' : ''} left.`; }
    if (left <= 0) grade(true);
  }
  if (minutes) { tick(); timer = setInterval(tick, 1000); }

  function grade(timeUp) {
    clearInterval(timer);
    save();
    const results = questions.map((q, k) => ({ q, chosen: answers[k], ok: answers[k].length > 0 && isCorrect(q, answers[k]) }));
    results.forEach(r => { if (r.chosen.length) recordAnswer(r.q.id, r.ok); else recordAnswer(r.q.id, false); });
    const score = results.filter(r => r.ok).length;
    const mins = Math.round((Date.now() - started) / 60000);
    const byLesson = {};
    results.forEach(r => { const k = r.q.lesson ? `Lesson ${r.q.lesson}` : `Unit ${r.q.unit} review`; (byLesson[k] ||= { n: 0, ok: 0 }); byLesson[k].n++; if (r.ok) byLesson[k].ok++; });
    const rows = Object.entries(byLesson).sort().map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${v.ok} of ${v.n}</td></tr>`).join('');
    root.innerHTML = `<div class="test-results">
      <h2 tabindex="-1">${timeUp ? 'Time is up. ' : ''}You scored ${score} of ${questions.length} (${Math.round((score / questions.length) * 100)}%)</h2>
      <p class="muted">Time used: ${plural(mins, 'minute')}. Wrong and skipped questions are saved in Review mode.</p>
      <div class="scroll"><table class="tbl"><caption>Score by lesson</caption><thead><tr><th scope="col">Lesson</th><th scope="col">Correct</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="btn-row"><button type="button" class="btn btn-primary" data-act="new">Build another test</button><a class="btn" href="#review">Go to Review mode</a></div>
      <h3>Every question, with explanations</h3>
      <ol class="res-list">${results.map((r, k) => `<li class="res ${r.ok ? 'ok' : 'no'}"><details${r.ok ? '' : ' open'}><summary><span class="res-mark">${r.ok ? icon('check') + 'Correct' : icon('x') + (r.chosen.length ? 'Wrong' : 'Skipped')}</span> Question ${k + 1}</summary>
        <form class="qcard qcard-review" data-k="${k}">${questionHTML(r.q, 'r' + k)}</form></details></li>`).join('')}</ol></div>`;
    root.querySelectorAll('.qcard-review').forEach(f => {
      const r = results[Number(f.dataset.k)];
      r.chosen.forEach(L => { const inp = f.querySelector(`input[value="${L}"]`); if (inp) inp.checked = true; });
      revealFeedback(f, r.q, r.chosen);
    });
    root.querySelector('[data-act=new]').addEventListener('click', () => onExit && onExit());
    root.querySelector('h2').focus();
  }
  show(0);
  return { stop: () => clearInterval(timer) };
}
