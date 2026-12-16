// levels.js — the five museum wings, hand-laid-out.
// Playfield: x 24..1256, y 88..776. Walls and crates block sight and
// movement; planters (bushes) hide a crouched thief; shadow pools
// shrink how far a guard can make you out. Steal every relic, then
// reach the green EXIT door. Guard paths are patrol loops with a
// pause-and-scan at each waypoint, so patience is always rewarded.

export const BOUNDS = { x: 24, y: 88, w: 1232, h: 688 };

const W = (x, y, w, h) => ({ x, y, w, h });          // wall / partition
const C = (x, y, w = 54, h = 54) => ({ x, y, w, h }); // crate cover
const B = (x, y, w = 92, h = 52) => ({ x, y, w, h }); // planter to hide in
const S = (x, y, w, h) => ({ x, y, w, h });          // shadow pool

export const LEVELS = [
  {
    name: '1 · Gallery of Dawn',
    hint: 'Learn the cones. Crouch (Shift) behind crates; the light cannot bend.',
    start: { x: 84, y: 716 },
    exit: { x: 1172, y: 104, w: 64, h: 84 },
    relics: [{ x: 640, y: 196, label: 'Sun Disc' }],
    pebbles: 3, par: 75,
    walls: [
      W(300, 88, 26, 300), W(300, 512, 26, 264),
      W(954, 88, 26, 264), W(954, 476, 26, 300),
      W(470, 404, 340, 26),
    ],
    crates: [C(150, 300), C(150, 470), C(520, 250), C(706, 250),
             C(430, 580), C(790, 580), C(1080, 330), C(1080, 520)],
    bushes: [B(560, 690), B(90, 140)],
    shadows: [S(24, 640, 240, 136), S(1016, 88, 240, 150)],
    lamps: [[200, 200], [640, 330], [1080, 640], [640, 640]],
    guards: [
      { path: [[420, 250], [860, 250]], speed: 62, wait: 1.6 },
      { path: [[860, 640], [420, 640]], speed: 58, wait: 1.6 },
    ],
    cameras: [],
  },
  {
    name: '2 · Sculpture Court',
    hint: 'Cameras sweep on a timer. A pebble (click) turns a guard\'s head.',
    start: { x: 84, y: 716 },
    exit: { x: 44, y: 104, w: 64, h: 84 },
    relics: [
      { x: 640, y: 430, label: 'Marble Muse' },
      { x: 1140, y: 180, label: 'Bronze Stag' },
    ],
    pebbles: 4, par: 110,
    walls: [
      W(400, 220, 26, 340), W(854, 220, 26, 340),
      W(400, 220, 480, 26), W(400, 534, 180, 26), W(700, 534, 180, 26),
      W(180, 88, 26, 220), W(1074, 468, 26, 308),
    ],
    crates: [C(240, 430), C(240, 600), C(520, 300), C(706, 300),
             C(520, 620), C(706, 620), C(960, 300), C(960, 620), C(600, 130)],
    bushes: [B(90, 560), B(1090, 690), B(560, 690)],
    shadows: [S(24, 640, 260, 136), S(1000, 88, 256, 170)],
    lamps: [[300, 180], [640, 160], [980, 180], [640, 430], [300, 680], [980, 680]],
    guards: [
      { path: [[340, 250], [340, 640]], speed: 64, wait: 1.4 },
      { path: [[1030, 640], [1030, 250]], speed: 64, wait: 1.4 },
      { path: [[480, 590], [800, 590]], speed: 60, wait: 1.8 },
    ],
    cameras: [
      { x: 640, y: 114, base: Math.PI / 2, sweep: 0.85, period: 7 },
    ],
  },
  {
    name: '3 · The Vault Wing',
    hint: 'Two relics, crossed patrols. Running is loud — guards hear footsteps.',
    start: { x: 640, y: 716 },
    exit: { x: 608, y: 104, w: 64, h: 84 },
    relics: [
      { x: 150, y: 180, label: 'Jade Key' },
      { x: 1130, y: 180, label: 'Ivory Crown' },
    ],
    pebbles: 4, par: 130,
    walls: [
      W(330, 88, 26, 330), W(924, 88, 26, 330),
      W(330, 560, 26, 216), W(924, 560, 26, 216),
      W(500, 300, 280, 26), W(500, 520, 280, 26),
    ],
    crates: [C(150, 360), C(150, 540), C(1076, 360), C(1076, 540),
             C(470, 170), C(756, 170), C(470, 640), C(756, 640), C(613, 397)],
    bushes: [B(90, 690), B(1098, 690), B(594, 240)],
    shadows: [S(24, 88, 280, 190), S(976, 88, 280, 190), S(490, 640, 300, 136)],
    lamps: [[180, 300], [640, 210], [1100, 300], [640, 640]],
    guards: [
      { path: [[255, 470], [255, 250]], speed: 66, wait: 1.3 },
      { path: [[1025, 250], [1025, 470]], speed: 66, wait: 1.3 },
      { path: [[450, 472], [830, 472]], speed: 70, wait: 1.2 },
      { path: [[830, 600], [450, 600]], speed: 62, wait: 1.5 },
    ],
    cameras: [
      { x: 374, y: 114, base: Math.PI / 2, sweep: 0.8, period: 6.5 },
      { x: 906, y: 114, base: Math.PI / 2, sweep: -0.8, period: 6.5 },
    ],
  },
  {
    name: '4 · Clockwork Archive',
    hint: 'Stacks make long sight-lines. Break line of sight, then let suspicion cool.',
    start: { x: 84, y: 430 },
    exit: { x: 1172, y: 392, w: 64, h: 84 },
    relics: [
      { x: 640, y: 160, label: 'Brass Astrolabe' },
      { x: 640, y: 700, label: 'Sealed Letter' },
    ],
    pebbles: 5, par: 150,
    walls: [
      W(260, 180, 340, 26), W(680, 180, 340, 26),
      W(260, 650, 340, 26), W(680, 650, 340, 26),
      W(260, 180, 26, 200), W(994, 180, 26, 200),
      W(260, 476, 26, 200), W(994, 476, 26, 200),
      W(500, 404, 280, 26),
    ],
    crates: [C(150, 220), C(150, 590), C(1076, 220), C(1076, 590),
             C(430, 280), C(796, 280), C(430, 520), C(796, 520)],
    bushes: [B(90, 120), B(1098, 690), B(594, 300)],
    shadows: [S(24, 340, 200, 190), S(1056, 340, 200, 190)],
    lamps: [[640, 300], [640, 560], [160, 430], [1120, 430]],
    guards: [
      { path: [[360, 248], [920, 248]], speed: 72, wait: 1.1 },
      { path: [[920, 612], [360, 612]], speed: 72, wait: 1.1 },
      { path: [[218, 640], [218, 220]], speed: 66, wait: 1.3 },
      { path: [[1152, 220], [1152, 640]], speed: 66, wait: 1.3 },
      { path: [[360, 466], [920, 466]], speed: 58, wait: 2.0 },
    ],
    cameras: [
      { x: 640, y: 114, base: Math.PI / 2, sweep: 0.9, period: 6 },
      { x: 640, y: 750, base: -Math.PI / 2, sweep: 0.9, period: 6 },
    ],
  },
  {
    name: '5 · Crown Jewel Rotunda',
    hint: 'The Star of Velvet, three cameras, six guards. Ghost it for three stars.',
    start: { x: 640, y: 724 },
    exit: { x: 608, y: 104, w: 64, h: 84 },
    relics: [
      { x: 640, y: 400, label: 'Star of Velvet' },
      { x: 150, y: 170, label: 'Ruby Diadem' },
      { x: 1130, y: 170, label: 'Sapphire Orb' },
    ],
    pebbles: 6, par: 190,
    walls: [
      W(470, 270, 340, 26), W(470, 504, 340, 26),
      W(470, 270, 26, 150), W(784, 270, 26, 150),
      W(470, 380, 26, 150), W(784, 380, 26, 150),
      W(300, 88, 26, 240), W(954, 88, 26, 240),
      W(300, 548, 26, 228), W(954, 548, 26, 228),
    ],
    crates: [C(150, 380), C(150, 560), C(1076, 380), C(1076, 560),
             C(560, 160), C(666, 160), C(560, 620), C(666, 620),
             C(360, 397), C(866, 397)],
    bushes: [B(90, 690), B(1098, 690), B(594, 690)],
    shadows: [S(24, 88, 250, 180), S(1006, 88, 250, 180), S(490, 640, 300, 136)],
    lamps: [[640, 400], [180, 280], [1100, 280], [640, 160], [640, 680]],
    guards: [
      { path: [[252, 480], [252, 260]], speed: 70, wait: 1.2 },
      { path: [[1028, 260], [1028, 480]], speed: 70, wait: 1.2 },
      { path: [[400, 240], [880, 240]], speed: 74, wait: 1.0 },
      { path: [[880, 590], [400, 590]], speed: 74, wait: 1.0 },
      { path: [[440, 430], [440, 430]], speed: 60, wait: 2.4 },
      { path: [[840, 430], [840, 430]], speed: 60, wait: 2.4 },
    ],
    cameras: [
      { x: 640, y: 114, base: Math.PI / 2, sweep: 0.95, period: 5.5 },
      { x: 50, y: 430, base: 0, sweep: 0.8, period: 6.5 },
      { x: 1230, y: 430, base: Math.PI, sweep: 0.8, period: 6.5 },
    ],
  },
];
