import { currentAssessment, daysUntil, formatDate, unitQuestions, questionsForAssessment } from '../content.js';
import { missedIds, lastLesson, mastery, beltFor, BELTS } from '../store.js';
import { esc, md, beltHTML, plural } from '../ui.js';

export function whenText(dateStr) {
  const d = daysUntil(dateStr);
  if (d == null) return '';
  if (d > 1) return `${formatDate(dateStr)}, ${d} days from today.`;
  if (d === 1) return `${formatDate(dateStr)}. That's tomorrow.`;
  if (d === 0) return `${formatDate(dateStr)}. That's today. Good luck!`;
  return `${formatDate(dateStr)} (already past).`;
}

// The large belt drawing: the student's overall belt for the current test's questions.
export function beltFigure(questions) {
  const m = mastery(questions), b = beltFor(m);
  const ladder = BELTS.slice().reverse().map(x => `<span class="lad lad-${x.key}${x.key === b.key ? ' on' : ''}" title="${x.name}"></span>`).join('');
  return `<figure class="hero-belt">
    <svg class="big-belt bc-${b.key}" viewBox="0 0 360 156" role="img" aria-label="Your overall belt for this test: ${b.name}">
      <rect class="bb-band" x="2" y="40" width="356" height="34" rx="5"/>
      <polygon class="bb-tail" points="166,78 186,80 160,150 134,143"/>
      <polygon class="bb-tail" points="174,80 194,78 226,143 200,150"/>
      <rect class="bb-knot" x="150" y="26" width="60" height="62" rx="9"/>
      <path class="bb-line" d="M156 46h48M156 68h48"/>
    </svg>
    <figcaption><strong>${m.tried ? b.name : 'No belt yet'}</strong><span class="muted">${m.tried ? `${m.right} of ${m.total} test questions right` : 'Answer quiz questions to earn your first belt'}</span>
      <span class="ladder" aria-hidden="true">${ladder}</span><span class="muted small">White, yellow, orange, green, blue, brown, black</span></figcaption>
  </figure>`;
}

export function unitRack(C) {
  return `<ol class="rack">${C.units.map(u => {
    if (!u.ready) return `<li class="rack-row soon"><span class="rack-num">Unit ${u.id}</span><span class="rack-title">${esc(u.title)}</span><span class="belt-wrap"><span class="belt belt-soon" aria-hidden="true"></span><span class="belt-text muted">Coming soon</span></span></li>`;
    return `<li class="rack-row"><a class="rack-link" href="#unit-${u.id}"><span class="rack-num">Unit ${u.id}</span><span class="rack-title">${esc(u.title)}</span>${beltHTML(unitQuestions(u))}</a></li>`;
  }).join('')}</ol>`;
}

export function render(C) {
  const a = currentAssessment(C);
  const missed = missedIds().filter(id => C.questions.has(id)).length;
  const last = lastLesson() && C.lessonById.get(lastLesson());
  const pool = a ? questionsForAssessment(C, a.key).length : 0;
  const html = `
  <section class="hero">
    <div class="hero-in hero-grid"><div class="hero-text">
      ${a ? `<h1>${esc(a.title)}</h1>
      <p class="hero-when">${esc(whenText(a.date))}</p>
      ${a.summary ? `<div class="hero-sum">${md(a.summary)}</div>` : ''}
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="#practice">Start a practice test</a>
        <a class="btn btn-lg" href="#review">Review missed questions${missed ? ` (${missed})` : ''}</a>
        <a class="btn btn-ghost btn-lg" href="#assessment">What's on the test</a>
      </div>
      <p class="hero-pool muted">${plural(pool, 'practice question')} ready for this test so far.</p>` : `<h1>${esc(C.site.title)}</h1>`}
    </div>${a ? beltFigure(questionsForAssessment(C, a.key)) : ''}</div>
  </section>
  <section class="band">
    <div class="band-in">
      <div class="sec-head"><h2>Your belts</h2><p class="muted">Each belt shows how many of a unit's quiz questions you answered right the last time you tried them. Every right answer moves you toward black belt.</p></div>
      ${unitRack(C)}
      ${last ? `<p class="continue">Pick up where you left off: <a href="#lesson-${last.slug}">Lesson ${esc(last.number || last.id)}, ${esc(last.title)}</a></p>` : ''}
    </div>
  </section>`;
  return { title: '', html };
}
