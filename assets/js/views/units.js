import { BIG_IDEAS, unitQuestions } from '../content.js';
import { esc, md, mdInline, beltHTML, plural, icon } from '../ui.js';
import { runPractice } from '../quiz.js';
import { unitRack } from './home.js';
import { frqListHTML } from './frq.js';

const ideaChips = ids => (ids || []).map(k => `<span class="chip" title="AP Big Idea">${esc(BIG_IDEAS[k] || k)}</span>`).join('');

function notReady(u) {
  return { title: u ? `Unit ${u.id}` : 'Unit', html: `<section class="band"><div class="band-in"><h1>${u ? `Unit ${u.id}: ${esc(u.title)}` : 'Unit not found'}</h1><p>This unit's study pages are coming soon. <a href="#units">See all units</a>.</p></div></section>` };
}

export function renderIndex(C) {
  const blocks = C.units.filter(u => u.ready).map(u => `
    <section class="unit-block" aria-labelledby="u${u.id}h">
      <h2 id="u${u.id}h"><a href="#unit-${u.id}">Unit ${u.id}: ${esc(u.title)}</a></h2>
      <p>${esc(u.data.tagline || '')}</p>
      <ol class="lesson-list">${u.lessons.map(l => `<li><a href="#lesson-${l.slug}"><span class="ln">${esc(l.number || l.id)}</span><span class="lt">${esc(l.title)}</span></a><span class="lb">${esc(l.blurb || '')}</span>${beltHTML(l.quiz, { label: false })}</li>`).join('')}</ol>
    </section>`).join('');
  return { title: 'Units', html: `<section class="band"><div class="band-in"><h1>Units</h1>${unitRack(C)}${blocks}</div></section>` };
}

export function renderUnit(C, id) {
  const u = C.units.find(x => x.id === id);
  if (!u || !u.ready) return notReady(u);
  const d = u.data;
  const terms = C.terms.filter(t => t.unit === id);
  const nQ = u.review.length;
  const html = `
  <section class="band page-head"><div class="band-in">
    <p class="crumb"><a href="#units">Units</a> <span aria-hidden="true">›</span> Unit ${u.id}</p>
    <h1>Unit ${u.id}: ${esc(u.title)}</h1>
    <div class="head-meta"><span class="chips">${ideaChips(d.bigIdeas)}</span>${beltHTML(unitQuestions(u))}</div>
  </div></section>
  <section class="band"><div class="band-in cols-2">
    <div class="prose">
      <h2>What this unit covers</h2>${md(d.overview)}
      <h2>Why it matters</h2>${md(d.why)}
      <h2>By the end you can</h2><ul class="obj">${(d.objectives || []).map(o => `<li>${mdInline(o)}</li>`).join('')}</ul>
    </div>
    <aside class="side-card">
      <h2>Study this unit</h2>
      <p><a class="btn btn-primary" href="#quiz-unit-${u.id}">Take the unit review quiz</a></p>
      <p class="muted">${plural(nQ, 'question')} mixing every lesson, including select-two and AP pseudocode.</p>
      <p><a class="btn" href="#print-unit-${u.id}">${icon('print')} One-page summary</a></p>
      <p><a class="btn" href="#flashcards">Flashcards</a></p>
      ${u.frqs.length ? `<p><a class="btn" href="#frq">FRQ practice (${u.frqs.length})</a></p>` : ''}
    </aside>
  </div></section>
  <section class="band band-tint"><div class="band-in">
    <h2>Lessons</h2>
    <ol class="lesson-list">${u.lessons.map(l => `<li><a href="#lesson-${l.slug}"><span class="ln">${esc(l.number || l.id)}</span><span class="lt">${esc(l.title)}</span></a><span class="lb">${esc(l.blurb || '')}</span>${beltHTML(l.quiz, { label: false })}</li>`).join('')}</ol>
  </div></section>
  ${u.frqs.length ? `<section class="band"><div class="band-in">
    <h2>Free-response practice</h2>
    <p class="sec-lede">Write a whole program, then score it with your teacher's rubric.</p>
    ${frqListHTML(u.frqs)}
  </div></section>` : ''}
  <section class="band${u.frqs.length ? ' band-tint' : ''}"><div class="band-in">
    <h2>Key vocabulary</h2>
    <dl class="vocab">${terms.map(t => `<div><dt>${esc(t.term)}</dt><dd>${mdInline(t.def)} <a class="muted small" href="#lesson-${t.lesson.replace(/\./g, '-')}">Lesson ${esc(t.lesson)}</a></dd></div>`).join('')}</dl>
  </div></section>`;
  return { title: `Unit ${u.id}`, html };
}

export function renderUnitQuiz(C, id) {
  const u = C.units.find(x => x.id === id);
  if (!u || !u.ready) return notReady(u);
  return {
    title: `Unit ${u.id} review quiz`,
    html: `<section class="band page-head"><div class="band-in"><p class="crumb"><a href="#unit-${u.id}">Unit ${u.id}</a> <span aria-hidden="true">›</span> Review quiz</p>
      <h1>Unit ${u.id} review quiz</h1><p>${plural(u.review.length, 'question')} that mix ideas from every lesson in the unit. You'll see the explanation after each one.</p></div></section>
      <section class="band"><div class="band-in narrow" id="uq"></div></section>`,
    mount(el) { runPractice(el.querySelector('#uq'), u.review, { title: `Unit ${u.id} review`, beltQuestions: unitQuestions(u) }); },
  };
}

export function renderPrint(C, id) {
  const u = C.units.find(x => x.id === id);
  if (!u || !u.ready) return notReady(u);
  const p = u.data.printSheet || {};
  const termMap = new Map(C.terms.filter(t => t.unit === id).map(t => [t.term.toLowerCase(), t]));
  const terms = (p.terms || []).map(n => termMap.get(String(n).toLowerCase())).filter(Boolean);
  const html = `
  <section class="band no-print"><div class="band-in">
    <p class="crumb"><a href="#unit-${u.id}">Unit ${u.id}</a> <span aria-hidden="true">›</span> One-page summary</p>
    <p class="print-tip">This page is laid out to print on one sheet. <button type="button" class="btn btn-primary" id="print-btn">${icon('print')} Print this sheet</button></p>
  </div></section>
  <article class="sheet">
    <header class="sheet-head"><h1>Unit ${u.id}: ${esc(u.title)}</h1><p>${esc(C.site.title)}. ${esc(u.data.tagline || '')}</p></header>
    <div class="sheet-cols">
      <section><h2>Key ideas by lesson</h2>
        ${(p.ideas || []).map(b => `<h3>${esc(b.lesson)} ${esc(b.title || '')}</h3><ul>${b.points.map(x => `<li>${mdInline(x)}</li>`).join('')}</ul>`).join('')}
      </section>
      <section>
        ${p.syntax ? `<h2>JavaScript and AP pseudocode</h2><table class="sheet-tbl"><thead><tr><th scope="col">CodeHS JavaScript</th><th scope="col">AP pseudocode</th></tr></thead><tbody>${p.syntax.map(r => `<tr><td><code>${esc(r[0])}</code></td><td><code>${esc(r[1])}</code></td></tr>`).join('')}</tbody></table>` : ''}
        ${terms.length ? `<h2>Terms</h2><dl class="sheet-terms">${terms.map(t => `<dt>${esc(t.term)}</dt><dd>${mdInline(t.short || t.def)}</dd>`).join('')}</dl>` : ''}
        ${p.watchOut ? `<h2>Watch out for</h2><ul>${p.watchOut.map(x => `<li>${mdInline(x)}</li>`).join('')}</ul>` : ''}
      </section>
    </div>
  </article>`;
  return {
    title: `Unit ${u.id} summary sheet`, html,
    mount(el) { el.querySelector('#print-btn').addEventListener('click', () => window.print()); },
  };
}
