// Button House — match flow: ends, hammer, deliveries, sweeping and
// the CPU's turns. Rendering lives in render.js, physics in physics.js,
// shot selection in ai.js; this file is the referee.

import { DIFFICULTIES, MATCH, PHYSICS, SHEET, TEAMS, WEIGHT_PRESETS } from './config.js';
import {
  collideStones,
  countEnd,
  isMoving,
  isOutOfPlay,
  makeStone,
  stepStone,
  stoneSpeed,
} from './physics.js';
import { chooseShot, cpuDelivery, solveAim } from './ai.js';
import { BUTTONS, drawScene } from './render.js';
import { attachInput, pointInRect } from './input.js';
import {
  isMuted,
  playBlankEnd,
  playClack,
  playLose,
  playRelease,
  playScore,
  playSweepSwish,
  playWin,
  setMuted,
  setSlideSound,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
ctx.scale(2, 2); // crisp on retina, logical stage stays 1280x800

const state = {
  phase: 'title',
  stones: [],
  scores: [0, 0],
  endScores: [],
  end: 1,
  extraEnd: false,
  hammer: MATCH.firstHammer,
  turn: 0,
  thrown: [0, 0],
  aim: { angle: 0, speed: 298, spin: 1 },
  sweep: { active: false, held: false, stamina: 1, wiggle: 0 },
  trail: [],
  particles: [],
  activeStone: null,
  callText: '',
  message: { title: 'Button House', body: 'Pick a difficulty and take the ice.' },
  difficultyKey: 'pro',
  difficulty: DIFFICULTIES.pro.label,
  lastEnd: { team: -1, points: 0 },
  matchDecided: false,
  winner: -1,
  paused: false,
  showHelp: false,
  time: 0,
  cpuTimer: 0,
  cpuShot: null,
  chargeDir: 1,
  clackCooldown: 0,
  swishTimer: 0,
  frozen: false,
};

let stoneSeed = 1;
let lastPointerX = null;

function setMessage(title, body) {
  state.message = { title, body };
}

function stonesLeft(team) {
  return MATCH.stonesPerEnd - state.thrown[team];
}

function startMatch() {
  state.scores = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.extraEnd = false;
  state.hammer = MATCH.firstHammer;
  state.matchDecided = false;
  state.winner = -1;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.activeStone = null;
  state.thrown = [0, 0];
  state.turn = 1 - state.hammer; // hammer throws last
  setupTurn();
}

function setupTurn() {
  state.activeStone = null;
  state.sweep.active = false;
  state.sweep.held = false;
  state.sweep.stamina = 1;
  if (stonesLeft(0) === 0 && stonesLeft(1) === 0) {
    finishEnd();
    return;
  }
  if (state.turn === 0) {
    state.phase = 'aim';
    const suggestion = chooseShot(
      0,
      state.stones,
      stonesLeft(0),
      state.hammer === 0,
      1,
    );
    state.aim.angle = suggestion.angle;
    state.aim.speed = suggestion.speed;
    state.aim.spin = suggestion.spin;
    state.callText = suggestion.call;
    setMessage(
      `Your stone — ${stonesLeft(0)} left this end`,
      'Mouse aims, Q/E sets the turn, hold and release to throw.',
    );
  } else {
    state.phase = 'cpuThink';
    state.cpuTimer = 1.15;
    state.callText = '';
    setMessage('CPU is reading the ice…', 'Watch the line it picks.');
  }
}

function deliver(team, angle, speed, spin, call) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.seed = stoneSeed++ * 131;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.delivered = true;
  state.stones.push(stone);
  state.thrown[team] += 1;
  state.activeStone = stone;
  state.phase = 'slide';
  state.callText = call || '';
  playRelease();
  if (team === 0) {
    setMessage('Stone away!', 'Hold mouse or SPACE to sweep it farther and straighter.');
  } else {
    setMessage(`CPU throws: ${call}`, 'No sweeping the other team\'s stone.');
  }
}

function finishEnd() {
  const result = countEnd(state.stones);
  state.lastEnd = result;
  const entry = [0, 0];
  if (result.team >= 0) {
    state.scores[result.team] += result.points;
    entry[result.team] = result.points;
    state.hammer = 1 - result.team; // scoring hands over the hammer
    playScore(result.points);
  } else {
    playBlankEnd(); // blank end: hammer stays where it is
  }
  state.endScores.push(entry);
  const regulationDone = state.end >= MATCH.ends;
  state.matchDecided =
    regulationDone && state.scores[0] !== state.scores[1];
  state.phase = 'endSummary';
  state.callText = '';
  setMessage(
    result.team < 0
      ? 'Blank end'
      : `${TEAMS[result.team].name} scores ${result.points}`,
    'Counting stones are ringed in gold.',
  );
}

function advanceFromSummary() {
  if (state.matchDecided) {
    state.winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.phase = 'matchEnd';
    if (state.winner === 0) playWin();
    else playLose();
    setMessage(
      state.winner === 0 ? 'You win the club championship' : 'CPU wins the match',
      'Play again, or step up a difficulty from the title screen.',
    );
    return;
  }
  if (state.end >= MATCH.ends && state.scores[0] === state.scores[1]) {
    state.extraEnd = true;
  }
  state.end += 1;
  startEnd();
}

function settleSlide() {
  const stone = state.activeStone;
  if (stone && stone.alive && !stone.touchedStone) {
    // A delivered stone that never reaches the far hog line is removed.
    if (stone.x + 17 < SHEET.farHogX) {
      stone.alive = false;
      setMessage('Hogged!', 'Short of the far hog line — the stone is removed.');
    }
  }
  state.sweep.active = false;
  setSlideSound(0, false);
  state.turn = 1 - state.turn;
  // With equal stones the turn simply alternates; if one side is out of
  // stones (never in regulation), the other throws the rest.
  if (stonesLeft(state.turn) === 0 && stonesLeft(1 - state.turn) > 0) {
    state.turn = 1 - state.turn;
  }
  setupTurn();
}

function spawnSpray(stone, count) {
  const speed = stoneSpeed(stone);
  if (speed < 10) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: stone.x + ux * 34 + (Math.random() - 0.5) * 44,
      y: stone.y + uy * 34 + (Math.random() - 0.5) * 44,
      vx: -ux * (30 + Math.random() * 70) + (Math.random() - 0.5) * 50,
      vy: -uy * (30 + Math.random() * 70) + (Math.random() - 0.5) * 50,
      life: 0.5 + Math.random() * 0.5,
      size: 1.2 + Math.random() * 2.4,
    });
  }
}

function updateSlide(dt) {
  const stone = state.activeStone;
  const sweepingNow =
    stone &&
    stone.alive &&
    isMoving(stone) &&
    state.sweep.stamina > 0 &&
    ((stone.team === 0 && state.sweep.held) ||
      (stone.team === 1 && state.cpuShot && state.cpuShot.sweep && stone.x > 660));
  state.sweep.active = Boolean(sweepingNow);
  const intensity = state.sweep.active
    ? Math.min(1, 0.72 + state.sweep.wiggle)
    : 0;
  if (state.sweep.active) {
    state.sweep.stamina = Math.max(0, state.sweep.stamina - dt * 0.17);
    state.swishTimer -= dt;
    if (state.swishTimer <= 0) {
      playSweepSwish();
      state.swishTimer = 0.34;
    }
    spawnSpray(stone, 3);
    const speed = stoneSpeed(stone);
    if (speed > 10) {
      const ux = stone.vx / speed;
      const uy = stone.vy / speed;
      state.trail.push({
        x: stone.x + ux * 44,
        y: stone.y + uy * 44,
        alpha: 0.95,
      });
      if (state.trail.length > 240) state.trail.splice(0, state.trail.length - 240);
    }
  }
  state.sweep.wiggle = Math.max(0, state.sweep.wiggle - dt * 1.8);

  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (const s of state.stones) {
      if (!s.alive) continue;
      stepStone(s, sub, s === stone ? intensity : 0);
    }
    const impact = collideStones(state.stones);
    if (impact > 26 && state.clackCooldown <= 0) {
      playClack(impact);
      state.clackCooldown = 0.09;
    }
    for (const s of state.stones) {
      if (s.alive && isOutOfPlay(s)) {
        s.alive = false;
        s.vx = 0;
        s.vy = 0;
        spawnSpray(s, 10);
      }
    }
  }
  state.clackCooldown = Math.max(0, state.clackCooldown - dt);

  const fastest = Math.max(0, ...state.stones.filter((s) => s.alive).map(stoneSpeed));
  setSlideSound(fastest, state.sweep.active);
  if (!state.stones.some((s) => isMoving(s))) settleSlide();
}

function update(dt) {
  state.time += dt;
  for (const mark of state.trail) mark.alpha -= dt * 0.16;
  state.trail = state.trail.filter((mark) => mark.alpha > 0.02);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.paused || state.showHelp || state.frozen) return;

  if (state.phase === 'charge') {
    state.aim.speed += state.chargeDir * dt * 250;
    if (state.aim.speed >= PHYSICS.maxPowerSpeed) {
      state.aim.speed = PHYSICS.maxPowerSpeed;
      state.chargeDir = -1;
    }
    if (state.aim.speed <= PHYSICS.minPowerSpeed) {
      state.aim.speed = PHYSICS.minPowerSpeed;
      state.chargeDir = 1;
    }
  } else if (state.phase === 'cpuThink') {
    state.cpuTimer -= dt;
    if (state.cpuTimer <= 0) {
      const shot = cpuDelivery(
        1,
        state.stones,
        stonesLeft(1),
        state.hammer === 1,
        state.difficultyKey,
      );
      // The CPU sweeps its draws and guards home, never its takeouts.
      shot.sweep = !shot.call.startsWith('Takeout');
      state.cpuShot = shot;
      deliver(1, shot.angle, shot.speed, shot.spin, shot.call);
    }
  } else if (state.phase === 'slide') {
    updateSlide(dt);
  }
}

// ---- input ---------------------------------------------------------------

function beginCharge() {
  if (state.phase !== 'aim') return;
  state.phase = 'charge';
  state.chargeDir = 1;
  setMessage('Charging weight…', 'Release to deliver. Guard, Draw and Takeout are marked.');
}

function releaseCharge() {
  if (state.phase !== 'charge') return;
  deliver(0, state.aim.angle, state.aim.speed, state.aim.spin, state.callText);
}

attachInput(canvas, {
  onPointerMove(point) {
    if (lastPointerX !== null && state.sweep.held) {
      state.sweep.wiggle = Math.min(
        0.45,
        state.sweep.wiggle + Math.abs(point.x - lastPointerX) / 260,
      );
    }
    lastPointerX = point.x;
    if (state.phase === 'aim' || state.phase === 'charge') {
      const angle = Math.atan2(point.y - SHEET.centerY, point.x - SHEET.hackX);
      state.aim.angle = Math.max(-0.34, Math.min(0.34, angle));
    }
  },
  onPointerDown(point) {
    unlockAudio();
    if (state.phase === 'title') {
      for (const button of BUTTONS.difficulties) {
        if (pointInRect(point, button)) {
          state.difficultyKey = button.key;
          state.difficulty = DIFFICULTIES[button.key].label;
          return;
        }
      }
      if (pointInRect(point, BUTTONS.start)) startMatch();
      return;
    }
    if (state.phase === 'endSummary') {
      if (pointInRect(point, BUTTONS.next)) advanceFromSummary();
      return;
    }
    if (state.phase === 'matchEnd') {
      if (pointInRect(point, BUTTONS.again)) startMatch();
      return;
    }
    if (state.phase === 'aim') beginCharge();
    else if (state.phase === 'slide') state.sweep.held = true;
  },
  onPointerUp() {
    if (state.phase === 'charge') releaseCharge();
    state.sweep.held = false;
  },
  onKeyDown(code) {
    unlockAudio();
    if (code === 'KeyH') state.showHelp = !state.showHelp;
    if (code === 'KeyP') state.paused = !state.paused;
    if (code === 'KeyM') setMuted(!isMuted());
    if (code === 'KeyR' && state.phase !== 'title') startMatch();
    if (code === 'Enter') {
      if (state.phase === 'title') startMatch();
      else if (state.phase === 'endSummary') advanceFromSummary();
      else if (state.phase === 'matchEnd') startMatch();
    }
    if (state.phase === 'aim' || state.phase === 'charge') {
      if (code === 'ArrowLeft') state.aim.angle -= 0.0018;
      if (code === 'ArrowRight') state.aim.angle += 0.0018;
      if (code === 'ArrowUp') state.aim.speed = Math.min(PHYSICS.maxPowerSpeed, state.aim.speed + 5);
      if (code === 'ArrowDown') state.aim.speed = Math.max(PHYSICS.minPowerSpeed, state.aim.speed - 5);
      if (code === 'KeyQ') state.aim.spin = -1;
      if (code === 'KeyE') state.aim.spin = 1;
      for (const preset of WEIGHT_PRESETS) {
        if (code === `Digit${preset.key}`) state.aim.speed = preset.speed;
      }
    }
    if (code === 'Space') {
      if (state.phase === 'aim') beginCharge();
      else if (state.phase === 'slide') state.sweep.held = true;
    }
    if (code === 'KeyS' && state.phase === 'slide') state.sweep.held = true;
  },
  onKeyUp(code) {
    if (code === 'Space') {
      if (state.phase === 'charge') releaseCharge();
      state.sweep.held = false;
    }
    if (code === 'KeyS') state.sweep.held = false;
  },
});

// ---- screenshot staging ----------------------------------------------------
// ?shot=cover|aim|score|final lays out a real mid-match position and
// freezes it, so screenshots are honest renders of this game's own code.

function stagedStone(team, x, y, seed) {
  const stone = makeStone(team, x, y);
  stone.seed = seed;
  stone.angle = seed * 0.7;
  stone.delivered = true;
  state.stones.push(stone);
  return stone;
}

function stageShot(name) {
  state.frozen = true;
  if (name === 'cover') {
    state.phase = 'slide';
    state.end = 3;
    state.scores = [4, 3];
    state.hammer = 0;
    state.thrown = [4, 4];
    stagedStone(1, 1036, 400, 11); // CPU on the button
    stagedStone(0, 985, 352, 22);
    stagedStone(0, 1088, 452, 33);
    stagedStone(1, 952, 470, 44);
    stagedStone(0, 884, 392, 55); // guard
    stagedStone(1, 918, 318, 66);
    const active = stagedStone(0, 742, 446, 77);
    active.vx = 158;
    active.vy = -14;
    active.spin = 1;
    state.activeStone = active;
    state.sweep.active = true;
    state.sweep.stamina = 0.72;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      state.trail.push({
        x: 452 + t * 338,
        y: 494 - t * 60 + Math.sin(t * 5.2) * 4,
        alpha: 0.2 + t * 0.75,
      });
    }
    for (let i = 0; i < 46; i++) {
      state.particles.push({
        x: 760 + Math.random() * 70,
        y: 420 + Math.random() * 60,
        vx: 0,
        vy: 0,
        life: 0.4 + Math.random() * 0.6,
        size: 1.4 + Math.random() * 2.6,
      });
    }
    state.callText = 'Draw to the button';
    setMessage('Sweep! Sweep!', 'Hold mouse or SPACE to sweep it farther and straighter.');
  } else if (name === 'aim') {
    state.phase = 'aim';
    state.end = 2;
    state.scores = [2, 2];
    state.hammer = 1;
    state.thrown = [3, 3];
    stagedStone(1, 1044, 392, 11);
    stagedStone(0, 990, 452, 22);
    stagedStone(1, 902, 332, 33); // corner guard, off the draw line
    stagedStone(0, 952, 322, 44);
    state.aim.spin = 1;
    state.aim.speed = 290;
    state.aim.angle = solveAim(SHEET.teeX, SHEET.centerY + 34, 290, 1);
    state.callText = 'Draw to the button';
    setMessage(
      'Your stone — 3 left this end',
      'Mouse aims, Q/E sets the turn, hold and release to throw.',
    );
  } else if (name === 'score') {
    state.phase = 'endSummary';
    state.end = 3;
    state.scores = [4, 2];
    state.endScores = [[2, 0], [0, 2], [2, 0]];
    state.hammer = 1;
    state.thrown = [6, 6];
    state.lastEnd = { team: 0, points: 2 };
    stagedStone(0, 1028, 394, 11);
    stagedStone(0, 1072, 438, 22);
    stagedStone(1, 968, 470, 33);
    stagedStone(1, 1118, 348, 44);
    stagedStone(0, 900, 386, 55);
    stagedStone(1, 930, 300, 66);
    setMessage('YOU scores 2', 'Counting stones are ringed in gold.');
  } else if (name === 'final') {
    state.phase = 'matchEnd';
    state.end = 4;
    state.scores = [6, 4];
    state.endScores = [[2, 0], [0, 2], [2, 0], [2, 2]];
    state.hammer = 1;
    state.thrown = [6, 6];
    state.winner = 0;
    stagedStone(0, 1036, 400, 11);
    stagedStone(1, 986, 348, 22);
    stagedStone(0, 1092, 456, 33);
    stagedStone(1, 950, 462, 44);
    setMessage('You win the club championship', 'Play again, or step up a difficulty.');
  }
}

const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  stageShot(params.get('shot'));
} else {
  // A dressed house behind the title screen.
  stagedStone(0, 1036, 400, 11);
  stagedStone(1, 982, 350, 22);
  stagedStone(0, 1090, 452, 33);
  stagedStone(1, 946, 466, 44);
  stagedStone(0, 886, 396, 55);
}

// ---- main loop -------------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
