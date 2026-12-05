// Karel and AP robot grid worlds: parse a small text picture, draw it as SVG, and simulate commands.
// World text: one row per line, top row = north, cells separated by spaces.
//   .  open square        #  blocked (wall) square     *  gray target square
//   1-9  that many tennis balls        > < ^ v  the robot/Karel and the way it faces
//   A robot token can carry a ball count or target after it: >2  ^*
// Pure functions only (no DOM), shared by the browser and the checking script.

const DIRS = { '>': 'E', '<': 'W', '^': 'N', 'v': 'S' };
const SYM = { E: '>', W: '<', N: '^', S: 'v' };
const ORDER = ['N', 'E', 'S', 'W'];
const DELTA = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };
const NAME = { N: 'north', E: 'east', S: 'south', W: 'west' };

export function parseWorld(text) {
  const lines = String(text).trim().split('\n').map(l => l.trim()).filter(Boolean);
  const cells = [], robot = { r: -1, c: -1, dir: 'E' };
  lines.forEach((line, r) => {
    cells.push(line.split(/\s+/).map((tok, c) => {
      const cell = { blocked: false, goal: false, balls: 0 };
      let t = tok;
      if (DIRS[t[0]]) { robot.r = r; robot.c = c; robot.dir = DIRS[t[0]]; t = t.slice(1); }
      if (t === '#') cell.blocked = true;
      else if (t.includes('*')) cell.goal = true;
      const n = t.match(/\d+/); if (n) cell.balls = Number(n[0]);
      return cell;
    }));
  });
  const cols = Math.max(...cells.map(r => r.length));
  cells.forEach(row => { while (row.length < cols) row.push({ blocked: false, goal: false, balls: 0 }); });
  return { rows: cells.length, cols, cells, robot };
}

export function worldToText(w) {
  return w.cells.map((row, r) => row.map((cell, c) => {
    let t = cell.blocked ? '#' : '';
    if (!cell.blocked) t = (cell.goal ? '*' : '') + (cell.balls ? String(cell.balls) : '');
    if (w.robot.r === r && w.robot.c === c) return SYM[w.robot.dir] + t;
    return t || '.';
  }).join(' ')).join('\n');
}

export function describeWorld(w, who = 'The robot') {
  const parts = [`${w.rows} by ${w.cols} grid.`];
  if (w.robot.r >= 0) parts.push(`${who} is in row ${w.robot.r + 1}, column ${w.robot.c + 1}, facing ${NAME[w.robot.dir]}.`);
  const blocked = [], goals = [], balls = [];
  w.cells.forEach((row, r) => row.forEach((cell, c) => {
    const at = `row ${r + 1} column ${c + 1}`;
    if (cell.blocked) blocked.push(at);
    if (cell.goal) goals.push(at);
    if (cell.balls) balls.push(`${cell.balls} ball${cell.balls > 1 ? 's' : ''} at ${at}`);
  }));
  if (blocked.length) parts.push(`Blocked squares: ${blocked.join('; ')}.`);
  if (goals.length) parts.push(`Gray target square: ${goals.join('; ')}.`);
  if (balls.length) parts.push(`Tennis balls: ${balls.join('; ')}.`);
  return parts.join(' ');
}

// SVG drawing. Colours come from CSS custom properties so both themes work.
export function worldSVG(text, { label = '', who = 'The robot', size = 34 } = {}) {
  const w = parseWorld(text);
  const pad = 2, W = w.cols * size + pad * 2, H = w.rows * size + pad * 2;
  let s = '';
  w.cells.forEach((row, r) => row.forEach((cell, c) => {
    const x = pad + c * size, y = pad + r * size;
    const cls = cell.blocked ? 'g-wall' : cell.goal ? 'g-goal' : 'g-open';
    s += `<rect class="${cls}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
    if (cell.balls) {
      s += `<circle class="g-ball" cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.28}"/>`;
      if (cell.balls > 1) s += `<text class="g-count" x="${x + size / 2}" y="${y + size / 2 + 4}" text-anchor="middle">${cell.balls}</text>`;
    }
  }));
  if (w.robot.r >= 0) {
    const cx = pad + w.robot.c * size + size / 2, cy = pad + w.robot.r * size + size / 2, k = size * 0.34;
    const rot = { N: 0, E: 90, S: 180, W: 270 }[w.robot.dir];
    s += `<polygon class="g-robot" points="${cx},${cy - k} ${cx + k * 0.85},${cy + k * 0.8} ${cx - k * 0.85},${cy + k * 0.8}" transform="rotate(${rot} ${cx} ${cy})"/>`;
  }
  const desc = (label ? label + '. ' : '') + describeWorld(w, who);
  return `<svg class="grid-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${desc.replace(/"/g, '&quot;')}">${s}</svg>`;
}

// ---------- Simulation ----------
export class Halt extends Error {}

export function makeWorldAPI(text) {
  const w = parseWorld(text);
  const inside = (r, c) => r >= 0 && c >= 0 && r < w.rows && c < w.cols;
  const open = (r, c) => inside(r, c) && !w.cells[r][c].blocked;
  const turn = k => { w.robot.dir = ORDER[(ORDER.indexOf(w.robot.dir) + k + 4) % 4]; };
  const ahead = (k = 0) => { const d = ORDER[(ORDER.indexOf(w.robot.dir) + k + 4) % 4]; const [dr, dc] = DELTA[d]; return [w.robot.r + dr, w.robot.c + dc]; };
  const here = () => w.cells[w.robot.r][w.robot.c];
  const karel = {
    move() { const [r, c] = ahead(); if (!open(r, c)) throw new Error('Karel crashed into a wall'); w.robot.r = r; w.robot.c = c; },
    turnLeft() { turn(-1); }, turnRight() { turn(1); }, turnAround() { turn(2); },
    putBall() { here().balls++; },
    takeBall() { if (!here().balls) throw new Error('Karel tried to take a ball where there is none'); here().balls--; },
    frontIsClear: () => open(...ahead(0)), frontIsBlocked: () => !open(...ahead(0)),
    leftIsClear: () => open(...ahead(-1)), leftIsBlocked: () => !open(...ahead(-1)),
    rightIsClear: () => open(...ahead(1)), rightIsBlocked: () => !open(...ahead(1)),
    ballsPresent: () => here().balls > 0, noBallsPresent: () => here().balls === 0,
    facingNorth: () => w.robot.dir === 'N', facingEast: () => w.robot.dir === 'E',
    facingSouth: () => w.robot.dir === 'S', facingWest: () => w.robot.dir === 'W',
    notFacingNorth: () => w.robot.dir !== 'N', notFacingEast: () => w.robot.dir !== 'E',
    notFacingSouth: () => w.robot.dir !== 'S', notFacingWest: () => w.robot.dir !== 'W',
  };
  const REL = { forward: 0, right: 1, backward: 2, left: -1 };
  const robot = {
    // AP rule: a move into a blocked square or off the grid leaves the robot in place and ends the program.
    MOVE_FORWARD() { const [r, c] = ahead(); if (!open(r, c)) throw new Halt('The robot cannot move there, so the program ends'); w.robot.r = r; w.robot.c = c; },
    ROTATE_LEFT() { turn(-1); }, ROTATE_RIGHT() { turn(1); },
    CAN_MOVE(dir) { if (!(dir in REL)) throw new Error('CAN_MOVE needs left, right, forward or backward'); return open(...ahead(REL[dir])); },
    GoalReached: () => here().goal,
    left: 'left', right: 'right', forward: 'forward', backward: 'backward',
  };
  return { world: w, karel, robot, text: () => worldToText(w), balls: () => here().balls };
}
