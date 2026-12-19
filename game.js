'use strict';
/* Rocket Rickshaw — Desi Delivery. Vanilla JS + 2D canvas, chase-cam
   pseudo-3D road. All art pre-rendered in Blender from code (Pixar/toy
   style) per Dawud's workflow + gameplay inspo image. */

const W = 390, H = 844;
const HORIZON = 238, PROJ_K = 1050, PROJ_D = 16, PROJ_A = 12694;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let viewScale = 1, viewOX = 0, viewOY = 0;
function resize() {
  // Vertical game on every screen: scale the 390x844 play area to fit
  // (full height on computer), centred, nothing cropped. Re-runs live
  // on resize/rotation; game state is untouched.
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  viewScale = Math.min(innerWidth / W, innerHeight / H) * dpr;
  viewOX = (canvas.width - W * viewScale) / 2;
  viewOY = (canvas.height - H * viewScale) / 2;
  const hud = document.getElementById('hud');
  if (hud) {
    hud.style.left = (viewOX / dpr) + 'px';
    hud.style.top = (viewOY / dpr) + 'px';
    hud.style.width = (W * viewScale / dpr) + 'px';
    hud.style.height = (H * viewScale / dpr) + 'px';
  }
  layoutHomeButtons();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 60));

// ---- Save ----
const SAVE_KEY = 'rocketRickshawSaveV1';
let save = { cash: 0, deliveries: 0, muted: false,
             up: { speed: 0, horn: 0, box: 0, rocket: 0 } };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = Object.assign(save, JSON.parse(raw));
} catch (e) {}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

// ---- Assets ----
const SHEET_NAMES = ['rickshaw', 'rickshaw2', 'scooter', 'car', 'cow',
  'procession', 'monkey', 'building', 'stall', 'restaurant', 'props',
  'man', 'woman', 'arch'];
const sheets = {};
let manifest = null;
async function loadAssets(onProgress) {
  manifest = await (await fetch('img/world.json')).json();
  let done = 0;
  await Promise.all(SHEET_NAMES.map(name => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { sheets[name] = img; onProgress(++done, SHEET_NAMES.length); res(); };
    img.onerror = rej;
    img.src = 'img/' + name + '.webp';
  })));
}

// ---- Road projection ----
const curve = z => 6.5 * Math.sin(z * 0.0038) + 3.0 * Math.sin(z * 0.0013 + 2);
const player = { x: -1.6, z: 0, speed: 0, steer: 0, lean: 0, bounce: 0 };
let shake = 0;
function project(x, z) {
  const dz = z - player.z;
  const s = PROJ_K / (dz + PROJ_D);
  const sx = W / 2 + (x - player.x * 0.62 + (curve(z) - curve(player.z))) * s
             + (shake ? (Math.random() - 0.5) * shake : 0);
  const sy = HORIZON + PROJ_A / (dz + PROJ_D)
             + (shake ? (Math.random() - 0.5) * shake : 0);
  return { x: sx, y: sy, s, dz };
}
function drawSpriteAt(name, col, row, x, z, opts) {
  opts = opts || {};
  const m = manifest.sheets[name];
  const p = project(x, z);
  if (p.dz < -14 || p.dz > 340) return p;
  const worldH = (m.colH && m.colH[col]) || m.worldH;
  const dh = worldH * p.s * (opts.scale || 1);
  const dw = dh * m.cw / m.ch;
  ctx.save();
  ctx.translate(p.x, p.y + (opts.dy || 0));
  if (opts.mirror) ctx.scale(-1, 1);
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.squash) ctx.scale(2 - opts.squash, opts.squash);
  ctx.drawImage(sheets[name], col * m.cw, row * m.ch, m.cw, m.ch,
                -m.axF * dw, -m.ayF * dh, dw, dh);
  ctx.restore();
  return p;
}
function hash(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

// ---- Sky + distant city ----
function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 90);
  g.addColorStop(0, '#5db9f5'); g.addColorStop(0.55, '#a8dcf7');
  g.addColorStop(1, '#ffe3b3');
  ctx.fillStyle = g;
  ctx.fillRect(-40, -40, W + 80, HORIZON + 130);
  // sun glow
  const sg = ctx.createRadialGradient(W * 0.78, 66, 6, W * 0.78, 66, 130);
  sg.addColorStop(0, 'rgba(255,244,190,0.95)');
  sg.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, 240);
  // distant pastel skyline (parallax)
  const off = (curve(player.z) * 6) % 46;
  const cols = ['#f2b8c6', '#f7cfa0', '#e8b4d8', '#f9dcb8', '#eaa6a6'];
  for (let i = -1; i < 11; i++) {
    const bx = i * 46 - off, bh = 30 + hash(i * 3 + Math.floor(player.z / 900)) * 42;
    ctx.fillStyle = cols[Math.abs(i) % cols.length];
    ctx.fillRect(bx, HORIZON + 26 - bh, 40, bh);
    ctx.beginPath(); // dome
    ctx.arc(bx + 20, HORIZON + 26 - bh, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(bx + 18, HORIZON + 2 - bh, 4, 12); // finial
  }
  ctx.fillStyle = '#f0d29a';
  ctx.fillRect(-40, HORIZON + 24, W + 80, H - HORIZON);
}

// ---- Road ----
function quad(x0, z0, x1, z1, fill) {
  const a = project(x0, z0), b = project(x1, z0), c = project(x1, z1), d = project(x0, z1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function drawRoad() {
  const SEG = 6;
  const zStart = Math.floor((player.z - 12) / SEG) * SEG;
  for (let z = zStart + 330; z >= zStart; z -= SEG) {
    const i = Math.round(z / SEG);
    // sidewalks
    quad(-8.8, z, -5, z + SEG, i % 2 ? '#eecfa4' : '#e6c391');
    quad(5, z, 8.8, z + SEG, i % 2 ? '#e6c391' : '#eecfa4');
    // road
    quad(-5, z, 5, z + SEG, i % 2 ? '#545968' : '#5b6070');
    // yellow/black curbs
    quad(-5.45, z, -5, z + SEG, i % 2 ? '#ffd23c' : '#2e2e36');
    quad(5, z, 5.45, z + SEG, i % 2 ? '#2e2e36' : '#ffd23c');
    // centre dashes + lane dashes
    if (i % 2 === 0) {
      quad(-0.15, z + 0.6, 0.15, z + SEG - 0.6, '#ffffff');
      quad(-2.62, z + 1.4, -2.42, z + SEG - 1.4, 'rgba(255,255,255,0.55)');
      quad(2.42, z + 1.4, 2.62, z + SEG - 1.4, 'rgba(255,255,255,0.55)');
    }
  }
}

// ---- Scenery (deterministic by segment) ----
const drawQueue = [];
function queueScenery() {
  const STEP = 13;
  const i0 = Math.floor((player.z - 16) / STEP);
  for (let i = i0; i < i0 + 30; i++) {
    const z = i * STEP + 6;
    for (const side of [-1, 1]) {
      const r = hash(i * 7 + (side > 0 ? 101 : 7));
      const r2 = hash(i * 13 + (side > 0 ? 55 : 3));
      if (isTargetScenery(z, side)) continue;
      if (r < 0.52) {
        drawQueue.push({ z, fn: () => drawSpriteAt('building', (r2 * 4) | 0, 0,
          side * 9.1, z, { mirror: side > 0, scale: 1.12 }) });
      } else if (r < 0.72) {
        const col = (r2 * 3) | 0;
        drawQueue.push({ z, fn: () => {
          drawSpriteAt('stall', col, 0, side * 7.7, z, { mirror: side > 0, scale: 1.05 });
          if (hash(i * 31 + side) < 0.3)
            drawSpriteAt('monkey', (performance.now() / 420 | 0) % 2, 0,
              side * 7.7, z, { scale: 1.15, dy: -project(side * 7.7, z).s * 2.45 });
        } });
      } else if (r < 0.88) {
        drawQueue.push({ z, fn: () => drawSpriteAt('props', r2 < 0.5 ? 0 : 1, 0,
          side * 7.4, z, { mirror: side > 0 }) });
      } else {
        drawQueue.push({ z, fn: () => drawSpriteAt('props', 3 + ((r2 * 3) | 0), 0,
          side * 6.6, z, { scale: 1.6 }) });
      }
      if (i % 2 === 0)
        drawQueue.push({ z: z + 6, fn: () => drawSpriteAt('props', 2, 0,
          side * 6.1, z + 6, { mirror: side > 0, scale: 1.05 }) });
    }
    // bunting across the street
    if (i % 3 === 0) drawQueue.push({ z, fn: () => drawBunting(z) });
    // archway landmark
    if (i > 0 && i % 92 === 0)
      drawQueue.push({ z, fn: () => drawSpriteAt('arch', 0, 0, 0, z, { scale: 1.0 }) });
  }
}
const BUNT_COLS = ['#e23b2e', '#ffb400', '#3fae4a', '#2e6be6', '#ff5d8f', '#ff7a1a'];
function drawBunting(z) {
  const t = performance.now() / 1000;
  const a = project(-8.6, z), b = project(8.6, z);
  const lift = a.s * 5.6;
  ctx.beginPath();
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const f = i / 16;
    pts.push([a.x + (b.x - a.x) * f,
              a.y - lift + Math.sin(f * Math.PI) * lift * 0.16]);
  }
  ctx.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(p => ctx.lineTo(p[0], p[1]));
  ctx.strokeStyle = 'rgba(70,50,30,0.75)';
  ctx.lineWidth = Math.max(1, a.s * 0.05);
  ctx.stroke();
  const fs = Math.max(2, a.s * 0.34);
  for (let i = 1; i < 16; i++) {
    const p = pts[i], flut = Math.sin(t * 6 + i * 1.7 + z) * fs * 0.25;
    ctx.beginPath();
    ctx.moveTo(p[0] - fs * 0.55, p[1]);
    ctx.lineTo(p[0] + fs * 0.55, p[1]);
    ctx.lineTo(p[0] + flut, p[1] + fs * 1.25);
    ctx.closePath();
    ctx.fillStyle = BUNT_COLS[i % BUNT_COLS.length];
    ctx.fill();
  }
}

// ---- Audio (WebAudio synth only) ----
let AC = null, engineOsc = null, engineGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const filt = AC.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 420;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt).connect(engineGain).connect(AC.destination);
    engineOsc.start();
  } catch (e) {}
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!AC || save.muted) return;
  const t0 = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol || 0.16, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(AC.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseBurst(dur, vol, freq) {
  if (!AC || save.muted) return;
  const n = AC.sampleRate * dur, buf = AC.createBuffer(1, n, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(AC.destination);
  src.start();
}
const sfx = {
  horn() { tone(392, 0.32, 'square', 0.10); tone(494, 0.32, 'square', 0.10); },
  cash() { [880, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.18, null, i * 0.07)); },
  pickup() { tone(523, 0.14, 'triangle', 0.18, 784); },
  crash() { noiseBurst(0.28, 0.5, 220); tone(90, 0.3, 'sine', 0.35, 45); },
  boost() { noiseBurst(0.7, 0.28, 1400); tone(220, 0.7, 'sawtooth', 0.06, 880); },
  moo() { tone(196, 0.5, 'sawtooth', 0.10, 147); },
  jingle() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.1)); },
  pop() { tone(700, 0.08, 'sine', 0.14, 1100); },
};

// ---- Game state ----
const FOODS = [
  { name: 'BIRYANI + NAAN', icons: '🍛 + 🫓' },
  { name: 'BUTTER CHICKEN', icons: '🍗 + 🍚' },
  { name: 'SAMOSA PLATE', icons: '🥟 + 🍵' },
  { name: 'MASALA DOSA', icons: '🫓 + 🍲' },
  { name: 'PANEER TIKKA', icons: '🧀 + 🫓' },
];
const state = {
  mode: 'home', // home | play | pause
  phase: 'pickup', food: FOODS[0], heat: 100, timer: 84,
  target: { z: 260, side: -1, type: 'pickup' },
  orderDist: 260, orderStartZ: 0,
  boost: 100, boosting: false, steer: 0, crashCd: 0, hornCd: 0, time: 0,
  deliveriesThisRun: 0,
};
let vehicles = [], cows = [], processions = [], peds = [], particles = [], popups = [];
let nextCowZ = 190, nextProcZ = 620, spawnZ = 60;

function maxSpeed() { return 23 + save.up.speed * 2.4; }
function boostCap() { return 100 + save.up.rocket * 45; }
function hornRadius() { return 52 + save.up.horn * 16; }

function newOrder(first) {
  state.food = FOODS[(Math.random() * FOODS.length) | 0];
  state.phase = 'pickup';
  state.heat = 100;
  const dist = first ? 240 : 380 + Math.random() * 260;
  state.target = { z: player.z + dist, side: Math.random() < 0.5 ? -1 : 1, type: 'pickup' };
  state.orderDist = dist; state.orderStartZ = player.z;
  state.timer = Math.round(dist / 15 + 26);
  updateOrderCard();
}
function toDelivery() {
  state.phase = 'deliver';
  const dist = 620 + Math.random() * 420;
  state.target = { z: player.z + dist, side: Math.random() < 0.5 ? -1 : 1, type: 'house' };
  state.orderDist = dist; state.orderStartZ = player.z;
  state.timer = Math.round(dist / 15 + 30);
  updateOrderCard();
}
function isTargetScenery(z, side) {
  return Math.abs(z - state.target.z) < 15 && side === state.target.side;
}

function spawnTraffic() {
  while (spawnZ < player.z + 330) {
    spawnZ += 26 + Math.random() * 30;
    const oncoming = Math.random() < 0.42;
    const kind = ['car', 'scooter', 'rickshaw2', 'scooter', 'car'][(Math.random() * 5) | 0];
    vehicles.push({
      kind, col: (Math.random() * 2) | 0,
      x: oncoming ? [1.3, 3.4][(Math.random() * 2) | 0] : [-3.4, -1.3][(Math.random() * 2) | 0],
      z: spawnZ, dir: oncoming ? -1 : 1,
      speed: oncoming ? -(11 + Math.random() * 6) : 8.5 + Math.random() * 6,
      wob: Math.random() * 9, swerve: 0, honked: 0,
    });
  }
  vehicles = vehicles.filter(v => v.z > player.z - 30 && v.z < player.z + 420);
  while (nextCowZ < player.z + 340) {
    cows.push({ x: [-3.2, -1.1, 0.4, 2.2][(Math.random() * 4) | 0], z: nextCowZ,
                shuffle: 0, dir: 1 });
    nextCowZ += 210 + Math.random() * 190;
  }
  cows = cows.filter(c => c.z > player.z - 30);
  while (nextProcZ < player.z + 380) {
    processions.push({ x: -2.1, z: nextProcZ, shuffle: 0 });
    nextProcZ += 560 + Math.random() * 320;
  }
  processions = processions.filter(p => p.z > player.z - 40);
  while (peds.length < 9) {
    const side = Math.random() < 0.5 ? -1 : 1;
    peds.push({ sheet: Math.random() < 0.5 ? 'man' : 'woman',
      x: side * (6.3 + Math.random() * 1.4), z: player.z + 60 + Math.random() * 280,
      dir: Math.random() < 0.5 ? 1 : -1, speed: 1.1 + Math.random() * 0.8,
      phase: Math.random(), scatter: 0, cross: Math.random() < 0.22 });
  }
  peds = peds.filter(p => p.z > player.z - 25 && p.z < player.z + 380);
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2100);
}
function popup(x, y, text, colour) {
  popups.push({ x, y, text, colour: colour || '#ffd94d', t: 0 });
}
function burst(x, z, n, colours, spd, up) {
  for (let i = 0; i < n; i++) particles.push({
    x, z, y: 1.2, vx: (Math.random() - 0.5) * spd, vz: (Math.random() - 0.5) * spd,
    vy: Math.random() * up + 1.5, t: 0, life: 0.7 + Math.random() * 0.6,
    col: colours[(Math.random() * colours.length) | 0], r: 0.09 + Math.random() * 0.1,
  });
}

function honk() {
  if (state.mode !== 'play' || state.hornCd > 0) return;
  state.hornCd = 0.35;
  sfx.horn();
  const R = hornRadius();
  for (const v of vehicles) {
    const dz = v.z - player.z;
    if (dz > -6 && dz < R) { v.swerve = (v.x >= player.x ? 1 : -1) * (1.6 + save.up.horn * 0.4); v.honked = 1; }
  }
  for (const c of cows) {
    const dz = c.z - player.z;
    if (dz > -4 && dz < R && !c.shuffle) { c.shuffle = 1; c.dir = c.x >= 0 ? 1 : -1; sfx.moo(); }
  }
  for (const p of processions) {
    const dz = p.z - player.z;
    if (dz > -4 && dz < R + 14 && !p.shuffle) p.shuffle = 1;
  }
  for (const p of peds) {
    const dz = p.z - player.z;
    if (dz > -4 && dz < R * 0.7) p.scatter = 1;
  }
  particles.push({ ring: true, x: player.x, z: player.z + 3, y: 1.6, t: 0, life: 0.55,
                   vx: 0, vz: 14, vy: 0, col: '#ffd94d', r: 0.4 });
}

function crash(obX, obZ, strength) {
  if (state.crashCd > 0) return;
  state.crashCd = 1.25;
  player.speed *= 0.32;
  shake = 15;
  player.x += (player.x >= obX ? 1 : -1) * 0.85;
  if (state.phase === 'deliver') state.heat = Math.max(0, state.heat - 9);
  sfx.crash();
  burst(player.x, player.z + 2.5, 16, ['#ffd23c', '#ff8c1a', '#fff6e8'], 4, 3.4);
  toast(['💥 Ouch! Curry spill!', '💥 BANG! Watch out!', '💥 Thud!'][((Math.random() * 3) | 0)]);
}

function completeTarget() {
  const t = state.target;
  if (t.type === 'pickup') {
    sfx.pickup();
    toast('🍛 Order picked up — GO GO GO!');
    burst(t.side * 7.4, t.z, 14, ['#ffd23c', '#ff8c1a', '#7ee83c'], 3, 3);
    toDelivery();
    return;
  }
  const base = 90 + state.orderDist * 0.085;
  const tip = Math.round(state.heat * 1.15 * (1 + save.up.box * 0.15));
  const timeBonus = Math.max(0, state.timer) * 2;
  const total = Math.round(base + tip + timeBonus);
  save.cash += total;
  save.deliveries++;
  state.deliveriesThisRun++;
  state.boost = Math.min(boostCap(), state.boost + 30);
  persist();
  sfx.cash(); sfx.jingle();
  toast(`✅ Delivered! +₹${total}${tip > 60 ? ' 🔥 hot tip!' : ''}`);
  burst(t.side * 6.4, t.z, 26, ['#ffd23c', '#ff5d8f', '#7ee83c', '#4da3ff'], 4.5, 4.5);
  popup(W / 2, H * 0.42, '+₹' + total, '#ffd94d');
  if (save.deliveries === 1) setTimeout(() => toast('⏸ Tap pause for upgrades!'), 2400);
  updateCash();
  newOrder(false);
}

function update(dt) {
  state.time += dt;
  state.hornCd = Math.max(0, state.hornCd - dt);
  state.crashCd = Math.max(0, state.crashCd - dt);
  shake = Math.max(0, shake - dt * 42);

  // speed
  const wantBoost = state.boosting && state.boost > 0;
  if (wantBoost) {
    state.boost = Math.max(0, state.boost - dt * (30 - save.up.rocket * 2.2));
    if (Math.random() < 0.85) particles.push({
      x: player.x + 0.55, z: player.z - 1.6, y: 1.5,
      vx: (Math.random() - 0.5) * 1.6, vz: -9 - Math.random() * 5,
      vy: 0.6 + Math.random(), t: 0, life: 0.5 + Math.random() * 0.4,
      col: ['#ff7a1a', '#ffd23c', '#fff6e8', '#ffb3a0'][(Math.random() * 4) | 0],
      r: 0.20 + Math.random() * 0.22 });
  } else {
    state.boost = Math.min(boostCap(), state.boost + dt * 6.5);
  }
  const targetSpeed = wantBoost ? maxSpeed() * 1.72 : maxSpeed();
  player.speed += (targetSpeed - player.speed) * Math.min(1, dt * (wantBoost ? 1.5 : 0.55));
  player.z += player.speed * dt;

  // steering
  const lat = state.steer * (4.6 + player.speed * 0.16);
  player.x += lat * dt;
  player.lean += ((state.steer * 0.9) - player.lean) * Math.min(1, dt * 7);
  if (Math.abs(player.x) > 4.55) { // sidewalk rumble
    player.x = Math.sign(player.x) * 4.55;
    player.speed *= (1 - dt * 0.55);
    if (player.speed > 8) shake = Math.max(shake, 3.5);
  }
  player.bounce += dt * (4 + player.speed * 0.55);

  // exhaust + steam
  if (Math.random() < 0.5) particles.push({
    x: player.x + 0.5, z: player.z - 1.8, y: 0.5,
    vx: (Math.random() - 0.5) * 0.8, vz: -3.5, vy: 1.1, t: 0,
    life: 0.8, col: 'rgba(255,246,232,0.85)', r: 0.13 + Math.random() * 0.1 });
  if (state.phase === 'deliver' && Math.random() < 0.35) particles.push({
    x: player.x - 0.4, z: player.z - 1.4, y: 2.3,
    vx: (Math.random() - 0.5) * 0.5, vz: -2.5, vy: 1.6, t: 0,
    life: 0.9, col: 'rgba(255,255,255,0.9)', r: 0.11 + Math.random() * 0.09 });

  // order / heat / timer
  state.timer -= dt;
  if (state.phase === 'deliver')
    state.heat = Math.max(0, state.heat - dt * 1.35 * Math.max(0.4, 1 - save.up.box * 0.15));
  const t = state.target, dzT = t.z - player.z;
  if (dzT < 9 && dzT > -14 && Math.sign(player.x || t.side) === t.side && Math.abs(player.x) > 1.7)
    completeTarget();
  else if (dzT < -30) {
    toast(t.type === 'pickup' ? '😅 You passed the stall! Next one ahead'
                              : '😅 You passed the house! Next drop ahead');
    state.target.z = player.z + 300;
    state.orderDist += 300;
    state.timer += 18;
  }

  spawnTraffic();
  // vehicles
  for (const v of vehicles) {
    v.z += v.speed * dt * (v.honked > 0 && v.dir > 0 ? 1.45 : 1);
    v.honked = Math.max(0, v.honked - dt);
    if (v.swerve) { v.x += v.swerve * dt * 2.2; v.swerve *= (1 - dt * 1.8); }
    v.x = Math.max(-4.3, Math.min(4.3, v.x));
    const dz = v.z - player.z;
    if (Math.abs(dz) < 3.6 && Math.abs(v.x - player.x) < (v.kind === 'car' ? 1.85 : 1.45))
      crash(v.x, v.z);
  }
  for (const c of cows) {
    if (c.shuffle && Math.abs(c.x) < 6.6) c.x += c.dir * dt * 1.7;
    const dz = c.z - player.z;
    if (Math.abs(dz) < 3.2 && Math.abs(c.x - player.x) < 1.75) crash(c.x, c.z);
  }
  for (const p of processions) {
    p.z += 3.6 * dt;
    if (p.shuffle && p.x > -5.9) p.x -= dt * 1.5;
    const dz = p.z - player.z;
    if (Math.abs(dz) < 4.2 && Math.abs(p.x - player.x) < 2.7) crash(p.x, p.z);
  }
  for (const p of peds) {
    p.phase += dt * 1.7;
    if (p.scatter > 0) { p.scatter -= dt; p.x += Math.sign(p.x) * dt * 3.2; }
    else if (p.cross) {
      p.x += (p.x > 0 ? -1 : 1) * dt * 1.5;
      if (Math.abs(p.x) > 7.6) p.cross = false;
    } else p.z += p.dir * p.speed * dt;
    const dz = p.z - player.z;
    if (Math.abs(dz) < 2.6 && Math.abs(p.x - player.x) < 1.15) {
      p.scatter = 1; crash(p.x, p.z);
    }
  }
  // particles + popups
  for (const p of particles) {
    p.t += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
    p.vy -= dt * 3.2;
  }
  particles = particles.filter(p => p.t < p.life);
  for (const p of popups) { p.t += dt; p.y -= dt * 52; }
  popups = popups.filter(p => p.t < 1.5);

  if (engineGain && !save.muted) {
    engineGain.gain.value = state.mode === 'play' ? 0.028 + player.speed * 0.0016 : 0;
    engineOsc.frequency.value = 52 + player.speed * 4.4 + (wantBoost ? 46 : 0);
  } else if (engineGain) engineGain.gain.value = 0;
  updateHUD();
}

// ---- Drawing entities ----
function drawTargetMarker() {
  const t = state.target;
  const x = t.side * 8.4;
  const p = project(x, t.z);
  if (p.dz < -16 || p.dz > 335) return;
  // glowing ring on ground
  ctx.save();
  ctx.strokeStyle = 'rgba(255,180,0,' + (0.65 + 0.35 * Math.sin(state.time * 6)) + ')';
  ctx.lineWidth = Math.max(2, p.s * 0.14);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.s * 2.5, p.s * 0.85, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (t.type === 'house')
    drawSpriteAt('building', 4, 0, t.side * 9.1, t.z, { mirror: t.side > 0, scale: 1.12 });
  else
    drawSpriteAt('restaurant', 0, 0, t.side * 8.2, t.z, { mirror: t.side > 0, scale: 1.06 });
  // customer waiting + jumping when close
  if (t.type === 'house') {
    const jump = p.dz < 60 ? Math.abs(Math.sin(state.time * 7)) * p.s * 0.55 : 0;
    drawSpriteAt('woman', ((state.time * 5) | 0) % 4, 1, t.side * 6.3, t.z,
                 { scale: 1.3, dy: -jump });
  }
  // floating pin
  const pinY = p.y - p.s * (t.type === 'house' ? 9.4 : 4.9) + Math.sin(state.time * 4) * 6;
  const pr = Math.max(11, Math.min(30, p.s * 1.05));
  ctx.save();
  ctx.translate(p.x, pinY);
  ctx.fillStyle = '#ffb400';
  ctx.strokeStyle = '#fff6e8'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, Math.PI * 2);
  ctx.moveTo(-pr * 0.55, pr * 0.75); ctx.lineTo(0, pr * 1.65); ctx.lineTo(pr * 0.55, pr * 0.75);
  ctx.fill(); ctx.stroke();
  ctx.font = (pr * 1.05) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t.type === 'house' ? '🏠' : '🍛', 0, 1);
  ctx.restore();
}

function drawWorld() {
  drawSky(state.time);
  drawRoad();
  drawQueue.length = 0;
  queueScenery();
  // archways already queued; entities:
  for (const v of vehicles) {
    const row = v.dir > 0 ? 0 : 1;
    const scale = v.kind === 'car' ? 1.5 : v.kind === 'scooter' ? 1.42 : 1.35;
    drawQueue.push({ z: v.z, fn: () => {
      const weave = v.kind === 'scooter' ? Math.sin(state.time * 2.2 + v.wob) * 0.22 : 0;
      drawSpriteAt(v.kind, v.kind === 'rickshaw2' ? 0 : v.col, row, v.x + weave, v.z,
                   { scale, dy: -Math.abs(Math.sin(state.time * 9 + v.wob)) * 2 });
    } });
  }
  for (const c of cows)
    drawQueue.push({ z: c.z, fn: () => drawSpriteAt('cow',
      [0, 1, 2, 1][(state.time * 1.6 | 0) % 4], 0, c.x, c.z, { scale: 1.42 }) });
  for (const p of processions)
    drawQueue.push({ z: p.z, fn: () => drawSpriteAt('procession',
      (state.time * 3.2 | 0) % 2, 0, p.x, p.z, { scale: 1.28 }) });
  for (const p of peds)
    drawQueue.push({ z: p.z, fn: () => drawSpriteAt(p.sheet,
      (p.phase * 4 | 0) % 4, p.dir > 0 && !p.cross ? 0 : 1, p.x, p.z, { scale: 1.32 }) });
  drawQueue.push({ z: state.target.z, fn: drawTargetMarker });
  drawQueue.sort((a, b) => b.z - a.z);
  for (const d of drawQueue) d.fn();

  // particles (world-space puffs + honk rings)
  for (const p of particles) {
    const pr = project(p.x, p.z);
    if (pr.dz < -12) continue;
    const y = pr.y - p.y * pr.s;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life) * 0.92;
    if (p.ring) {
      ctx.strokeStyle = p.col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(pr.x, y, pr.s * (0.6 + p.t * 5), pr.s * (0.3 + p.t * 2.4), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(pr.x, y, Math.max(1.5, p.r * pr.s * (1 + p.t * 1.6)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  drawPlayer();
  // speed lines when boosting
  if (state.boosting && state.boost > 0 && player.speed > 26) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = hash(i * 7 + (state.time * 14 | 0)) * Math.PI * 2;
      const r0 = 190 + hash(i + (state.time * 14 | 0)) * 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H * 0.52 + Math.sin(a) * r0 * 1.25);
      ctx.lineTo(W / 2 + Math.cos(a) * (r0 + 54), H * 0.52 + Math.sin(a) * (r0 + 54) * 1.25);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const p of popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.5);
    ctx.font = '900 34px "Baloo 2",system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(90,50,0,0.85)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.colour;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }
}

function drawPlayer() {
  const m = manifest.sheets.rickshaw;
  const bouncePx = Math.abs(Math.sin(player.bounce)) * (2 + player.speed * 0.16);
  const col = Math.abs(player.lean) > 0.34 ? (player.lean < 0 ? 2 : 3)
            : (Math.sin(player.bounce) > 0.25 ? 1 : 0);
  const dh = 302, dw = dh * m.cw / m.ch;
  const px = W / 2 + player.x * 20;
  const py = H - 92 - bouncePx;
  // shadow
  ctx.save();
  ctx.fillStyle = 'rgba(30,20,40,0.34)';
  ctx.beginPath();
  ctx.ellipse(px, H - 82, dw * 0.40, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // boost flame glow behind rocket
  if (state.boosting && state.boost > 0) {
    const fx = px + dw * 0.17, fy = py - dh * 0.30;
    const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, 95);
    fg.addColorStop(0, 'rgba(255,230,150,0.95)');
    fg.addColorStop(0.4, 'rgba(255,140,26,0.75)');
    fg.addColorStop(1, 'rgba(255,90,26,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 26, 46, 88 + Math.sin(state.time * 40) * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(player.lean * 0.085);
  const squash = 1 + Math.sin(player.bounce * 2) * 0.012 * Math.min(1, player.speed / 18);
  ctx.scale(2 - squash, squash);
  ctx.drawImage(sheets.rickshaw, col * m.cw, 0, m.cw, m.ch,
                -m.axF * dw, -m.ayF * dh, dw, dh);
  ctx.restore();
}

// ---- HUD ----
const $ = id => document.getElementById(id);
function updateCash() { $('cash-text').textContent = '₹' + save.cash; }
function updateOrderCard() {
  $('order-icons').textContent = state.food.icons;
  $('order-food').textContent = state.food.name;
}
function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return String((s / 60) | 0).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
let lastHud = '';
function updateHUD() {
  const key = [Math.ceil(state.timer), Math.round(state.heat / 20),
               Math.round(state.boost / boostCap() * 20)].join('|');
  if (key === lastHud) { drawMinimap(); return; }
  lastHud = key;
  $('timer-text').textContent = fmtTime(state.timer);
  $('timer-text').style.color = state.timer < 15 ? '#ff8a5d' : '#fff6e8';
  const segs = $('heatsegs').children;
  const on = Math.round(state.heat / 20);
  for (let i = 0; i < 5; i++)
    segs[i].className = i < on ? (state.heat > 55 ? 'on' : state.heat > 28 ? 'warm' : 'cold') : '';
  $('hot-label').textContent = state.phase === 'pickup' ? 'PICK UP!' :
    state.heat > 55 ? 'FOOD HOT' : state.heat > 28 ? 'GETTING WARM' : 'GOING COLD!';
  $('hot-label').style.color = state.heat > 55 ? '#159947' : state.heat > 28 ? '#e8890c' : '#e23b2e';
  $('boostfill').style.width = (state.boost / boostCap() * 100) + '%';
  drawMinimap();
}
function drawMinimap() {
  const c = $('minimap'), g = c.getContext('2d');
  const S = 208;
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#b8d99a'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#a4cc84';
  for (let i = 0; i < 14; i++)
    g.fillRect(hash(i * 3) * S, hash(i * 7) * S, 26, 20);
  // streets
  g.strokeStyle = '#8a8f9a'; g.lineCap = 'round';
  for (const x of [34, 104, 174]) {
    g.lineWidth = x === 104 ? 30 : 15;
    g.beginPath(); g.moveTo(x, -6); g.lineTo(x, S + 6); g.stroke();
  }
  for (const y of [44, 118, 186]) {
    g.lineWidth = 14;
    g.beginPath(); g.moveTo(-6, y); g.lineTo(S + 6, y); g.stroke();
  }
  // route
  const frac = Math.max(0, Math.min(1,
    (player.z - state.orderStartZ) / Math.max(1, state.orderDist)));
  const pinY = 30 + (1 - frac) * 0 + 26, pinX = 104 + state.target.side * 34;
  g.strokeStyle = '#19b8d8'; g.lineWidth = 8;
  g.beginPath();
  g.moveTo(104, 188);
  g.quadraticCurveTo(104 + Math.sin(state.time * 0 + frac * 5) * 12, 120, 104, 74);
  g.quadraticCurveTo(104, 48, pinX, pinY + 14);
  g.stroke();
  // destination pin
  g.fillStyle = '#ffb400'; g.strokeStyle = '#fff6e8'; g.lineWidth = 3;
  g.beginPath(); g.arc(pinX, pinY, 15, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(pinX - 8, pinY + 11); g.lineTo(pinX, pinY + 26); g.lineTo(pinX + 8, pinY + 11);
  g.fill();
  g.font = '16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(state.target.type === 'house' ? '🏠' : '🍛', pinX, pinY + 1);
  // player arrow
  g.save();
  g.translate(104 + player.x * 4, 188);
  g.rotate(state.steer * 0.5);
  g.fillStyle = '#e23b2e'; g.strokeStyle = '#fff6e8'; g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, -17); g.lineTo(12, 12); g.lineTo(0, 5); g.lineTo(-12, 12);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---- Shop / pause ----
const UPGRADES = [
  { id: 'speed', icon: '🏎️', name: 'Faster Engine', desc: 'Top speed up' },
  { id: 'box', icon: '🍱', name: 'Hot Box', desc: 'Food stays hot, bigger tips' },
  { id: 'horn', icon: '📣', name: 'Mega Horn', desc: 'Traffic & cows move sooner' },
  { id: 'rocket', icon: '🚀', name: 'Rocket Tank', desc: 'More boost fuel' },
];
const COSTS = [120, 260, 480, 800, 1250];
function renderShop() {
  $('pause-sub').textContent = '₹' + save.cash + ' · ' + save.deliveries + ' deliveries';
  $('shop-rows').innerHTML = UPGRADES.map(u => {
    const lvl = save.up[u.id], maxed = lvl >= 5;
    const cost = maxed ? null : COSTS[lvl];
    return `<div class="up-row"><div class="ic">${u.icon}</div>
      <div><div class="nm">${u.name}</div><div class="ds">${u.desc}</div>
      <div class="pips">${'●'.repeat(lvl)}${'○'.repeat(5 - lvl)}</div></div>
      <button class="buy" data-up="${u.id}" ${maxed || save.cash < cost ? 'disabled' : ''}>
      ${maxed ? 'MAX' : '₹' + cost}</button></div>`;
  }).join('');
  document.querySelectorAll('.buy').forEach(b =>
    b.addEventListener('click', () => buyUpgrade(b.dataset.up)));
  $('set-mute').textContent = save.muted ? 'Off' : 'On';
}
function buyUpgrade(id) {
  const lvl = save.up[id];
  if (lvl >= 5 || save.cash < COSTS[lvl]) return false;
  save.cash -= COSTS[lvl];
  save.up[id]++;
  persist(); updateCash(); renderShop(); sfx.cash();
  return true;
}

// ---- Input ----
let wheelDrag = null;
function bindInput() {
  const wheel = $('wheel'), inner = $('wheel-inner');
  const setSteerFromEvent = e => {
    const r = wheel.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    state.steer = Math.max(-1, Math.min(1, dx / (r.width * 0.42)));
    inner.style.transform = `rotate(${state.steer * 115}deg)`;
  };
  wheel.addEventListener('pointerdown', e => {
    wheelDrag = e.pointerId; wheel.setPointerCapture(e.pointerId);
    initAudio(); setSteerFromEvent(e);
  });
  wheel.addEventListener('pointermove', e => {
    if (wheelDrag === e.pointerId) setSteerFromEvent(e);
  });
  const endWheel = e => {
    if (wheelDrag === e.pointerId) {
      wheelDrag = null; state.steer = 0;
      inner.style.transform = 'rotate(0deg)';
    }
  };
  wheel.addEventListener('pointerup', endWheel);
  wheel.addEventListener('pointercancel', endWheel);
  // drag anywhere on road also steers
  let roadDrag = null;
  canvas.addEventListener('pointerdown', e => {
    initAudio();
    roadDrag = { id: e.pointerId, x: e.clientX };
  });
  canvas.addEventListener('pointermove', e => {
    if (roadDrag && roadDrag.id === e.pointerId) {
      state.steer = Math.max(-1, Math.min(1, (e.clientX - roadDrag.x) / 85));
      inner.style.transform = `rotate(${state.steer * 115}deg)`;
    }
  });
  const endRoad = e => {
    if (roadDrag && roadDrag.id === e.pointerId) {
      roadDrag = null; state.steer = 0;
      inner.style.transform = 'rotate(0deg)';
    }
  };
  canvas.addEventListener('pointerup', endRoad);
  canvas.addEventListener('pointercancel', endRoad);

  $('btn-horn').addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); honk(); });
  const boostBtn = $('btn-boost');
  boostBtn.addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio();
    if (!state.boosting && state.boost > 4) sfx.boost();
    state.boosting = true;
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev =>
    boostBtn.addEventListener(ev, () => state.boosting = false));

  $('btn-pause').addEventListener('click', () => {
    if (state.mode !== 'play') return;
    state.mode = 'pause'; renderShop();
    $('pause-panel').style.display = 'flex';
  });
  $('pause-close').addEventListener('click', () => {
    $('pause-panel').style.display = 'none';
    state.mode = 'play';
  });
  const toggleMute = () => {
    save.muted = !save.muted; persist();
    $('set-mute').textContent = save.muted ? 'Off' : 'On';
    $('set-mute2').textContent = save.muted ? 'Off' : 'On';
  };
  $('set-mute').addEventListener('click', toggleMute);
  $('set-mute2').addEventListener('click', toggleMute);
  $('set-reset').addEventListener('click', () => {
    save = { cash: 0, deliveries: 0, muted: save.muted,
             up: { speed: 0, horn: 0, box: 0, rocket: 0 } };
    persist(); updateCash(); renderShop();
  });
  $('settings-close').addEventListener('click', () =>
    $('settings-panel').style.display = 'none');

  const keys = new Set();
  const applyKeys = () => {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    if (left || right) {
      state.steer = (right ? 1 : 0) - (left ? 1 : 0);
      inner.style.transform = `rotate(${state.steer * 115}deg)`;
    } else if (!wheelDrag && !roadDrag) {
      state.steer = 0;
      inner.style.transform = 'rotate(0deg)';
    }
    state.boosting = keys.has('shift') || keys.has('w') || keys.has('arrowup');
  };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowleft','arrowright','arrowup',' '].includes(k)) e.preventDefault();
    if (k === ' ') { if (!e.repeat) { initAudio(); honk(); } return; }
    if ((k === 'shift' || k === 'w') && !state.boosting && state.boost > 4) sfx.boost();
    keys.add(k); applyKeys();
  });
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); applyKeys(); });
  addEventListener('blur', () => { keys.clear(); applyKeys(); });
}

// ---- Home screen (exact image, invisible buttons over drawn ones) ----
function layoutHomeButtons() {
  const img = $('home-img');
  if (!img) return;
  const iw = 851, ih = 1848;
  const scale = Math.min(innerWidth / iw, innerHeight / ih);
  const dw = iw * scale, dh = ih * scale;
  const ox = (innerWidth - dw) / 2, oy = (innerHeight - dh) / 2;
  const place = (id, x0, y0, x1, y1) => {
    const el = $(id);
    el.style.left = (ox + x0 * dw) + 'px';
    el.style.top = (oy + y0 * dh) + 'px';
    el.style.width = ((x1 - x0) * dw) + 'px';
    el.style.height = ((y1 - y0) * dh) + 'px';
  };
  place('home-play', 0.145, 0.725, 0.855, 0.792);
  place('home-google', 0.145, 0.798, 0.855, 0.852);
  place('home-guest', 0.28, 0.862, 0.72, 0.892);
  place('home-gear', 0.845, 0.008, 0.975, 0.070);
}
function startGame() {
  initAudio();
  $('home').style.display = 'none';
  $('hud').style.display = 'block';
  state.mode = 'play';
  player.x = -1.6; player.z = 0; player.speed = 0;
  vehicles = []; cows = []; processions = []; peds = []; particles = [];
  spawnZ = 90; nextCowZ = 210; nextProcZ = 640;
  state.boost = boostCap();
  newOrder(true);
  updateCash();
  toast('🍛 Pick up the order at the stall!');
  sfx.pop();
}

// ---- Main loop ----
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Intentional side fill: sky-to-street gradient aligned with the
  // play area horizon, so the vertical rectangle sits in a scene.
  const horizonPx = viewOY + (HORIZON + 26) * viewScale;
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const hf = Math.max(0.05, Math.min(0.95, horizonPx / canvas.height));
  bg.addColorStop(0, '#4aa8e8');
  bg.addColorStop(Math.max(0, hf - 0.16), '#a8dcf7');
  bg.addColorStop(hf, '#ffe3b3');
  bg.addColorStop(Math.min(1, hf + 0.02), '#eecfa4');
  bg.addColorStop(1, '#d9a860');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // soft shadow + warm border around the vertical play area
  ctx.save();
  ctx.shadowColor = 'rgba(70,35,0,0.45)';
  ctx.shadowBlur = 42;
  ctx.fillStyle = '#000';
  ctx.fillRect(viewOX, viewOY, W * viewScale, H * viewScale);
  ctx.restore();
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOX, viewOY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  if (state.mode === 'play') update(dt);
  else if (state.mode === 'pause') { /* frozen world behind panel */ }
  if (state.mode !== 'home') drawWorld();
  else { drawSky(now / 1000); drawRoad(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,246,232,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
}

(async function boot() {
  resize();
  bindInput();
  $('home-play').addEventListener('click', startGame);
  $('home-guest').addEventListener('click', startGame);
  $('home-google').addEventListener('click', startGame);
  $('home-gear').addEventListener('click', () => {
    $('set-deliveries').textContent = save.deliveries;
    $('set-mute2').textContent = save.muted ? 'Off' : 'On';
    $('settings-panel').style.display = 'flex';
  });
  try {
    await loadAssets((done, total) =>
      $('loadfill').style.width = (done / total * 100) + '%');
  } catch (e) {
    $('loading').firstElementChild.textContent = '😢 Failed to load — check connection';
    return;
  }
  $('loading').style.display = 'none';
  $('home').style.display = 'block';
  layoutHomeButtons();
  requestAnimationFrame(frame);
})();

window.__game = {
  state, player, save: () => save,
  start: startGame,
  setSteer: v => state.steer = v,
  horn: honk,
  boost: on => state.boosting = !!on,
  buy: buyUpgrade,
  giveCash: n => { save.cash += n; persist(); updateCash(); },
  warpToTarget: back => { player.z = state.target.z - (back || 60); spawnZ = player.z + 90; },
  snapshot: () => ({ mode: state.mode, phase: state.phase, cash: save.cash,
    deliveries: save.deliveries, heat: Math.round(state.heat),
    timer: Math.round(state.timer), speed: +player.speed.toFixed(1),
    x: +player.x.toFixed(2), z: Math.round(player.z),
    targetDz: Math.round(state.target.z - player.z),
    boost: Math.round(state.boost), up: { ...save.up } }),
};
