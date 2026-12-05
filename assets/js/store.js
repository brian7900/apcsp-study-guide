// Progress saved only in this browser (localStorage). No accounts, no network.
const KEY = 'apcsp-study-guide-v1';
const blank = () => ({ q: {}, cards: {}, visited: {}, frq: {}, last: null, theme: 'auto' });
let state = blank();
let saveOK = true;

try {
  const raw = localStorage.getItem(KEY);
  if (raw) state = { ...blank(), ...JSON.parse(raw) };
} catch { saveOK = false; }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveOK = true; } catch { saveOK = false; }
}

export const canSave = () => saveOK;

// One answer to one question. Review mode retires a missed question after two correct answers in a row.
export function recordAnswer(id, correct) {
  const r = state.q[id] || { tries: 0, right: 0, last: null, streak: 0, missed: false };
  r.tries++;
  if (correct) { r.right++; r.streak++; if (r.missed && r.streak >= 2) r.missed = false; }
  else { r.streak = 0; r.missed = true; }
  r.last = correct ? 1 : 0;
  r.at = Date.now();
  state.q[id] = r;
  save();
  return r;
}

export const getAnswer = id => state.q[id] || null;
export const missedIds = () => Object.entries(state.q).filter(([, r]) => r.missed).sort((a, b) => b[1].at - a[1].at).map(([id]) => id);

// Share of these questions whose most recent answer was correct, plus how many were tried at all.
export function mastery(questions) {
  const ids = questions.map(q => q.id);
  const tried = ids.filter(id => state.q[id]).length;
  const right = ids.filter(id => state.q[id] && state.q[id].last === 1).length;
  return { total: ids.length, tried, right, pct: ids.length ? right / ids.length : 0 };
}

// Mojo Dojo belts: progress shown as the belt a student has earned on these questions.
export const BELTS = [
  { min: 1, key: 'black', name: 'Black belt' },
  { min: 0.85, key: 'brown', name: 'Brown belt' },
  { min: 0.7, key: 'blue', name: 'Blue belt' },
  { min: 0.55, key: 'green', name: 'Green belt' },
  { min: 0.4, key: 'orange', name: 'Orange belt' },
  { min: 0.25, key: 'yellow', name: 'Yellow belt' },
  { min: 0, key: 'white', name: 'White belt' },
];
export function beltFor(m) {
  if (!m.total || !m.tried) return { key: 'none', name: 'Not started' };
  return BELTS.find(b => m.pct >= b.min);
}

export function setCard(id, value) { state.cards[id] = value; save(); }
export const getCard = id => state.cards[id] || null;

export function markVisited(lessonId) { state.visited[lessonId] = Date.now(); state.last = lessonId; save(); }
export const lastLesson = () => state.last;
export const visited = id => Boolean(state.visited[id]);

// Free-response practice: the student's draft answer and their rubric self-score, per FRQ.
export const getFRQ = id => state.frq[id] || { draft: '', scores: {} };
export function saveFRQDraft(id, text) { state.frq[id] = { ...getFRQ(id), draft: text, at: Date.now() }; save(); }
export function saveFRQScore(id, part, pts) { const r = getFRQ(id); state.frq[id] = { ...r, scores: { ...r.scores, [part]: pts }, at: Date.now() }; save(); }

export function setTheme(t) { state.theme = t; save(); }
export const getTheme = () => state.theme || 'auto';

export function resetAll() { const theme = state.theme; state = blank(); state.theme = theme; save(); }
