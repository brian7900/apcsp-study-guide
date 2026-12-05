// Small shared helpers for views.
import { marked } from '../vendor/marked.esm.js';
import { esc } from './code.js';
import { beltFor, mastery } from './store.js';

marked.use({ gfm: true, breaks: false });

export { esc };
export const md = s => (s == null || s === '' ? '' : marked.parse(String(s)));
export const mdInline = s => (s == null ? '' : marked.parseInline(String(s)));

export function beltHTML(questions, { label = true } = {}) {
  const m = mastery(questions);
  const b = beltFor(m);
  const pct = Math.round(m.pct * 100);
  const detail = m.total ? `${m.right} of ${m.total} questions right` : 'No questions yet';
  return `<span class="belt-wrap"><span class="belt belt-${b.key}" aria-hidden="true"><span class="belt-knot"></span></span>`
    + (label ? `<span class="belt-text"><strong>${b.name}</strong><span class="muted"> ${m.tried ? pct + '%' : ''}</span><span class="sr-only">, ${detail}</span></span>` : `<span class="sr-only">${b.name}, ${detail}</span>`)
    + `</span>`;
}

const ICONS = {
  check: '<path d="M4 12.5l5 5L20 6.5" />',
  x: '<path d="M6 6l12 12M18 6L6 18" />',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
export const icon = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function shuffle(arr, seed = Date.now()) {
  const a = arr.slice();
  let s = seed % 2147483647 || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
