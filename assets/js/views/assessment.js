import { currentAssessment, questionsForAssessment, frqsForAssessment, formatDate, daysUntil } from '../content.js';
import { frqListHTML } from './frq.js';
import { esc, md, plural } from '../ui.js';
import { whenText } from './home.js';

export function render(C) {
  const a = currentAssessment(C);
  if (!a) return { title: 'Assessment info', html: `<section class="band"><div class="band-in"><h1>Assessment info</h1><p>No upcoming assessment is listed yet.</p></div></section>` };
  const units = (a.covers?.units || []).map(Number);
  const pool = questionsForAssessment(C, a.key).length;
  const frqs = frqsForAssessment(C, a.key);
  const others = Object.entries(C.assessments).filter(([k, v]) => k !== a.key && v.date && daysUntil(v.date) >= 0);
  const html = `
  <section class="band page-head"><div class="band-in">
    <h1>${esc(a.title)}</h1>
    <p class="hero-when">${esc(whenText(a.date))}</p>
  </div></section>
  <section class="band"><div class="band-in cols-2">
    <div class="prose">
      ${a.format ? `<h2>Format</h2>${md(a.format)}` : ''}
      ${units.length ? `<h2>What it covers</h2><ul class="cover-list">${units.map(n => {
        const u = C.units.find(x => x.id === n);
        if (!u) return `<li>Unit ${n}</li>`;
        return `<li>${u.ready ? `<a href="#unit-${u.id}">Unit ${u.id}: ${esc(u.title)}</a>` : `Unit ${u.id}: ${esc(u.title)} <span class="muted">(study pages coming soon)</span>`}</li>`;
      }).join('')}</ul>` : ''}
      ${a.notes ? `<h2>Good to know</h2>${md(a.notes)}` : ''}
      ${frqs.length ? `<h2>FRQ practice for this test</h2>${frqListHTML(frqs)}` : ''}
    </div>
    <aside class="side-card">
      <h2>Get ready</h2>
      <p><a class="btn btn-primary" href="#practice">Start a practice test</a></p>
      <p class="muted">${plural(pool, 'question')} on this site cover this test so far.</p>
      <p><a class="btn" href="#frq">FRQ practice</a></p>
      <p><a class="btn" href="#review">Review missed questions</a></p>
      <p><a class="btn" href="#flashcards">Flashcards</a></p>
    </aside>
  </div></section>
  ${others.length ? `<section class="band band-tint"><div class="band-in"><h2>Coming up later</h2><ul>${others.map(([, v]) => `<li><strong>${esc(v.title)}</strong>: ${esc(formatDate(v.date))}</li>`).join('')}</ul></div></section>` : ''}`;
  return { title: a.title, html };
}
