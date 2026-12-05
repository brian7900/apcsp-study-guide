import { getCard, setCard } from '../store.js';
import { esc, mdInline, shuffle } from '../ui.js';

const unitOptions = C => C.units.filter(u => u.ready).map(u => `<option value="${u.id}">Unit ${u.id}: ${esc(u.title)}</option>`).join('');

export function renderFlashcards(C) {
  const html = `
  <section class="band page-head"><div class="band-in"><h1>Flashcards</h1>
    <p>Every key term from the lessons. Flip a card, then mark whether you knew it.</p></div></section>
  <section class="band"><div class="band-in narrow">
    <div class="fc-controls">
      <label class="field"><span>Unit</span><select id="fc-unit"><option value="all">All units</option>${unitOptions(C)}</select></label>
      <label class="opt"><input type="checkbox" id="fc-learning"> Only cards I'm still learning</label>
      <button type="button" class="btn" id="fc-shuffle">Shuffle</button>
    </div>
    <div id="fc"></div>
  </div></section>`;
  return {
    title: 'Flashcards', html,
    mount(el) {
      const box = el.querySelector('#fc');
      let deck = [], i = 0, flipped = false;
      const build = (mix = false) => {
        const u = el.querySelector('#fc-unit').value, onlyL = el.querySelector('#fc-learning').checked;
        deck = C.terms.filter(t => (u === 'all' || t.unit === Number(u)) && (!onlyL || getCard(t.id) !== 'known'));
        if (mix) deck = shuffle(deck);
        i = 0; flipped = false; draw();
      };
      const draw = () => {
        if (!deck.length) { box.innerHTML = `<p class="empty">No cards here. ${el.querySelector('#fc-learning').checked ? "You've marked every card in this set as known." : ''}</p>`; return; }
        const t = deck[i], known = deck.filter(c => getCard(c.id) === 'known').length;
        box.innerHTML = `
          <p class="fc-count">Card ${i + 1} of ${deck.length}. Known: ${known}.</p>
          <button type="button" class="fc-card${flipped ? ' flipped' : ''}" id="fc-card" aria-live="polite">
            <span class="fc-side">${flipped ? `<span class="fc-term-small">${esc(t.term)}</span><span class="fc-def">${mdInline(t.def)}</span>${t.ap ? `<span class="ap-name">On the AP exam: ${mdInline(t.ap)}</span>` : ''}` : `<span class="fc-term">${esc(t.term)}</span><span class="fc-hint">Lesson ${esc(t.lesson)}. Press to flip.</span>`}</span>
          </button>
          <div class="fc-actions">
            <button type="button" class="btn" data-a="prev" ${i === 0 ? 'disabled' : ''}>Previous</button>
            <button type="button" class="btn${getCard(t.id) === 'learning' ? ' on' : ''}" data-a="learning" aria-pressed="${getCard(t.id) === 'learning'}">Still learning</button>
            <button type="button" class="btn${getCard(t.id) === 'known' ? ' on' : ''}" data-a="known" aria-pressed="${getCard(t.id) === 'known'}">Got it</button>
            <button type="button" class="btn" data-a="next" ${i === deck.length - 1 ? 'disabled' : ''}>Next</button>
          </div>
          <p class="muted small">Keyboard: space flips, left and right arrows move, K marks got it, L marks still learning.</p>`;
      };
      box.addEventListener('click', e => {
        if (e.target.closest('#fc-card')) { flipped = !flipped; draw(); box.querySelector('#fc-card').focus(); return; }
        const b = e.target.closest('[data-a]'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'prev' && i > 0) { i--; flipped = false; }
        if (a === 'next' && i < deck.length - 1) { i++; flipped = false; }
        if (a === 'known' || a === 'learning') { setCard(deck[i].id, a); if (i < deck.length - 1) { i++; flipped = false; } }
        draw();
        box.querySelector(`[data-a="${a}"]`)?.focus();
      });
      const onKey = e => {
        if (e.target.matches('select, input')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowright') box.querySelector('[data-a=next]')?.click();
        else if (k === 'arrowleft') box.querySelector('[data-a=prev]')?.click();
        else if (k === 'k') box.querySelector('[data-a=known]')?.click();
        else if (k === 'l') box.querySelector('[data-a=learning]')?.click();
        else if (k === ' ' && !e.target.matches('button')) { e.preventDefault(); box.querySelector('#fc-card')?.click(); }
      };
      document.addEventListener('keydown', onKey);
      el.querySelector('#fc-unit').addEventListener('change', () => build());
      el.querySelector('#fc-learning').addEventListener('change', () => build());
      el.querySelector('#fc-shuffle').addEventListener('click', () => build(true));
      build();
      return () => document.removeEventListener('keydown', onKey);
    },
  };
}

export function renderGlossary(C) {
  const html = `
  <section class="band page-head"><div class="band-in"><h1>Glossary</h1>
    <p>Every term from the lessons, with the name the AP exam uses when it's different.</p></div></section>
  <section class="band"><div class="band-in narrow">
    <div class="fc-controls">
      <label class="field grow"><span>Search terms</span><input type="search" id="g-q" placeholder="Try loop, Boolean, MOD" autocomplete="off"></label>
      <label class="field"><span>Unit</span><select id="g-unit"><option value="all">All units</option>${unitOptions(C)}</select></label>
    </div>
    <p class="muted" id="g-count" role="status" aria-live="polite"></p>
    <div id="g-list"></div>
  </div></section>`;
  return {
    title: 'Glossary', html,
    mount(el) {
      const draw = () => {
        const q = el.querySelector('#g-q').value.trim().toLowerCase(), u = el.querySelector('#g-unit').value;
        const list = C.terms.filter(t => (u === 'all' || t.unit === Number(u)) && (!q || (t.term + ' ' + t.def + ' ' + (t.ap || '')).toLowerCase().includes(q)));
        el.querySelector('#g-count').textContent = `${list.length} term${list.length === 1 ? '' : 's'}`;
        const groups = {};
        list.forEach(t => { const L = t.term[0].toUpperCase(); (groups[/[A-Z]/.test(L) ? L : '#'] ||= []).push(t); });
        el.querySelector('#g-list').innerHTML = Object.keys(groups).sort().map(L => `<section class="g-group"><h2>${L}</h2><dl class="vocab">${groups[L].map(t => `<div><dt>${esc(t.term)}</dt><dd>${mdInline(t.def)}${t.ap ? ` <span class="ap-name">On the AP exam: ${mdInline(t.ap)}</span>` : ''} <a class="small" href="#lesson-${t.lesson.replace(/\./g, '-')}">Lesson ${esc(t.lesson)}</a></dd></div>`).join('')}</dl></section>`).join('') || '<p class="empty">No terms match that search.</p>';
      };
      el.querySelector('#g-q').addEventListener('input', draw);
      el.querySelector('#g-unit').addEventListener('change', draw);
      draw();
    },
  };
}
