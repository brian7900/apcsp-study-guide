import { currentAssessment, questionsForAssessment, scoredQuestions } from '../content.js';
import { missedIds } from '../store.js';
import { esc, plural, shuffle } from '../ui.js';
import { runTest, runPractice } from '../quiz.js';

const STYLES = [['js', 'JavaScript'], ['ap', 'AP pseudocode'], ['karel', 'Karel'], ['robot', 'AP robot'], ['none', 'Concepts (no code)']];

// Pick n questions, keeping roughly one in eight as select-two when the pool has them.
export function pickQuestions(pool, n, seed = Date.now()) {
  const two = shuffle(pool.filter(q => q.type === 'selectTwo'), seed);
  const one = shuffle(pool.filter(q => q.type !== 'selectTwo'), seed + 1);
  const wantTwo = Math.min(two.length, Math.max(n >= 8 && two.length ? 1 : 0, Math.round(n / 8)));
  const chosen = [...two.slice(0, wantTwo), ...one.slice(0, n - wantTwo)];
  if (chosen.length < n) chosen.push(...two.slice(wantTwo, wantTwo + n - chosen.length));
  return shuffle(chosen, seed + 2);
}

export function renderBuilder(C) {
  const a = currentAssessment(C);
  const ready = C.units.filter(u => u.ready);
  const html = `
  <section class="band page-head"><div class="band-in"><h1>Practice test</h1>
    <p>Build a test from any mix of lessons. You'll see your score and every explanation when you submit.</p></div></section>
  <section class="band"><div class="band-in narrow" id="pt">
    <form class="builder" id="builder" novalidate>
      <fieldset><legend>What to study</legend>
        ${a ? `<label class="opt"><input type="radio" name="scope" value="test" checked> Everything for the ${esc(a.title)}</label>` : ''}
        <label class="opt"><input type="radio" name="scope" value="pick"${a ? '' : ' checked'}> Let me choose lessons</label>
        <div class="pick" id="pick" ${a ? 'hidden' : ''}>
          ${ready.map(u => `<fieldset class="pick-unit"><legend><label><input type="checkbox" data-unit="${u.id}" checked> Unit ${u.id}: ${esc(u.title)}</label></legend>
            ${u.lessons.map(l => `<label class="opt sub"><input type="checkbox" name="lesson" value="${esc(l.id)}" data-of="${u.id}" checked> ${esc(l.number || l.id)} ${esc(l.title)}</label>`).join('')}
            ${u.review.length ? `<label class="opt sub"><input type="checkbox" name="review" value="${u.id}" data-of="${u.id}" checked> Unit ${u.id} review questions</label>` : ''}
          </fieldset>`).join('')}
          ${C.units.filter(u => !u.ready).length ? `<p class="muted small">Units ${C.units.filter(u => !u.ready).map(u => u.id).join(', ')} are coming soon.</p>` : ''}
        </div>
      </fieldset>
      <fieldset><legend>Question styles</legend>
        <div class="inline-opts">${STYLES.map(([k, t]) => `<label class="opt"><input type="checkbox" name="style" value="${k}" checked> ${t}</label>`).join('')}</div>
      </fieldset>
      <div class="row2">
        <label class="field"><span>Number of questions</span>
          <select id="count"><option>10</option><option selected>20</option><option>30</option><option>45</option><option value="all">All available</option></select></label>
        <label class="field"><span>Timer</span>
          <select id="timer"><option value="0" selected>No timer</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option></select></label>
      </div>
      <p class="muted small">The AP exam allows about 1¾ minutes per question. About one question in eight is a "select two answers" question.</p>
      <p class="avail" role="status" aria-live="polite"></p>
      <button type="submit" class="btn btn-primary btn-lg">Start the test</button>
    </form></div></section>`;

  return {
    title: 'Practice test', html,
    mount(el) {
      const form = el.querySelector('#builder'), box = el.querySelector('#pt');
      let runner = null;
      const pool = () => {
        const scope = form.querySelector('input[name=scope]:checked').value;
        let qs;
        if (scope === 'test') qs = questionsForAssessment(C, a.key);
        else {
          const lessons = new Set([...form.querySelectorAll('input[name=lesson]:checked')].map(i => i.value));
          const reviews = new Set([...form.querySelectorAll('input[name=review]:checked')].map(i => Number(i.value)));
          qs = scoredQuestions(C).filter(q => (q.lesson && lessons.has(q.lesson)) || (q.source === 'review' && reviews.has(q.unit)));
        }
        const styles = new Set([...form.querySelectorAll('input[name=style]:checked')].map(i => i.value));
        return qs.filter(q => styles.has(q.lang));
      };
      const update = () => {
        el.querySelector('#pick').hidden = form.querySelector('input[name=scope]:checked').value !== 'pick';
        el.querySelector('.avail').textContent = `${plural(pool().length, 'question')} match your choices.`;
      };
      form.addEventListener('change', e => {
        if (e.target.dataset.unit) form.querySelectorAll(`[data-of="${e.target.dataset.unit}"]`).forEach(c => { c.checked = e.target.checked; });
        update();
      });
      form.addEventListener('submit', e => {
        e.preventDefault();
        const p = pool();
        if (!p.length) { el.querySelector('.avail').textContent = 'No questions match. Choose at least one lesson and one question style.'; return; }
        const want = form.querySelector('#count').value;
        const n = want === 'all' ? p.length : Math.min(Number(want), p.length);
        const minutes = Number(form.querySelector('#timer').value);
        const qs = pickQuestions(p, n);
        const title = form.querySelector('input[name=scope]:checked').value === 'test' && a ? `${a.title} practice` : 'Practice test';
        runner = runTest(box, qs, { title, minutes, onExit: () => { location.hash = '#practice'; window.dispatchEvent(new HashChangeEvent('hashchange')); } });
        box.querySelector('.test-title').setAttribute('tabindex', '-1'); box.querySelector('.test-title').focus();
      });
      update();
      return () => runner && runner.stop();
    },
  };
}

export function renderReview(C) {
  const ids = missedIds().filter(id => C.questions.has(id));
  const qs = ids.map(id => C.questions.get(id));
  const html = `
  <section class="band page-head"><div class="band-in"><h1>Review mode</h1>
    <p>Questions you missed in any quiz or practice test come back here. Answer one right twice in a row and it leaves your list.</p></div></section>
  <section class="band"><div class="band-in narrow" id="rv">
    ${qs.length ? `<p>You have ${plural(qs.length, 'question')} to review.</p>
      <ul class="miss-list">${Object.entries(qs.reduce((g, q) => { const k = q.lesson ? `Lesson ${q.lesson}` : `Unit ${q.unit} review`; (g[k] ||= []).push(q); return g; }, {})).map(([k, v]) => `<li>${esc(k)}: ${v.length}</li>`).join('')}</ul>
      <button type="button" class="btn btn-primary btn-lg" id="start-review">Start reviewing</button>`
    : `<p class="empty">Nothing to review yet. When you miss a question in a lesson quiz, a unit review or a practice test, it shows up here. <a href="#practice">Take a practice test</a> to find your weak spots.</p>`}
  </div></section>`;
  return {
    title: 'Review mode', html,
    mount(el) {
      const b = el.querySelector('#start-review');
      if (b) b.addEventListener('click', () => runPractice(el.querySelector('#rv'), shuffle(qs), { title: 'Review', emptyText: 'Nothing to review.' }));
    },
  };
}
