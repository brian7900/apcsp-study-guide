// Code display: syntax colouring for CodeHS JavaScript and AP pseudocode, plus the Text / Blocks toggle.
import { apBlocksHTML, normalizeAP } from './ap.js';
import { worldSVG } from './grid.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const JS_KW = new Set(['var', 'let', 'const', 'function', 'if', 'else', 'for', 'while', 'return', 'break', 'continue', 'true', 'false', 'new', 'null', 'undefined']);
const AP_KW = new Set(['IF', 'ELSE', 'REPEAT', 'TIMES', 'UNTIL', 'FOR', 'EACH', 'IN', 'PROCEDURE', 'RETURN', 'AND', 'OR', 'NOT', 'MOD', 'true', 'false']);
const AP_FN = new Set(['DISPLAY', 'INPUT', 'RANDOM', 'MOVE_FORWARD', 'ROTATE_LEFT', 'ROTATE_RIGHT', 'CAN_MOVE', 'LENGTH', 'APPEND', 'INSERT', 'REMOVE']);

export function highlight(src, lang) {
  const ap = lang === 'ap' || lang === 'robot';
  const code = ap ? normalizeAP(src) : String(src);
  const re = ap
    ? /("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(←|≠|≤|≥)|([\s\S])/g
    : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(\s*\()?|([\s\S])/g;
  let out = '', m;
  while ((m = re.exec(code))) {
    if (ap) {
      const [, str, num, id, sym, other] = m;
      if (str) out += `<span class="t-str">${esc(str)}</span>`;
      else if (num) out += `<span class="t-num">${num}</span>`;
      else if (id) out += AP_KW.has(id) ? `<span class="t-kw">${id}</span>` : AP_FN.has(id) ? `<span class="t-fn">${id}</span>` : esc(id);
      else if (sym) out += `<span class="t-op">${sym}</span>`;
      else out += esc(other);
    } else {
      const [, com, str, num, id, call, other] = m;
      if (com) out += `<span class="t-com">${esc(com)}</span>`;
      else if (str) out += `<span class="t-str">${esc(str)}</span>`;
      else if (num) out += `<span class="t-num">${num}</span>`;
      else if (id) out += (JS_KW.has(id) ? `<span class="t-kw">${id}</span>` : call ? `<span class="t-fn">${esc(id)}</span>` : esc(id)) + (call ? esc(call) : '');
      else out += esc(other);
    }
  }
  return out;
}

const LANG_LABEL = { js: 'CodeHS JavaScript', ap: 'AP pseudocode', robot: 'AP pseudocode (robot)', karel: 'Karel (CodeHS JavaScript)' };

let seq = 0;
// A code panel. AP pseudocode gets a Text / Blocks toggle; everything else shows text only.
export function codePanel(src, lang, { caption = '' } = {}) {
  const id = 'cp' + (++seq);
  const label = LANG_LABEL[lang] || 'Code';
  const text = `<pre class="code" tabindex="0" aria-label="${esc(label)}"><code>${highlight(String(src).replace(/\n$/, ''), lang)}</code></pre>`;
  if (lang !== 'ap' && lang !== 'robot') {
    return `<figure class="codefig"><figcaption class="code-lang">${esc(caption || label)}</figcaption>${text}</figure>`;
  }
  let blocks = '';
  try { blocks = apBlocksHTML(src); } catch { blocks = ''; }
  if (!blocks) return `<figure class="codefig"><figcaption class="code-lang">${esc(caption || label)}</figcaption>${text}</figure>`;
  return `<figure class="codefig" data-view="text" id="${id}">
    <figcaption class="code-lang"><span>${esc(caption || label)}</span>
      <span class="seg" role="group" aria-label="Show pseudocode as">
        <button type="button" class="seg-b" data-show="text" aria-pressed="true">Text</button>
        <button type="button" class="seg-b" data-show="blocks" aria-pressed="false">Blocks</button>
      </span></figcaption>
    <div class="cp-text">${text}</div><div class="cp-blocks" hidden>${blocks}</div></figure>`;
}

// One delegated listener handles every Text / Blocks toggle on the page.
export function wireCodePanels(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('.seg-b');
    if (!b) return;
    const fig = b.closest('.codefig');
    const show = b.dataset.show;
    fig.querySelector('.cp-text').hidden = show !== 'text';
    fig.querySelector('.cp-blocks').hidden = show !== 'blocks';
    fig.querySelectorAll('.seg-b').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
}

export function worldFigure(text, { caption = '', who = 'The robot' } = {}) {
  return `<figure class="gridfig">${worldSVG(text, { label: caption, who })}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

export { esc };
