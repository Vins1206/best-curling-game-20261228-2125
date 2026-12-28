// Button House — sheet geometry, teams and tuning constants.
// The sheet is drawn top-down, hack on the left, house on the right.
// All distances are canvas pixels on a 1280x800 logical stage.

export const STAGE = { width: 1280, height: 800 };

export const SHEET = {
  left: 36,
  right: 1244,
  top: 176,
  bottom: 624,
  centerY: 400,
  hackX: 158,
  nearHogX: 318,
  farHogX: 838,
  teeX: 1036,
  backLineX: 1188,
  sideTopY: 198,
  sideBottomY: 602,
  houseRings: [118, 79, 41, 15], // 12-foot, 8-foot, 4-foot, button
};

export const STONE_RADIUS = 17;

export const TEAMS = [
  {
    id: 'you',
    name: 'YOU',
    club: 'Ember Curling Club',
    handle: '#d7263d',
    handleDark: '#8f1424',
    handleLight: '#ff6b7a',
  },
  {
    id: 'cpu',
    name: 'CPU',
    club: 'Frostbite Curling Club',
    handle: '#f2b705',
    handleDark: '#a87c02',
    handleLight: '#ffd94d',
  },
];

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6, // per team
  firstHammer: 0, // the player throws last in end 1
};

export const PHYSICS = {
  friction: 47, // px/s^2 of deceleration on clean ice
  sweptFrictionScale: 0.7, // sweeping stretches the slide
  curlAccel: 9, // peak sideways acceleration from the turn, px/s^2
  sweptCurlScale: 0.3, // sweeping also straightens the line
  restitution: 0.93, // stone-on-stone bounciness
  stopSpeed: 4, // below this a stone is at rest
  maxPowerSpeed: 575, // fastest delivery the power meter can throw
  minPowerSpeed: 130,
};

export const DIFFICULTIES = {
  club: { label: 'Club', aimError: 0.016, powerError: 0.045, smart: 0.45 },
  pro: { label: 'Pro', aimError: 0.009, powerError: 0.028, smart: 0.75 },
  champion: { label: 'Champion', aimError: 0.005, powerError: 0.017, smart: 0.95 },
};

// Named weights the player can preset with keys 1/2/3. Speeds are tuned so a
// clean, unswept stone stops near the named spot on an empty sheet.
export const WEIGHT_PRESETS = [
  { key: '1', name: 'Guard', speed: 262 },
  { key: '2', name: 'Draw', speed: 290 },
  { key: '3', name: 'Takeout', speed: 470 },
];
