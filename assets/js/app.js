// App shell: loads content, routes on the URL hash (#unit-4, #lesson-4-4, ...), and renders views.
import { loadContent } from './content.js';
import { getTheme, setTheme, resetAll, canSave } from './store.js';
import { wireCodePanels } from './code.js';
import { esc, icon } from './ui.js';
import * as home from './views/home.js';
import * as units from './views/units.js';
import * as lesson from './views/lesson.js';
import * as practice from './views/practice.js';
import * as study from './views/study.js';
import * as assess from './views/assessment.js';
import * as frq from './views/frq.js';
import * as cheat from './views/cheatsheet.js';

const main = document.getElementById('main');
let C = null, cleanup = null;

const ROUTES = [
  [/^$|^home$/, () => home.render(C)],
  [/^units$/, () => units.renderIndex(C)],
  [/^unit-(\d+)$/, m => units.renderUnit(C, Number(m[1]))],
  [/^quiz-unit-(\d+)$/, m => units.renderUnitQuiz(C, Number(m[1]))],
  [/^print-unit-(\d+)$/, m => units.renderPrint(C, Number(m[1]))],
  [/^lesson-([\w-]+)$/, m => lesson.render(C, m[1])],
  [/^practice$/, () => practice.renderBuilder(C)],
  [/^review$/, () => practice.renderReview(C)],
  [/^flashcards$/, () => study.renderFlashcards(C)],
  [/^glossary$/, () => study.renderGlossary(C)],
  [/^assessment$/, () => assess.render(C)],
  [/^frq$/, () => frq.renderIndex(C)],
  [/^cheatsheet$/, () => cheat.render(C)],
  [/^frq-(\d+-\d+)$/, m => frq.render(C, m[1])],
];

const NAV = [['home', 'Home'], ['units', 'Units'], ['practice', 'Practice test'], ['frq', 'FRQs'], ['review', 'Review'], ['flashcards', 'Flashcards'], ['glossary', 'Glossary'], ['cheatsheet', 'Cheat sheet'], ['assessment', 'Test info']];
const SECTION = { unit: 'units', lesson: 'units', quiz: 'units', print: 'units', frq: 'frq' };

function route() {
  if (!C) return;
  cleanup && cleanup(); cleanup = null;
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
  let view = null;
  for (const [re, fn] of ROUTES) { const m = hash.match(re); if (m) { view = fn(m); break; } }
  if (!view) view = { title: 'Page not found', html: `<section class="band"><h1>Page not found</h1><p>That link doesn't match a page on this site. <a href="#home">Go to the home page</a>.</p></section>` };
  document.title = view.title ? `${view.title} | ${C.site.title}` : C.site.title;
  main.innerHTML = view.html;
  document.body.dataset.view = (hash.split('-')[0] || 'home');
  const sec = SECTION[hash.split('-')[0]] || hash || 'home';
  document.querySelectorAll('.nav a').forEach(a => { if (a.dataset.nav === sec) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.getElementById('menu').classList.remove('open');
  document.getElementById('menu-btn').setAttribute('aria-expanded', 'false');
  if (view.mount) cleanup = view.mount(main) || null;
  window.scrollTo(0, 0);
  const h1 = main.querySelector('h1');
  if (h1 && route.ready) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  route.ready = true;
}

function applyTheme() {
  const t = getTheme();
  const root = document.documentElement;
  if (t === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = t;
  const btn = document.getElementById('theme-btn');
  const label = { auto: 'Theme: match device', light: 'Theme: light', dark: 'Theme: dark' }[t];
  btn.innerHTML = icon({ auto: 'auto', light: 'sun', dark: 'moon' }[t]) + `<span class="sr-only">${label}. Change theme.</span>`;
  btn.title = label;
}

function shell() {
  const nav = document.getElementById('menu');
  nav.innerHTML = NAV.map(([k, label]) => `<a href="#${k}" data-nav="${k}">${label}</a>`).join('');
  document.getElementById('brand').textContent = C.site.title;
  document.getElementById('menu-btn').addEventListener('click', e => {
    const open = nav.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('theme-btn').addEventListener('click', () => {
    const order = ['auto', 'light', 'dark'];
    setTheme(order[(order.indexOf(getTheme()) + 1) % 3]); applyTheme();
  });
  const reset = document.getElementById('reset-btn');
  reset.addEventListener('click', () => {
    if (reset.dataset.armed) { resetAll(); reset.textContent = 'Progress erased'; delete reset.dataset.armed; setTimeout(() => { reset.textContent = 'Reset my progress'; route(); }, 1500); return; }
    reset.dataset.armed = '1'; reset.textContent = 'Press again to erase all progress';
    setTimeout(() => { if (reset.dataset.armed) { delete reset.dataset.armed; reset.textContent = 'Reset my progress'; } }, 5000);
  });
  if (!canSave()) document.getElementById('save-note').textContent = 'This browser is blocking saved progress, so your belts and review list reset when you close the page.';
  wireCodePanels(main);
}

async function boot() {
  applyTheme();
  try {
    C = await loadContent();
  } catch (e) {
    main.innerHTML = `<section class="band"><h1>The study guide couldn't load</h1><p>${esc(e.message)}</p><p>If you just edited a content file, check it for a typo near the line named above.</p></section>`;
    return;
  }
  shell();
  if (C.errors.length) {
    const box = document.getElementById('content-errors');
    box.hidden = false;
    box.innerHTML = `<p><strong>Some content didn't load:</strong></p><ul>${C.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`;
  }
  window.addEventListener('hashchange', route);
  route();
}

boot();
