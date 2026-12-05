// Small helper: read every question's answer key from the content files.
import fs from 'node:fs';
import path from 'node:path';
import yaml from '../assets/vendor/js-yaml.mjs';
export async function loadAll(root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')) {
  const P = f => yaml.load(fs.readFileSync(path.join(root, f), 'utf8'), { schema: yaml.CORE_SCHEMA });
  const site = P('content/site.yml'); const keys = {};
  for (const u of site.units.filter(u => u.ready)) {
    const dir = `content/units/${u.folder}`; const unit = P(`${dir}/unit.yml`);
    const files = unit.lessons.map(f => `${dir}/lessons/${f}`).concat(fs.existsSync(path.join(root, dir, 'review.yml')) ? [`${dir}/review.yml`] : []);
    for (const f of files) { const d = P(f); const qs = Array.isArray(d) ? d : [...(d.quiz || []), ...(d.check || []), ...(d.questions || [])]; for (const q of qs) keys[q.id] = q.answer; }
  }
  return keys;
}
