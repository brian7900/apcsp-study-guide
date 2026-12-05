// The JavaScript / AP pseudocode cheat sheet, built from content/cheatsheet.yml. Prints on two pages.
import { esc, md, mdInline, icon } from '../ui.js';
import { highlight } from '../code.js';

const cell = (src, lang) => src
  ? `<pre class="cs-code"><code>${highlight(String(src).replace(/\n$/, ''), lang)}</code></pre>`
  : '<span class="cs-none">No match</span>';

export function render(C) {
  const cs = C.cheatsheet;
  if (!cs) return { title: 'Cheat sheet', html: `<section class="band"><div class="band-in"><h1>Cheat sheet</h1><p>The cheat sheet file (content/cheatsheet.yml) didn't load.</p></div></section>` };
  const sections = (cs.sections || []).map((s, i) => {
    const [h1, h2] = s.headers || ['CodeHS JavaScript', 'AP pseudocode'];
    const robot = /robot/i.test(h2);
    return `<section class="cs-sec" aria-labelledby="cs${i}">
      <h2 id="cs${i}">${esc(s.title)} ${(s.units || []).length ? `<span class="cs-units">Unit${s.units.length > 1 ? 's' : ''} ${s.units.join(', ')}</span>` : ''}</h2>
      <div class="table-wrap"><table class="cs-tbl">
        <thead><tr><th scope="col">${esc(h1)}</th><th scope="col">${esc(h2)}</th><th scope="col">What to know</th></tr></thead>
        <tbody>${(s.rows || []).map(r => `<tr><td>${cell(r.js, 'js')}</td><td>${cell(r.ap, robot ? 'robot' : 'ap')}</td><td>${mdInline(r.note || '')}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>`;
  }).join('');
  const html = `
  <section class="band page-head no-print"><div class="band-in">
    <h1>${esc(cs.title || 'Cheat sheet')}</h1>
    <div class="lede">${md(cs.intro || '')}</div>
    <p class="cs-actions"><button type="button" class="btn btn-primary" id="cs-print">${icon('print')} Print the cheat sheet</button></p>
  </div></section>
  <article class="band cheat"><div class="band-in">
    <h1 class="print-only">${esc(cs.title || 'Cheat sheet')}</h1>
    ${(cs.watchOut || []).length ? `<aside class="cs-watch"><h2>Watch out</h2><ul>${cs.watchOut.map(x => `<li>${mdInline(x)}</li>`).join('')}</ul></aside>` : ''}
    ${sections}
  </div></article>`;
  return { title: 'Cheat sheet', html, mount(el) { el.querySelector('#cs-print').addEventListener('click', () => window.print()); } };
}
