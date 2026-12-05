import { BIG_IDEAS } from '../content.js';
import { markVisited } from '../store.js';
import { codePanel, worldFigure } from '../code.js';
import { esc, md, mdInline, beltHTML, plural } from '../ui.js';
import { questionHTML, picked, revealFeedback, isCorrect, runPractice } from '../quiz.js';

function exampleHTML(x, k) {
  const panels = [];
  if (x.world) panels.push(worldFigure(x.world, { caption: x.worldCaption || (x.endWorld ? 'Starting world' : ''), who: x.who || 'The robot' }));
  if (x.js) panels.push(codePanel(x.js, x.jsLang || 'js'));
  if (x.ap) panels.push(codePanel(x.ap, x.world ? 'robot' : 'ap'));
  if (x.endWorld) panels.push(worldFigure(x.endWorld, { caption: 'Ending world', who: x.who || 'The robot' }));
  return `<article class="example" aria-labelledby="ex${k}">
    <h3 id="ex${k}">${esc(x.title)}</h3>${md(x.intro)}
    <div class="ex-panels${panels.length > 1 ? ' two' : ''}">${panels.join('')}</div>
    ${x.inputs ? `<p class="ex-in"><span class="muted">The user types</span> ${x.inputs.map(v => `<kbd>${esc(String(v))}</kbd>`).join(' ')}</p>` : ''}
    ${x.output != null ? `<div class="ex-out"><span class="muted">Output</span><pre class="out">${esc(String(x.output))}</pre></div>` : ''}
    ${md(x.explain)}</article>`;
}

export function render(C, slug) {
  const L = [...C.lessonById.values()].find(l => l.slug === slug);
  if (!L) return { title: 'Lesson not found', html: `<section class="band"><div class="band-in"><h1>Lesson not found</h1><p><a href="#units">See all units</a>.</p></div></section>` };
  const unit = C.units.find(u => u.id === L.unitId);
  const idx = unit.lessons.indexOf(L);
  const prev = unit.lessons[idx - 1], next = unit.lessons[idx + 1];
  const sections = [['plain', 'In plain words'], ['terms', 'Key terms'], ['examples', 'Worked examples'], ['mistakes', 'Common mistakes'], ['check', 'Check yourself'], ['quiz', 'Lesson quiz']];
  const html = `
  <section class="band page-head"><div class="band-in">
    <p class="crumb"><a href="#unit-${unit.id}">Unit ${unit.id}</a> <span aria-hidden="true">›</span> Lesson ${esc(L.number || L.id)}</p>
    <h1><span class="h-num">${esc(L.number || L.id)}</span> ${esc(L.title)}</h1>
    <div class="head-meta"><span class="chips">${(L.bigIdeas || []).map(b => `<span class="chip">${esc(BIG_IDEAS[b] || b)}</span>`).join('')}${(L.ced || []).length ? `<span class="chip chip-quiet">CED ${esc(L.ced.join(', '))}</span>` : ''}</span>${beltHTML(L.quiz)}</div>
    <nav class="toc" aria-label="On this page">${sections.map(([id, t]) => `<a href="#lesson-${L.slug}" data-jump="${id}">${t}</a>`).join('')}</nav>
  </div></section>
  <div class="lesson band"><div class="band-in narrow">
    <section id="s-plain" aria-labelledby="h-plain"><h2 id="h-plain">In plain words</h2><div class="plain">${md(L.summary)}</div></section>
    <section id="s-terms" aria-labelledby="h-terms"><h2 id="h-terms">Key terms</h2>
      <dl class="vocab">${(L.terms || []).map(t => `<div><dt>${esc(t.term)}</dt><dd>${mdInline(t.def)}${t.ap ? ` <span class="ap-name">On the AP exam: ${mdInline(t.ap)}</span>` : ''}</dd></div>`).join('')}</dl></section>
    <section id="s-examples" aria-labelledby="h-examples"><h2 id="h-examples">Worked examples</h2>${(L.examples || []).map(exampleHTML).join('')}</section>
    <section id="s-mistakes" aria-labelledby="h-mistakes"><h2 id="h-mistakes">Common mistakes</h2>
      <ul class="mistakes">${(L.misconceptions || []).map(m => `<li><p class="wrong"><span class="tag tag-no">Myth</span> ${mdInline(m.wrong)}</p><div class="right"><span class="tag tag-ok">Actually</span> ${md(m.right)}</div></li>`).join('')}</ul></section>
    <section id="s-check" aria-labelledby="h-check"><h2 id="h-check">Check yourself</h2><p class="muted">Quick questions, not scored. Pick an answer to see why it's right or wrong.</p>
      ${L.check.map((q, k) => `<form class="qcard qcard-check" data-k="${k}" novalidate>${questionHTML(q, `c${k}`)}<div class="q-result" role="status" aria-live="polite"></div></form>`).join('')}</section>
    <section id="s-quiz" aria-labelledby="h-quiz"><h2 id="h-quiz">Lesson quiz</h2>
      <div id="lq"><p>${plural(L.quiz.length, 'question')}. Your answers count toward your belt, and anything you miss goes to Review mode.</p>
      <button type="button" class="btn btn-primary btn-lg" id="start-quiz">Start the lesson quiz</button></div></section>
    ${L.practice ? `<section class="practice-links"><h2>Practice in CodeHS</h2><p>${mdInline(L.practice)}</p></section>` : ''}
    <nav class="pager" aria-label="Lessons">${prev ? `<a class="btn" href="#lesson-${prev.slug}">Previous: ${esc(prev.number || prev.id)} ${esc(prev.title)}</a>` : `<a class="btn" href="#unit-${unit.id}">Unit ${unit.id} overview</a>`}${next ? `<a class="btn" href="#lesson-${next.slug}">Next: ${esc(next.number || next.id)} ${esc(next.title)}</a>` : `<a class="btn btn-primary" href="#quiz-unit-${unit.id}">Unit ${unit.id} review quiz</a>`}</nav>
  </div></div>`;
  return {
    title: `${L.number || L.id} ${L.title}`, html,
    mount(el) {
      markVisited(L.id);
      el.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => {
        e.preventDefault();
        const target = el.querySelector('#s-' + a.dataset.jump);
        target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        target.querySelector('h2').setAttribute('tabindex', '-1'); target.querySelector('h2').focus({ preventScroll: true });
      }));
      el.querySelectorAll('.qcard-check').forEach(form => {
        const q = L.check[Number(form.dataset.k)];
        const need = q.type === 'selectTwo' ? 2 : 1;
        form.addEventListener('change', () => {
          const chosen = picked(form);
          if (chosen.length < need) return;
          revealFeedback(form, q, chosen);
          const ok = isCorrect(q, chosen);
          form.querySelector('.q-result').innerHTML = `<p class="q-verdict ${ok ? 'ok' : 'no'}">${ok ? 'Correct.' : `Not quite. The answer is ${Array.isArray(q.answer) ? q.answer.join(' and ') : q.answer}.`}</p>`;
        });
        form.addEventListener('submit', e => e.preventDefault());
      });
      el.querySelector('#start-quiz').addEventListener('click', () => {
        const box = el.querySelector('#lq');
        runPractice(box, L.quiz, { title: `Lesson ${L.number || L.id} quiz`, beltQuestions: L.quiz });
        box.querySelector('.q-prompt')?.focus();
      });
    },
  };
}
