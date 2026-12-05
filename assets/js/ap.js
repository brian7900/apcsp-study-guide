// AP CSP exam reference sheet pseudocode: parse, draw as blocks, and translate to JavaScript.
// Pure functions only (no DOM), so the browser and the Node checking script share this file.

const ASCII = [[/<-/g, '←'], [/!=/g, '≠'], [/<=/g, '≤'], [/>=/g, '≥']];

export function normalizeAP(src) {
  let s = String(src).replace(/\r/g, '');
  // Leave string literals alone while swapping ASCII stand-ins for the exam's symbols.
  return mapOutsideStrings(s, part => ASCII.reduce((p, [re, sym]) => p.replace(re, sym), part));
}

function mapOutsideStrings(s, fn) {
  let out = '', buf = '', i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"') {
      out += fn(buf); buf = '';
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j++;
      out += s.slice(i, j + 1); i = j + 1;
    } else { buf += ch; i++; }
  }
  return out + fn(buf);
}

// Split into tokens: header/statement lines, with every { and } outside strings as its own token.
function lex(src) {
  const toks = [];
  for (const raw of normalizeAP(src).split('\n')) {
    let buf = '', inStr = false;
    const flush = () => { const t = buf.trim(); if (t) toks.push(t); buf = ''; };
    for (const ch of raw) {
      if (ch === '"') inStr = !inStr;
      if (!inStr && (ch === '{' || ch === '}')) { flush(); toks.push(ch); } else buf += ch;
    }
    flush();
  }
  return toks;
}

const RE = {
  if: /^IF\s*\((.*)\)$/,
  repeatUntil: /^REPEAT\s+UNTIL\s*\((.*)\)$/,
  repeatTimes: /^REPEAT\s+(.+?)\s+TIMES$/,
  forEach: /^FOR\s+EACH\s+([A-Za-z_]\w*)\s+IN\s+(.+)$/,
  proc: /^PROCEDURE\s+([A-Za-z_]\w*)\s*\((.*)\)$/,
};

export function parseAP(src) {
  const toks = lex(src);
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  function block() {
    if (next() !== '{') throw new Error('AP pseudocode: expected { at token ' + i);
    const body = [];
    while (i < toks.length && peek() !== '}') body.push(stmt());
    if (next() !== '}') throw new Error('AP pseudocode: missing }');
    return body;
  }
  function stmt() {
    const t = next();
    let m;
    if ((m = t.match(RE.if))) {
      const node = { t: 'if', cond: m[1].trim(), then: block(), else: null };
      if (peek() === 'ELSE') { next(); node.else = peek() === '{' ? block() : [stmt()]; }
      return node;
    }
    if ((m = t.match(RE.repeatUntil))) return { t: 'repeatUntil', cond: m[1].trim(), body: block() };
    if ((m = t.match(RE.repeatTimes))) return { t: 'repeatTimes', n: m[1].trim(), body: block() };
    if ((m = t.match(RE.forEach))) return { t: 'forEach', v: m[1], list: m[2].trim(), body: block() };
    if ((m = t.match(RE.proc))) return { t: 'proc', name: m[1], params: m[2].split(',').map(p => p.trim()).filter(Boolean), body: block() };
    if (t === '{' || t === '}') throw new Error('AP pseudocode: unexpected ' + t);
    return { t: 'stmt', text: t };
  }
  const prog = [];
  while (i < toks.length) prog.push(stmt());
  return prog;
}

// ---------- Expression translation ----------
const WORDS = { MOD: '%', AND: '&&', OR: '||', NOT: '!' };

export function apExprToJS(expr) {
  return mapOutsideStrings(expr, part => part
    .replace(/≠/g, ' !== ')
    .replace(/≤/g, ' <= ')
    .replace(/≥/g, ' >= ')
    .replace(/(^|[^=!<>])=(?!=)/g, '$1 === ')
    .replace(/\b(MOD|AND|OR|NOT)\b/g, w => ' ' + WORDS[w] + ' ')
    .replace(/\bDISPLAY\s*\(/g, '__display(')
    .replace(/\bINPUT\s*\(/g, '__input(')
    .replace(/\bRANDOM\s*\(/g, '__random(')
    .replace(/\bLENGTH\s*\(/g, '__length(')
  );
}

function assignedNames(body, out = new Set()) {
  for (const n of body) {
    if (n.t === 'stmt') { const m = n.text.match(/^([A-Za-z_]\w*)\s*←/); if (m) out.add(m[1]); }
    for (const k of ['then', 'else', 'body']) if (n[k]) assignedNames(n[k], out);
  }
  return out;
}

export function apToJS(src) {
  const prog = parseAP(src);
  let loop = 0;
  const emit = (nodes, ind) => nodes.map(n => one(n, ind)).join('\n');
  const pad = d => '  '.repeat(d);
  function one(n, d) {
    const p = pad(d);
    switch (n.t) {
      case 'if': {
        let s = `${p}if (${apExprToJS(n.cond)}) {\n${emit(n.then, d + 1)}\n${p}}`;
        if (n.else) s += ` else {\n${emit(n.else, d + 1)}\n${p}}`;
        return s;
      }
      case 'repeatTimes': { const k = '__k' + (loop++); return `${p}for (let ${k} = 0, ${k}n = (${apExprToJS(n.n)}); ${k} < ${k}n; ${k}++) {\n${emit(n.body, d + 1)}\n${p}}`; }
      case 'repeatUntil': return `${p}while (!(${apExprToJS(n.cond)})) {\n${p}  __tick();\n${emit(n.body, d + 1)}\n${p}}`;
      case 'forEach': return `${p}for (const ${n.v} of (${apExprToJS(n.list)})) {\n${emit(n.body, d + 1)}\n${p}}`;
      case 'proc': {
        const locals = [...assignedNames(n.body)].filter(v => !n.params.includes(v));
        const decl = locals.length ? `${p}  let ${locals.join(', ')};\n` : '';
        return `${p}function ${n.name}(${n.params.join(', ')}) {\n${decl}${emit(n.body, d + 1)}\n${p}}`;
      }
      default: {
        const t = n.text;
        let m;
        if ((m = t.match(/^RETURN\s*\((.*)\)$/)) || (m = t.match(/^RETURN\s+(.*)$/))) return `${p}return (${apExprToJS(m[1])});`;
        if ((m = t.match(/^(.+?)\s*←\s*(.+)$/))) return `${p}${apExprToJS(m[1])} = ${apExprToJS(m[2])};`;
        return `${p}${apExprToJS(t)};`;
      }
    }
  }
  return emit(prog, 0);
}

// ---------- Block-style drawing (returns an HTML string) ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function apBlocksHTML(src) {
  const prog = parseAP(src);
  const list = nodes => `<div class="blk-list">${nodes.map(node).join('')}</div>`;
  function node(n) {
    switch (n.t) {
      case 'if':
        return `<div class="blk blk-ctl"><div class="blk-head"><b>IF</b> <span class="blk-cond">${esc(n.cond)}</span></div>${list(n.then)}`
          + (n.else ? `<div class="blk-head blk-else"><b>ELSE</b></div>${list(n.else)}` : '') + `</div>`;
      case 'repeatTimes':
        return `<div class="blk blk-ctl"><div class="blk-head"><b>REPEAT</b> <span class="blk-cond">${esc(n.n)}</span> <b>TIMES</b></div>${list(n.body)}</div>`;
      case 'repeatUntil':
        return `<div class="blk blk-ctl"><div class="blk-head"><b>REPEAT UNTIL</b> <span class="blk-cond">${esc(n.cond)}</span></div>${list(n.body)}</div>`;
      case 'forEach':
        return `<div class="blk blk-ctl"><div class="blk-head"><b>FOR EACH</b> <span class="blk-cond">${esc(n.v)}</span> <b>IN</b> <span class="blk-cond">${esc(n.list)}</span></div>${list(n.body)}</div>`;
      case 'proc':
        return `<div class="blk blk-proc"><div class="blk-head"><b>PROCEDURE</b> ${esc(n.name)} <span class="blk-cond">${esc(n.params.join(', '))}</span></div>${list(n.body)}</div>`;
      default:
        return `<div class="blk blk-stmt">${esc(n.text)}</div>`;
    }
  }
  return `<div class="blocks" role="img" aria-label="Block-style version of the pseudocode">${list(prog)}</div>`;
}
