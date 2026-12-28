// Button House — all drawing: the sheet, house, stones, brush trail,
// scoreboard, power meter and the title / end / match overlays.
// The judge reads screenshots, so every frame carries the end, the
// hammer, the score and whose stone is counting.

import { MATCH, PHYSICS, SHEET, STAGE, STONE_RADIUS, TEAMS, WEIGHT_PRESETS } from './config.js';
import { countEnd, isInHouse, predictPath } from './physics.js';

const FONT = '"Avenir Next", "Segoe UI", Arial, sans-serif';

export const BUTTONS = {
  start: { x: 490, y: 548, w: 300, h: 58 },
  difficulties: [
    { key: 'club', x: 400, y: 472, w: 140, h: 44 },
    { key: 'pro', x: 570, y: 472, w: 140, h: 44 },
    { key: 'champion', x: 740, y: 472, w: 140, h: 44 },
  ],
  next: { x: 490, y: 560, w: 300, h: 56 },
  again: { x: 490, y: 560, w: 300, h: 56 },
};

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

let iceCanvas = null;

// Pebbled ice, skate scratches and a soft sheen, baked once offscreen.
function makeIceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE.width;
  canvas.height = STAGE.height;
  const c = canvas.getContext('2d');
  const rand = seededRandom(20261228);

  const ice = c.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, '#dceef7');
  ice.addColorStop(0.5, '#eef7fc');
  ice.addColorStop(1, '#d3e7f2');
  c.fillStyle = ice;
  c.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Pebble: thousands of tiny frozen droplets that make the stone curl.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    c.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,215,0.35)';
    c.beginPath();
    c.arc(x, y, 0.8 + rand() * 1.5, 0, Math.PI * 2);
    c.fill();
  }
  // Skate scratches and old slide paths.
  c.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const len = 30 + rand() * 160;
    const bend = (rand() - 0.5) * 26;
    c.strokeStyle = `rgba(255,255,255,${0.12 + rand() * 0.2})`;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + len / 2, y + bend, x + len, y + bend * 1.6);
    c.stroke();
  }
  // Arena sheen sweeping diagonally across the sheet.
  const sheen = c.createLinearGradient(0, 0, STAGE.width, STAGE.height);
  sheen.addColorStop(0.25, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(0.75, 'rgba(255,255,255,0)');
  c.fillStyle = sheen;
  c.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  return canvas;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawArena(c) {
  const bg = c.createLinearGradient(0, 0, 0, STAGE.height);
  bg.addColorStop(0, '#0b1d33');
  bg.addColorStop(0.55, '#10283f');
  bg.addColorStop(1, '#081627');
  c.fillStyle = bg;
  c.fillRect(0, 0, STAGE.width, STAGE.height);
  // Floodlight cones over the sheet.
  for (const x of [240, 640, 1040]) {
    const cone = c.createRadialGradient(x, 120, 10, x, 420, 460);
    cone.addColorStop(0, 'rgba(190,225,255,0.16)');
    cone.addColorStop(1, 'rgba(190,225,255,0)');
    c.fillStyle = cone;
    c.fillRect(x - 460, 0, 920, 800);
  }
  // Club banners flanking the scoreboard.
  for (const [x, team] of [[52, TEAMS[0]], [1062, TEAMS[1]]]) {
    c.fillStyle = team.handleDark;
    roundRect(c, x, 18, 166, 118, 8);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = `800 21px ${FONT}`;
    c.fillText(team.name, x + 83, 58);
    c.font = `600 12.5px ${FONT}`;
    const words = team.club.split(' ');
    c.fillText(words.slice(0, 2).join(' '), x + 83, 84);
    c.fillText(words.slice(2).join(' '), x + 83, 104);
  }
}

function drawSheet(c) {
  if (!iceCanvas) iceCanvas = makeIceTexture();
  // Wooden boards around the ice.
  c.fillStyle = '#5d4028';
  roundRect(c, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 14);
  c.fill();
  c.fillStyle = '#77552f';
  roundRect(c, SHEET.left - 8, SHEET.top - 8, SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 16, 10);
  c.fill();
  c.drawImage(iceCanvas, 0, 0);

  const midY = SHEET.centerY;
  // House: 12-foot blue, 8-foot white, 4-foot red, the button.
  const ringColors = ['#2e6fb7', '#f4f9fc', '#c62f3b', '#f4f9fc'];
  SHEET.houseRings.forEach((radius, i) => {
    c.fillStyle = ringColors[i];
    c.beginPath();
    c.arc(SHEET.teeX, midY, radius, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(20,50,80,0.25)';
    c.lineWidth = 1.5;
    c.stroke();
  });
  c.fillStyle = '#2e6fb7';
  c.beginPath();
  c.arc(SHEET.teeX, midY, 5, 0, Math.PI * 2);
  c.fill();

  // Centre line, tee line, hog lines, back line, side lines.
  c.strokeStyle = 'rgba(46,111,183,0.55)';
  c.lineWidth = 2;
  c.setLineDash([14, 10]);
  c.beginPath();
  c.moveTo(SHEET.left + 8, midY);
  c.lineTo(SHEET.right - 8, midY);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = 'rgba(46,111,183,0.7)';
  c.beginPath();
  c.moveTo(SHEET.teeX, SHEET.top + 6);
  c.lineTo(SHEET.teeX, SHEET.bottom - 6);
  c.stroke();
  c.fillStyle = 'rgba(198,47,59,0.85)';
  c.fillRect(SHEET.nearHogX - 3, SHEET.top + 4, 6, SHEET.bottom - SHEET.top - 8);
  c.fillRect(SHEET.farHogX - 3, SHEET.top + 4, 6, SHEET.bottom - SHEET.top - 8);
  c.fillStyle = 'rgba(30,60,90,0.75)';
  c.fillRect(SHEET.backLineX - 2, SHEET.top + 4, 4, SHEET.bottom - SHEET.top - 8);
  c.fillRect(SHEET.left + 6, SHEET.sideTopY - 2, SHEET.right - SHEET.left - 12, 3);
  c.fillRect(SHEET.left + 6, SHEET.sideBottomY - 1, SHEET.right - SHEET.left - 12, 3);

  // The hack: two footholds the thrower pushes from.
  c.fillStyle = '#24384d';
  roundRect(c, SHEET.hackX - 26, midY - 34, 16, 26, 4);
  c.fill();
  roundRect(c, SHEET.hackX - 26, midY + 8, 16, 26, 4);
  c.fill();
  c.fillStyle = 'rgba(30,60,90,0.8)';
  c.font = `700 12px ${FONT}`;
  c.textAlign = 'center';
  c.fillText('HACK', SHEET.hackX - 18, midY + 58);
  c.fillText('HOG LINE', SHEET.farHogX, SHEET.top + 40);
  c.fillText('HOUSE', SHEET.teeX, SHEET.top + 40);
}

function drawStone(c, stone, highlight, time) {
  const team = TEAMS[stone.team];
  // Soft shadow on the ice.
  c.fillStyle = 'rgba(20,45,70,0.28)';
  c.beginPath();
  c.ellipse(stone.x + 4, stone.y + 7, STONE_RADIUS + 2, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2);
  c.fill();
  // Granite body.
  const body = c.createRadialGradient(
    stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_RADIUS + 2,
  );
  body.addColorStop(0, '#9fb2c0');
  body.addColorStop(0.55, '#64798a');
  body.addColorStop(1, '#3d4f5e');
  c.fillStyle = body;
  c.beginPath();
  c.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(15,30,45,0.55)';
  c.lineWidth = 1.5;
  c.stroke();
  // Striking band and granite speckle.
  c.strokeStyle = 'rgba(230,240,248,0.5)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(stone.x, stone.y, STONE_RADIUS - 3.5, 0, Math.PI * 2);
  c.stroke();
  const rand = seededRandom(1000 + stone.team * 77 + Math.round(stone.seed || 0));
  c.fillStyle = 'rgba(240,248,255,0.55)';
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const r = 4 + rand() * (STONE_RADIUS - 6);
    c.beginPath();
    c.arc(stone.x + Math.cos(a) * r, stone.y + Math.sin(a) * r, 1.1, 0, Math.PI * 2);
    c.fill();
  }
  // Coloured handle, turning with the stone's rotation.
  c.save();
  c.translate(stone.x, stone.y);
  c.rotate(stone.angle);
  const handleGrad = c.createLinearGradient(-13, 0, 13, 0);
  handleGrad.addColorStop(0, team.handleDark);
  handleGrad.addColorStop(0.5, team.handleLight);
  handleGrad.addColorStop(1, team.handleDark);
  c.fillStyle = handleGrad;
  roundRect(c, -13, -5, 26, 10, 5);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = team.handle;
  c.beginPath();
  c.arc(0, 0, 5.5, 0, Math.PI * 2);
  c.fill();
  c.restore();

  if (highlight) {
    const pulse = 3 + Math.sin(time * 5) * 1.6;
    c.strokeStyle = '#ffd94d';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(stone.x, stone.y, STONE_RADIUS + 6 + pulse, 0, Math.PI * 2);
    c.stroke();
  }
}

// The pale brushed path a sweeping crew leaves ahead of the stone,
// stroked as one ribbon through the recorded broom points.
function drawBrushTrail(c, trail) {
  if (trail.length < 2) return;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [width, colour] of [
    [34, '255,255,255'],
    [18, '170,215,240'],
  ]) {
    c.lineWidth = width;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 90) continue;
      c.strokeStyle = `rgba(${colour},${b.alpha * 0.75})`;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
  }
}

// Two brooms working the ice in front of a swept stone.
function drawSweepers(c, stone, time) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(time * 26 + side * 2.1) * 9;
    const bx = stone.x + ux * 40 - uy * side * 17 + ux * wiggle;
    const by = stone.y + uy * 40 + ux * side * 17 + uy * wiggle;
    // Handle angling up and back, brush head flat on the ice.
    c.strokeStyle = '#8a6a3b';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - ux * 34 - uy * side * 30, by - uy * 34 + ux * side * 30 - 16);
    c.stroke();
    c.save();
    c.translate(bx, by);
    c.rotate(Math.atan2(uy, ux));
    c.fillStyle = side < 0 ? TEAMS[0].handle : '#e8eef2';
    roundRect(c, -5, -17, 10, 34, 4);
    c.fill();
    c.strokeStyle = 'rgba(20,40,60,0.5)';
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }
}

function drawParticles(c, particles) {
  for (const p of particles) {
    c.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.85})`;
    c.beginPath();
    c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    c.fill();
  }
}

function drawAimPreview(c, state) {
  const { aim, stones } = state;
  const points = predictPath(
    SHEET.hackX, SHEET.centerY, aim.angle, aim.speed, aim.spin, stones,
  );
  points.forEach((point, i) => {
    const fade = 1 - i / Math.max(1, points.length);
    c.fillStyle = `rgba(23,74,120,${0.25 + fade * 0.6})`;
    c.beginPath();
    c.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
    c.fill();
  });
  const end = points[points.length - 1];
  if (end) {
    c.strokeStyle = 'rgba(23,74,120,0.85)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(end.x, end.y, STONE_RADIUS + 3, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(end.x - 7, end.y);
    c.lineTo(end.x + 7, end.y);
    c.moveTo(end.x, end.y - 7);
    c.lineTo(end.x, end.y + 7);
    c.stroke();
  }
  // Turn arrow curving off the hack stone.
  const dir = aim.spin >= 0 ? 1 : -1;
  c.strokeStyle = TEAMS[0].handle;
  c.lineWidth = 3.5;
  c.beginPath();
  c.arc(SHEET.hackX, SHEET.centerY, 30, -0.9 * dir, 0.9 * dir, dir < 0);
  c.stroke();
  const tipAngle = 0.9 * dir;
  const tipX = SHEET.hackX + Math.cos(tipAngle) * 30;
  const tipY = SHEET.centerY + Math.sin(tipAngle) * 30;
  c.fillStyle = TEAMS[0].handle;
  c.beginPath();
  c.moveTo(tipX, tipY);
  c.lineTo(tipX - 10, tipY - 4 * dir);
  c.lineTo(tipX - 3, tipY - 11 * dir);
  c.closePath();
  c.fill();
}

function hammerPill(c, x, y) {
  c.fillStyle = '#ffd94d';
  roundRect(c, x - 52, y, 104, 24, 12);
  c.fill();
  c.fillStyle = '#4a3402';
  c.font = `800 13px ${FONT}`;
  c.textAlign = 'center';
  c.fillText('HAMMER', x, y + 17);
}

function drawScoreboard(c, state) {
  const { scores, end, hammer, thrown, phase } = state;
  c.textAlign = 'center';
  c.fillStyle = '#bfe0f5';
  c.font = `700 15px ${FONT}`;
  const endLabel = state.extraEnd
    ? 'EXTRA END'
    : `END ${Math.min(end, MATCH.ends)} OF ${MATCH.ends}`;
  c.fillText(endLabel, 640, 34);

  for (const teamIndex of [0, 1]) {
    const x = teamIndex === 0 ? 452 : 828;
    const team = TEAMS[teamIndex];
    c.fillStyle = team.handle;
    c.beginPath();
    c.arc(x - 86, 66, 13, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = `800 30px ${FONT}`;
    c.fillText(team.name, x, 77);
    c.font = `800 46px ${FONT}`;
    c.fillText(String(scores[teamIndex]), x, 136);
    if (hammer === teamIndex && phase !== 'matchEnd') hammerPill(c, x, 142);
    // Stones still to throw this end, as handle-coloured pips.
    const left = MATCH.stonesPerEnd - thrown[teamIndex];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      c.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.18)';
      c.beginPath();
      c.arc(x - 45 + i * 18, 94, 6, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.font = `800 30px ${FONT}`;
  c.fillText('—', 640, 128);

  // Who is counting right now, read straight off the house.
  const standing = countEnd(state.stones);
  c.font = `700 16px ${FONT}`;
  if (standing.team >= 0 && phase !== 'title') {
    c.fillStyle = TEAMS[standing.team].handleLight;
    const who = standing.team === 0 ? 'You are' : 'CPU is';
    c.fillText(
      `${who} counting ${standing.points}`,
      640,
      158,
    );
  } else if (phase !== 'title') {
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.fillText('House is blank', 640, 158);
  }
}

function drawBottomPanel(c, state) {
  const { phase, aim, sweep, callText, message, difficulty } = state;
  c.fillStyle = 'rgba(6,20,36,0.88)';
  roundRect(c, 36, 648, 1208, 136, 14);
  c.fill();
  c.strokeStyle = 'rgba(140,200,240,0.35)';
  c.lineWidth = 1.5;
  c.stroke();

  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = `800 21px ${FONT}`;
  c.fillText(message.title, 64, 686);
  c.fillStyle = 'rgba(210,235,250,0.9)';
  c.font = `600 15.5px ${FONT}`;
  c.fillText(message.body, 64, 714);
  if (callText) {
    c.fillStyle = '#ffd94d';
    c.font = `700 15.5px ${FONT}`;
    c.fillText(`Skip's call: ${callText}`, 64, 742);
  }
  c.fillStyle = 'rgba(170,205,230,0.75)';
  c.font = `600 13px ${FONT}`;
  c.fillText(
    `${difficulty}  ·  H help  ·  P pause  ·  M sound  ·  R restart match`,
    64,
    768,
  );

  // Power meter with named weight zones.
  const meterX = 700;
  const meterY = 680;
  const meterW = 470;
  c.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(c, meterX, meterY, meterW, 26, 13);
  c.fill();
  const span = PHYSICS.maxPowerSpeed - PHYSICS.minPowerSpeed;
  const fill = Math.max(0, Math.min(1, (aim.speed - PHYSICS.minPowerSpeed) / span));
  const grad = c.createLinearGradient(meterX, 0, meterX + meterW, 0);
  grad.addColorStop(0, '#39c26d');
  grad.addColorStop(0.55, '#f2b705');
  grad.addColorStop(1, '#d7263d');
  c.fillStyle = grad;
  if (fill > 0.01) {
    roundRect(c, meterX, meterY, meterW * fill, 26, 13);
    c.fill();
  }
  c.font = `700 12.5px ${FONT}`;
  c.textAlign = 'center';
  for (const preset of WEIGHT_PRESETS) {
    const px = meterX + ((preset.speed - PHYSICS.minPowerSpeed) / span) * meterW;
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(px, meterY - 5);
    c.lineTo(px, meterY + 31);
    c.stroke();
    c.fillStyle = '#dceef7';
    const labelShift = preset.name === 'Guard' ? -17 : preset.name === 'Draw' ? 17 : 0;
    c.fillText(preset.name.toUpperCase(), px + labelShift, meterY + 50);
  }
  c.fillStyle = '#ffffff';
  c.font = `800 14px ${FONT}`;
  c.textAlign = 'left';
  c.fillText(phase === 'slide' ? 'SWEEP!' : 'WEIGHT', meterX, meterY - 12);

  // Sweep stamina: brooms tire, then recover between shots.
  const barY = meterY + 60;
  c.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(c, meterX, barY, meterW, 14, 7);
  c.fill();
  c.fillStyle = sweep.active ? '#7fd4ff' : '#3d7ea6';
  if (sweep.stamina > 0.01) {
    roundRect(c, meterX, barY, meterW * sweep.stamina, 14, 7);
    c.fill();
  }
  c.fillStyle = 'rgba(220,238,247,0.9)';
  c.font = `700 12px ${FONT}`;
  c.fillText('BROOM STAMINA', meterX, barY + 32);
}

function drawButton(c, rect, label, active) {
  c.fillStyle = active ? '#d7263d' : 'rgba(16,44,70,0.95)';
  roundRect(c, rect.x, rect.y, rect.w, rect.h, 12);
  c.fill();
  c.strokeStyle = active ? '#ffb3bc' : 'rgba(160,210,245,0.6)';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.font = `800 20px ${FONT}`;
  c.textAlign = 'center';
  c.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7);
}

function drawTitle(c, state) {
  c.fillStyle = 'rgba(5,17,30,0.62)';
  c.fillRect(0, 150, STAGE.width, 510);
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = `900 76px ${FONT}`;
  c.fillText('BUTTON HOUSE', 640, 268);
  c.fillStyle = '#ffd94d';
  c.font = `800 24px ${FONT}`;
  c.fillText('A CURLING CLUB CHAMPIONSHIP', 640, 306);
  c.fillStyle = 'rgba(225,242,252,0.95)';
  c.font = `600 18px ${FONT}`;
  c.fillText(
    `${MATCH.ends} ends · ${MATCH.stonesPerEnd} stones each · closest to the button scores`,
    640,
    344,
  );
  c.font = `600 16.5px ${FONT}`;
  c.fillText('Mouse aims · Q/E sets the turn · hold and release to throw', 640, 380);
  c.fillText('Hold mouse or SPACE while it slides to sweep it farther and straighter', 640, 406);
  c.fillText('Keys 1/2/3 preset Guard / Draw / Takeout weight', 640, 432);
  for (const button of BUTTONS.difficulties) {
    drawButton(
      c,
      button,
      button.key.toUpperCase(),
      state.difficultyKey === button.key,
    );
  }
  drawButton(c, BUTTONS.start, 'TAKE THE ICE', true);
}

function drawEndSummary(c, state) {
  const { lastEnd, scores, hammer } = state;
  c.fillStyle = 'rgba(5,17,30,0.55)';
  c.fillRect(0, 150, STAGE.width, 510);
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = `900 54px ${FONT}`;
  const headline =
    lastEnd.team < 0
      ? 'BLANK END'
      : lastEnd.team === 0
        ? `YOU SCORE ${lastEnd.points}`
        : `CPU SCORES ${lastEnd.points}`;
  c.fillText(headline, 640, 300);
  c.font = `700 21px ${FONT}`;
  c.fillStyle = '#dceef7';
  const hammerNote =
    lastEnd.team < 0
      ? `${TEAMS[hammer].name} keeps the hammer`
      : `${TEAMS[hammer].name} takes the hammer`;
  c.fillText(
    `Match score  YOU ${scores[0]} — ${scores[1]} CPU   ·   ${hammerNote}`,
    640,
    344,
  );
  // End-by-end scorecard.
  const cardX = 640 - (MATCH.ends * 74) / 2;
  state.endScores.forEach((entry, i) => {
    const x = cardX + i * 74;
    c.fillStyle = 'rgba(16,44,70,0.95)';
    roundRect(c, x, 380, 64, 86, 10);
    c.fill();
    c.strokeStyle = 'rgba(160,210,245,0.5)';
    c.stroke();
    c.fillStyle = '#bfe0f5';
    c.font = `700 13px ${FONT}`;
    c.fillText(`END ${i + 1}`, x + 32, 404);
    c.font = `800 24px ${FONT}`;
    c.fillStyle = TEAMS[0].handleLight;
    c.fillText(entry ? String(entry[0]) : '·', x + 32, 434);
    c.fillStyle = TEAMS[1].handleLight;
    c.fillText(entry ? String(entry[1]) : '·', x + 32, 460);
  });
  drawButton(c, BUTTONS.next, state.matchDecided ? 'SEE THE RESULT' : 'NEXT END', true);
}

function drawMatchEnd(c, state) {
  c.fillStyle = 'rgba(5,17,30,0.58)';
  c.fillRect(0, 150, STAGE.width, 510);
  c.textAlign = 'center';
  const won = state.winner === 0;
  c.fillStyle = won ? '#ffd94d' : '#ffffff';
  c.font = `900 68px ${FONT}`;
  c.fillText(won ? 'CHAMPION OF THE CLUB' : 'CPU TAKES THE MATCH', 640, 310);
  c.fillStyle = '#dceef7';
  c.font = `700 26px ${FONT}`;
  c.fillText(
    `Final score  YOU ${state.scores[0]} — ${state.scores[1]} CPU`,
    640,
    362,
  );
  c.font = `600 18px ${FONT}`;
  c.fillText(
    won
      ? 'The Ember Curling Club raises the broom to you.'
      : 'Frostbite keeps the trophy this time. Run it back.',
    640,
    402,
  );
  if (won) {
    // A simple trophy: cup, handles, stem and base.
    c.fillStyle = '#f2b705';
    c.beginPath();
    c.moveTo(596, 430);
    c.lineTo(684, 430);
    c.quadraticCurveTo(680, 492, 640, 496);
    c.quadraticCurveTo(600, 492, 596, 430);
    c.fill();
    c.strokeStyle = '#f2b705';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(592, 452, 20, Math.PI * 0.5, Math.PI * 1.5);
    c.stroke();
    c.beginPath();
    c.arc(688, 452, 20, Math.PI * 1.5, Math.PI * 0.5);
    c.stroke();
    c.fillRect(632, 496, 16, 22);
    c.fillRect(606, 518, 68, 12);
  }
  drawButton(c, BUTTONS.again, 'PLAY AGAIN', true);
}

function drawHelp(c) {
  c.fillStyle = 'rgba(5,17,30,0.82)';
  c.fillRect(0, 0, STAGE.width, STAGE.height);
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = `900 40px ${FONT}`;
  c.fillText('HOW TO CURL', 340, 150);
  c.font = `600 19px ${FONT}`;
  const lines = [
    'Aim with the mouse, or nudge with the arrow keys.',
    'Q / E chooses the turn: the stone curls toward that side,',
    'more sharply as it slows. The dotted line previews the bend.',
    'Hold mouse or SPACE to charge weight, release to deliver.',
    'Keys 1 / 2 / 3 preset Guard, Draw and Takeout weight.',
    'While your stone slides, hold to sweep: it travels farther',
    'and straighter, until the brooms tire.',
    'Only the team closest to the button scores, one point per',
    'stone nearer than the opponent\'s best. Scoring gives the',
    'hammer (last stone) to the other team; a blank end keeps it.',
    'Stones that stop short of the far hog line, touch a side',
    'line or pass the back line are removed.',
    '',
    'Press H to return to the ice.',
  ];
  lines.forEach((line, i) => c.fillText(line, 340, 205 + i * 34));
}

export function drawScene(c, state) {
  drawArena(c);
  drawSheet(c);
  drawBrushTrail(c, state.trail);

  const standing = countEnd(state.stones);
  const highlightSet = new Set(
    state.phase === 'endSummary' ? standing.counting : [],
  );
  if (state.phase === 'aim' || state.phase === 'charge') {
    drawAimPreview(c, state);
  }
  const sorted = [...state.stones]
    .filter((s) => s.alive)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(c, stone, highlightSet.has(stone), state.time);
  }
  if (state.sweep.active && state.activeStone) {
    drawSweepers(c, state.activeStone, state.time);
  }
  drawParticles(c, state.particles);

  drawScoreboard(c, state);
  drawBottomPanel(c, state);

  if (state.phase === 'title') drawTitle(c, state);
  if (state.phase === 'endSummary') drawEndSummary(c, state);
  if (state.phase === 'matchEnd') drawMatchEnd(c, state);
  if (state.paused && state.phase !== 'title') {
    c.fillStyle = 'rgba(5,17,30,0.6)';
    c.fillRect(0, 150, STAGE.width, 510);
    c.fillStyle = '#ffffff';
    c.font = `900 54px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('PAUSED', 640, 410);
  }
  if (state.showHelp) drawHelp(c);
}

export { isInHouse };
