// Loads every content file (YAML) and builds one index the views read from.
import { load as yamlLoad, CORE_SCHEMA } from '../vendor/js-yaml.mjs';

// CORE_SCHEMA keeps dates such as 2026-12-14 as plain text instead of turning them into Date objects.
export const parseYAML = text => yamlLoad(text, { schema: CORE_SCHEMA });

export const BIG_IDEAS = {
  CRD: 'Creative Development', DAT: 'Data', AAP: 'Algorithms and Programming',
  CSN: 'Computer Systems and Networks', IOC: 'Impact of Computing',
};

async function getYAML(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path} could not be loaded (HTTP ${res.status})`);
  const text = await res.text();
  try { return parseYAML(text) || {}; }
  catch (e) { throw new Error(`${path}: ${e.reason || e.message}${e.mark ? ` (line ${e.mark.line + 1})` : ''}`); }
}

export const slugOf = lessonId => String(lessonId).replace(/\./g, '-');

// Every question ends up with the same tag fields, whether the file spelled them out or the lesson supplied them.
function tagQuestion(q, defaults, source) {
  const out = { ...q, source };
  for (const k of ['unit', 'lesson', 'bigIdea', 'ced']) if (out[k] == null && defaults[k] != null) out[k] = defaults[k];
  out.unit = Number(out.unit);
  out.lesson = out.lesson == null ? null : String(out.lesson);
  out.type = out.type || 'single';
  out.lang = out.lang || (out.code ? 'js' : 'none');
  out.answer = Array.isArray(out.answer) ? out.answer.map(String) : String(out.answer);
  out.exclude = out.exclude || [];
  return out;
}

export async function loadContent(base = 'content/') {
  const errors = [];
  const site = await getYAML(base + 'site.yml');
  let assessments = { assessments: {} };
  try { assessments = await getYAML(base + 'assessments.yml'); } catch (e) { errors.push(e.message); }

  const C = {
    site, assessments: assessments.assessments || {}, currentKey: assessments.current,
    units: [], lessonById: new Map(), questions: new Map(), terms: [], frqs: [], errors,
  };

  for (const u of site.units || []) {
    const unit = { id: Number(u.id), title: u.title, folder: u.folder, ready: false, lessons: [], review: [], frqs: [], data: {} };
    C.units.push(unit);
    if (!u.folder || u.ready === false) continue;
    const dir = `${base}units/${u.folder}/`;
    try {
      unit.data = await getYAML(dir + 'unit.yml');
      unit.ready = true;
    } catch (e) { errors.push(e.message); continue; }
    const files = unit.data.lessons || [];
    const loaded = await Promise.all(files.map(f => getYAML(`${dir}lessons/${f}`).catch(e => { errors.push(e.message); return null; })));
    for (const L of loaded) {
      if (!L) continue;
      const lesson = { ...L, id: String(L.id), unitId: unit.id, slug: slugOf(L.id) };
      const defaults = { unit: unit.id, lesson: lesson.id, bigIdea: (lesson.bigIdeas || unit.data.bigIdeas || ['AAP'])[0], ced: (lesson.ced || [])[0] };
      lesson.quiz = (L.quiz || []).map(q => tagQuestion(q, defaults, 'quiz'));
      lesson.check = (L.check || []).map(q => tagQuestion(q, defaults, 'check'));
      for (const q of [...lesson.quiz, ...lesson.check]) C.questions.set(q.id, q);
      for (const t of L.terms || []) C.terms.push({ ...t, unit: unit.id, lesson: lesson.id, lessonTitle: lesson.title, id: `${lesson.id}:${t.term}` });
      unit.lessons.push(lesson);
      C.lessonById.set(lesson.id, lesson);
    }
    try {
      const rev = await getYAML(dir + 'review.yml');
      unit.review = (rev.questions || []).map(q => tagQuestion(q, { unit: unit.id, lesson: null, bigIdea: (unit.data.bigIdeas || ['AAP'])[0] }, 'review'));
      for (const q of unit.review) C.questions.set(q.id, q);
    } catch (e) { if (!/HTTP 404/.test(e.message)) errors.push(e.message); }
    if (unit.data.frq) {
      try {
        const f = await getYAML(dir + unit.data.frq);
        unit.frqs = (f.frqs || []).map((q, i) => ({ ...q, unit: unit.id, n: i + 1, slug: `${unit.id}-${i + 1}`, lessons: (q.lessons || []).map(String), bigIdea: q.bigIdea || 'AAP' }));
        C.frqs.push(...unit.frqs);
      } catch (e) { errors.push(e.message); }
    }
  }
  C.terms.sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
  if (site.cheatsheet) {
    try { C.cheatsheet = await getYAML(base + site.cheatsheet); } catch (e) { errors.push(e.message); }
  }
  return C;
}

// Scored questions only (lesson quizzes and unit reviews); check-yourself items are practice.
export function scoredQuestions(C) {
  return [...C.questions.values()].filter(q => q.source !== 'check');
}

export function unitQuestions(unit) {
  return [...unit.lessons.flatMap(l => l.quiz), ...unit.review];
}

// The review set for one test, as defined in content/assessments.yml.
export function questionsForAssessment(C, key) {
  const a = C.assessments[key];
  if (!a) return [];
  const cov = a.covers || {};
  const units = (cov.units || []).map(Number), lessons = (cov.lessons || []).map(String);
  const ideas = cov.bigIdeas || [], ced = (cov.ced || []).map(String);
  return scoredQuestions(C).filter(q => !q.exclude.includes(key) && (
    units.includes(q.unit) || (q.lesson && lessons.includes(q.lesson)) || ideas.includes(q.bigIdea) || (q.ced && ced.includes(String(q.ced)))
  ));
}

// Free-response questions for one test: same tags as the multiple-choice review set.
export function frqsForAssessment(C, key) {
  const a = C.assessments[key];
  if (!a) return [];
  const cov = a.covers || {};
  const units = (cov.units || []).map(Number), lessons = (cov.lessons || []).map(String), ideas = cov.bigIdeas || [];
  return C.frqs.filter(f => !(f.exclude || []).includes(key) && (units.includes(f.unit) || f.lessons.some(l => lessons.includes(l)) || ideas.includes(f.bigIdea)));
}

export function currentAssessment(C) {
  const key = C.currentKey && C.assessments[C.currentKey] ? C.currentKey : Object.keys(C.assessments)[0];
  return key ? { key, ...C.assessments[key] } : null;
}

// Whole days from today (local date) to a YYYY-MM-DD date.
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

export function formatDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
