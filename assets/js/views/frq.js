// Free-response practice: a list of FRQs, and one page per FRQ with the task,
// sample runs, an answer box, the scoring rubric for self-scoring, and a sample answer.
import { esc, md, mdInline, plural } from '../ui.js';
import { codePanel } from '../code.js';
import { getFRQ, saveFRQDraft, saveFRQScore } from '../store.js';
import { currentAssessment, frqsForAssessment } from '../content.js';

export const frqPoints = f => (f.rubric || []).reduce((s, c) => s + Number(c.points || 0), 0);
const label = f => `FRQ ${f.unit}.${f.n}`;

function selfScore(f) {
  const st = getFRQ(f.id), parts = f.rubric || [];
  const done = parts.filter(p => st.scores[p.key] != null);
  if (!done.length) return null;
  return { got: done.reduce((s, p) => s + Number(st.scores[p.key]), 0), complete: done.length === parts.length };
}

export function frqListHTML(frqs, { onTest = new Set() } = {}) {
  return `<ul class="frq-list">${frqs.map(f => {
    const sc = selfScore(f);
    return `<li>
      <a href="#frq-${f.slug}"><span class="ln">${label(f)}</span><span class="lt">${esc(f.title)}</span></a>
      <span class="lb">${esc(f.blurb || '')}</span>
      <span class="frq-tags"><span>${frqPoints(f)} points</span>${f.minutes ? `<span>About ${f.minutes} minutes</span>` : ''}${onTest.has(f.id) ? '<span class="tag-test">On the next test</span>' : ''}${sc ? `<span class="tag-score">Your self-score: ${sc.got} of ${frqPoints(f)}${sc.complete ? '' : ' so far'}</span>` : ''}</span>
    </li>`;
  }).join('')}</ul>`;
}

export function renderIndex(C) {
  const a = currentAssessment(C);
  const onTest = new Set(a ? frqsForAssessment(C, a.key).map(f => f.id) : []);
  const groups = C.units.filter(u => u.frqs.length);
  const html = `
  <section class="band page-head"><div class="band-in">
    <h1>FRQ practice</h1>
    <p class="lede">A free-response question (FRQ) asks you to write a program from a description. Write your answer, score it with the same rubric your teacher uses, then compare it with a sample answer.</p>
  </div></section>
  <section class="band"><div class="band-in cols-2">
    <div>
      ${groups.length ? groups.map(u => `<h2>Unit ${u.id}: ${esc(u.title)}</h2>${frqListHTML(u.frqs, { onTest })}`).join('') : '<p>No FRQs have been added yet.</p>'}
    </div>
    <aside class="side-card">
      <h2>How to tackle an FRQ</h2>
      <ol class="tips">
        <li>Read the sample runs first. They show exactly what to ask for and what to print.</li>
        <li>Plan with comments: one comment for each requirement.</li>
        <li>Check every comparison: does “at least” mean <code>&gt;=</code>?</li>
        <li>Trace your code with each sample run before you score it.</li>
        <li>Partial credit is real. Write every part you can, even if one part stumps you.</li>
      </ol>
    </aside>
  </div></section>`;
  return { title: 'FRQ practice', html };
}

function transcriptHTML(run, i) {
  const lines = String(run.transcript || '').replace(/\n+$/, '').split('\n');
  const body = lines.map(l => l.startsWith('> ')
    ? `<span class="typed"><span class="sr-only">The user types: </span>${esc(l.slice(2))}</span>`
    : esc(l)).join('\n');
  return `<figure class="run"><figcaption>${esc(run.label || `Sample run ${i + 1}`)}</figcaption><pre class="console">${body}</pre></figure>`;
}

function rubricHTML(f, st) {
  return (f.rubric || []).map(p => `
    <fieldset class="rub-part">
      <legend><span class="rub-key">${esc(p.key)}.</span> ${esc(p.name)} <span class="muted">(${plural(Number(p.points), 'point')})</span></legend>
      ${(p.levels || []).map((lv, j) => {
        const id = `r-${p.key}-${j}`;
        const on = st.scores[p.key] != null && Number(st.scores[p.key]) === Number(lv.points);
        return `<label class="rub-level" for="${id}"><input type="radio" id="${id}" name="r-${esc(p.key)}" value="${Number(lv.points)}" data-part="${esc(p.key)}"${on ? ' checked' : ''}>
          <span class="rub-pts">${plural(Number(lv.points), 'point')}</span><span class="rub-text">${mdInline(lv.text)}</span></label>`;
      }).join('')}
    </fieldset>`).join('');
}

export function render(C, slug) {
  const f = C.frqs.find(x => x.slug === slug);
  if (!f) return { title: 'FRQ not found', html: `<section class="band"><div class="band-in"><h1>FRQ not found</h1><p>That FRQ isn't on this site. <a href="#frq">See all FRQs</a>.</p></div></section>` };
  const u = C.units.find(x => x.id === f.unit);
  const st = getFRQ(f.id);
  const pts = frqPoints(f);
  const sample = f.sample || {};
  const html = `
  <section class="band page-head"><div class="band-in narrow">
    <p class="crumb"><a href="#frq">FRQ practice</a> <span aria-hidden="true">›</span> <a href="#unit-${f.unit}">Unit ${f.unit}</a></p>
    <h1>${label(f)}: ${esc(f.title)}</h1>
    <p class="frq-tags"><span>${pts} points</span>${f.minutes ? `<span>About ${f.minutes} minutes</span>` : ''}${f.lessons.length ? `<span>Lessons ${f.lessons.map(esc).join(', ')}</span>` : ''}</p>
  </div></section>
  <section class="band"><div class="band-in narrow frq">
    <h2>The task</h2>
    <div class="prose">${md(f.scenario || '')}${md(f.task || '')}</div>
    ${f.starter ? `<h3>Starter code</h3>${codePanel(f.starter, 'js', { caption: f.starterCaption || 'Starter code' })}` : ''}
    ${(f.runs || []).length ? `<h3>Sample runs</h3><p class="muted small">Lines in bold are what the user types.</p><div class="runs">${f.runs.map(transcriptHTML).join('')}</div>` : ''}
    ${f.hint ? `<details class="hint"><summary>Need a hint?</summary><div class="prose">${md(f.hint)}</div></details>` : ''}

    <h2>Step 1: Write your answer</h2>
    <label class="frq-label" for="frq-answer">Type your code here, or write it on paper. Anything you type is saved only in this browser.</label>
    <textarea id="frq-answer" class="frq-answer" rows="16" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off">${esc(st.draft || '')}</textarea>
    <p class="muted small frq-saved" id="frq-saved" aria-live="polite"></p>

    <h2>Step 2: Score yourself</h2>
    <p>This is the rubric your teacher uses. For each part, pick the description that matches your answer.</p>
    <button type="button" class="btn btn-primary" id="show-rubric" aria-expanded="false" aria-controls="rubric">Show the rubric</button>
    <div id="rubric" class="rubric" hidden>
      ${f.rubricNote ? `<p class="muted">${mdInline(f.rubricNote)}</p>` : ''}
      ${rubricHTML(f, st)}
      <p class="frq-total" id="frq-total" aria-live="polite"></p>
    </div>

    <h2>Step 3: Compare with a sample answer</h2>
    <p>There's more than one right answer. Yours can look different and still earn full points.</p>
    <button type="button" class="btn" id="show-sample" aria-expanded="false" aria-controls="sample">Show a sample answer</button>
    <div id="sample" class="sample" hidden>
      ${sample.js ? codePanel(sample.js, 'js', { caption: 'Sample answer in JavaScript' }) : ''}
      ${sample.ap ? `<h3>The same logic in AP pseudocode</h3>${sample.apNote ? `<p>${mdInline(sample.apNote)}</p>` : ''}${codePanel(sample.ap, 'ap', { caption: 'AP pseudocode version' })}` : ''}
      ${sample.notes ? `<div class="prose">${md(sample.notes)}</div>` : ''}
      ${(f.mistakes || []).length ? `<h3>Common mistakes</h3><ul class="mistakes">${f.mistakes.map(m => `<li>${mdInline(m)}</li>`).join('')}</ul>` : ''}
    </div>
    <p class="pager-back"><a href="#frq">All FRQs</a>${u ? `<a href="#unit-${u.id}">Back to Unit ${u.id}: ${esc(u.title)}</a>` : ''}</p>
  </div></section>`;

  return {
    title: `${label(f)} ${f.title}`, html,
    mount(el) {
      const ta = el.querySelector('#frq-answer'), saved = el.querySelector('#frq-saved');
      let t = null;
      ta.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => { t = null; saveFRQDraft(f.id, ta.value); saved.textContent = 'Saved in this browser.'; }, 500);
      });
      const toggle = (btnSel, boxSel, showText, hideText) => {
        const b = el.querySelector(btnSel), box = el.querySelector(boxSel);
        b.addEventListener('click', () => {
          box.hidden = !box.hidden;
          b.setAttribute('aria-expanded', String(!box.hidden));
          b.textContent = box.hidden ? showText : hideText;
        });
      };
      toggle('#show-rubric', '#rubric', 'Show the rubric', 'Hide the rubric');
      toggle('#show-sample', '#sample', 'Show a sample answer', 'Hide the sample answer');
      const total = el.querySelector('#frq-total');
      const update = () => {
        const sc = selfScore(f);
        total.textContent = !sc ? `Pick a level for each part to see your score out of ${pts}.`
          : sc.complete ? `Your score: ${sc.got} of ${pts} points.` : `So far: ${sc.got} points. Score every part to see your total out of ${pts}.`;
      };
      el.querySelector('#rubric').addEventListener('change', e => {
        const r = e.target.closest('input[type=radio]');
        if (!r) return;
        saveFRQScore(f.id, r.dataset.part, Number(r.value));
        update();
      });
      update();
      return () => { if (t) { clearTimeout(t); saveFRQDraft(f.id, ta.value); } };
    },
  };
}
