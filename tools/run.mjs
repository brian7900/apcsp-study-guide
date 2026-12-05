// Runs question code for the checker: CodeHS-style JavaScript, AP pseudocode, Karel and the AP robot.
import vm from 'node:vm';
import { apToJS } from '../assets/js/ap.js';
import { makeWorldAPI, Halt } from '../assets/js/grid.js';

// Seeded stand-in for CodeHS's Randomizer so runs repeat exactly.
function randomizer(seed = 7) {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return {
    nextInt: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    nextBoolean: () => next() < 0.5,
    nextFloat: (lo, hi) => lo + next() * (hi - lo),
  };
}

function inputQueue(inputs = []) {
  const q = inputs.map(String);
  const take = () => { if (!q.length) throw new Error('The program asked for more input than the question gives'); return q.shift(); };
  return {
    readLine: () => take(),
    readInt: () => parseInt(take(), 10),
    readFloat: () => parseFloat(take()),
    readBoolean: () => take().trim().toLowerCase() === 'true',
  };
}

const TIMEOUT = 300;

// CodeHS JavaScript: println/print, read*, Randomizer; start() runs automatically if defined.
export function runJS(code, { inputs = [], seed, extra = {} } = {}) {
  const lines = [''];
  const ctx = {
    println: (x = '') => { lines[lines.length - 1] += String(x); lines.push(''); },
    print: x => { lines[lines.length - 1] += String(x); },
    Randomizer: randomizer(seed), ...inputQueue(inputs), Math, ...extra,
  };
  vm.createContext(ctx);
  let error = null, timedOut = false;
  try {
    vm.runInContext(code + '\n;if (typeof start === "function") start();', ctx, { timeout: TIMEOUT });
  } catch (e) {
    if (/timed out/i.test(e.message)) timedOut = true; else error = e;
  }
  if (lines.at(-1) === '') lines.pop();
  return { out: lines, error, timedOut, ctx };
}

// AP pseudocode: DISPLAY prints each value followed by a space, all on one line.
export function runAP(code, { inputs = [], seed, extra = {} } = {}) {
  let shown = '';
  const iq = inputQueue(inputs), rnd = randomizer(seed);
  let ticks = 0;
  const ctx = {
    __display: x => { shown += String(x) + ' '; },
    __input: () => { const v = iq.readLine(); return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v; },
    __random: (a, b) => rnd.nextInt(a, b),
    __tick: () => { if (++ticks > 100000) throw new Error('loop ran too long'); },
    Math, ...extra,
  };
  vm.createContext(ctx);
  let js = '', error = null, timedOut = false;
  try {
    js = apToJS(code);
    vm.runInContext(js, ctx, { timeout: TIMEOUT });
  } catch (e) {
    if (/timed out|too long/i.test(e.message)) timedOut = true; else error = e;
  }
  return { out: shown.trim() ? [shown.trim()] : [], error, timedOut, js, ctx };
}

export function runKarel(code, world, opts = {}) {
  const api = makeWorldAPI(world);
  const r = runJS(code, { ...opts, extra: { ...api.karel } });
  return { ...r, api };
}

export function runRobot(code, world, opts = {}) {
  const api = makeWorldAPI(world);
  const r = runAP(code, { ...opts, extra: { ...api.robot } });
  const halted = r.error instanceof Halt || (r.error && r.error.name === 'Halt') || /cannot move there/.test(r.error?.message || '');
  return { ...r, api, halted, error: halted ? null : r.error };
}
