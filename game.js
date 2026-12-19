'use strict';
/* Rocket Rickshaw — Desi Delivery. Real-time 3D (Three.js, bundled),
   chunky Pixar/toy pastel street built entirely from geometry +
   procedural canvas textures. Home screen is Dawud's exact image.
   Vertical play area on every screen, centred, fits screen height. */

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
function hash(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

// ---------- Save ----------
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

// ---------- Audio (WebAudio synth only) ----------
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
  const n = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, n, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(AC.destination);
  src.start();
}
const sfx = {
  horn() { tone(392, 0.32, 'square', 0.09); tone(494, 0.32, 'square', 0.09); },
  cash() { [880, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.17, null, i * 0.07)); },
  pickup() { tone(523, 0.14, 'triangle', 0.17, 784); },
  crash() { noiseBurst(0.28, 0.45, 220); tone(90, 0.3, 'sine', 0.32, 45); },
  boost() { noiseBurst(0.7, 0.24, 1400); tone(220, 0.7, 'sawtooth', 0.05, 880); },
  moo() { tone(196, 0.55, 'sawtooth', 0.09, 147); tone(98, 0.55, 'triangle', 0.08, 73); },
  jingle() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.17, null, i * 0.1)); },
  pop() { tone(700, 0.08, 'sine', 0.13, 1100); },
  bell() { tone(1568, 0.35, 'sine', 0.10); tone(2093, 0.3, 'sine', 0.06, null, 0.03); },
};

// ---------- Procedural canvas textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function speckle(g, w, h, n, cols, rMax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = pick(cols);
    g.globalAlpha = rand(0.05, 0.22);
    const r = rand(0.6, rMax || 2.2);
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
const roadTex = canvasTex(512, 1024, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#55525b'); grad.addColorStop(0.5, '#66626c');
  grad.addColorStop(1, '#55525b');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 2600, ['#3c3a42', '#6e6a75', '#7d7868', '#2f2d35'], 2.4);
  g.fillStyle = 'rgba(30,28,34,0.18)';
  [0.20, 0.36, 0.64, 0.80].forEach(f => g.fillRect(w * f - 16, 0, 32, h));
  g.fillStyle = '#f5eeda';
  g.fillRect(14, 0, 7, h); g.fillRect(w - 21, 0, 7, h);
  g.fillStyle = '#fdf6e3';
  for (let y = 24; y < h; y += 128) {
    g.beginPath(); g.roundRect(w / 2 - 5, y, 10, 58, 5); g.fill();
  }
}, true);
const sidewalkTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#e8c9a0'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 900, ['#d9b483', '#f4dcba', '#c9a06e'], 2);
  g.strokeStyle = 'rgba(150,105,60,0.45)'; g.lineWidth = 3;
  for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  for (let y = 0, i = 0; y < h; y += 42, i++) {
    g.fillStyle = i % 2 ? '#2b2b30' : '#ffc21a';
    g.fillRect(0, y, 26, 42);
  }
}, true);
function stripesTex(c1, c2) {
  return canvasTex(256, 128, (g, w, h) => {
    for (let x = 0, i = 0; x < w; x += 32, i++) {
      g.fillStyle = i % 2 ? c2 : c1; g.fillRect(x, 0, 32, h);
    }
    const sh = g.createLinearGradient(0, 0, 0, h);
    sh.addColorStop(0, 'rgba(255,255,255,0.16)');
    sh.addColorStop(1, 'rgba(90,40,0,0.20)');
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
  }, true);
}
const AWNING_TEX = [
  stripesTex('#e23b2e', '#fff3e0'), stripesTex('#ff9a1a', '#fff3e0'),
  stripesTex('#159947', '#fff3e0'), stripesTex('#2e6be6', '#fff3e0'),
  stripesTex('#ff5d8f', '#fff3e0'),
];
const FACADE_BASES = ['#f7a8b8', '#f9c784', '#fde8c9', '#e8b4d8', '#f6b17a',
                      '#f4d35e', '#ee964b', '#f2b8c6', '#ffd6a5', '#caffbf'];
const TRIM_COLS = ['#fff6e8', '#e23b2e', '#159947', '#2e6be6', '#ff7a1a'];
function facadeTex(base, trim, seed) {
  return canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 700, ['#ffffff', '#8a5a30'], 2);
    const floors = 3, cols = 3;
    const fh = (h - 170) / floors;
    for (let f = 0; f < floors; f++) {
      const y0 = 26 + f * fh;
      g.fillStyle = 'rgba(255,246,232,0.55)'; g.fillRect(0, y0 + fh - 8, w, 6);
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * w / cols, ww = 74, wh = fh * 0.62;
        const x = cx - ww / 2, y = y0 + fh * 0.14;
        g.fillStyle = trim;
        g.fillRect(x - 24, y + 6, 20, wh - 4); g.fillRect(x + ww + 4, y + 6, 20, wh - 4);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        for (let s = 0; s < 5; s++) {
          g.fillRect(x - 24, y + 12 + s * wh / 5, 20, 3);
          g.fillRect(x + ww + 4, y + 12 + s * wh / 5, 20, 3);
        }
        g.fillStyle = '#fff6e8';
        g.beginPath();
        g.moveTo(x - 5, y + wh); g.lineTo(x - 5, y + 26);
        g.arc(cx, y + 26, ww / 2 + 5, Math.PI, 0);
        g.lineTo(x + ww + 5, y + wh); g.closePath(); g.fill();
        const wg = g.createLinearGradient(x, y, x + ww, y + wh);
        wg.addColorStop(0, '#3d5a73'); wg.addColorStop(0.45, '#7fb2cc');
        wg.addColorStop(0.55, '#a8d4e8'); wg.addColorStop(1, '#33506a');
        g.fillStyle = wg;
        g.beginPath();
        g.moveTo(x, y + wh); g.lineTo(x, y + 26);
        g.arc(cx, y + 26, ww / 2, Math.PI, 0);
        g.lineTo(x + ww, y + wh); g.closePath(); g.fill();
        g.strokeStyle = '#fff6e8'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(cx, y - 8); g.lineTo(cx, y + wh); g.stroke();
        g.beginPath(); g.moveTo(x, y + wh * 0.55); g.lineTo(x + ww, y + wh * 0.55); g.stroke();
        if (hash(seed * 31 + f * 7 + c * 13) > 0.45) {
          g.fillStyle = '#8a4b26'; g.fillRect(x - 4, y + wh + 2, ww + 8, 15);
          for (let i = 0; i < 9; i++) {
            g.fillStyle = pick(['#ff5d8f', '#e23b2e', '#ffb400', '#3fae4a']);
            g.beginPath();
            g.arc(x + 6 + i * ww / 8, y + wh + rand(-2, 5), rand(5, 8), 0, 7); g.fill();
          }
        }
        if (f === 1) {
          g.strokeStyle = 'rgba(90,50,30,0.85)'; g.lineWidth = 4;
          const by = y + wh + 22;
          g.beginPath(); g.moveTo(x - 34, by); g.lineTo(x + ww + 34, by); g.stroke();
          g.lineWidth = 3;
          for (let i = 0; i <= 8; i++) {
            const bx = x - 34 + i * (ww + 68) / 8;
            g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by + 26); g.stroke();
          }
        }
      }
    }
    const gy = h - 150;
    g.fillStyle = trim; g.fillRect(0, gy - 16, w, 16);
    g.fillStyle = '#4a3423'; g.fillRect(26, gy, w - 52, 150);
    const sg = g.createLinearGradient(0, gy, 0, h);
    sg.addColorStop(0, 'rgba(255,190,90,0.55)'); sg.addColorStop(1, 'rgba(60,30,10,0.25)');
    g.fillStyle = sg; g.fillRect(26, gy, w - 52, 150);
    g.fillStyle = base;
    [0, w / 3 - 14, 2 * w / 3 - 14, w - 28].forEach(x => g.fillRect(x, gy, 28, 150));
    for (let i = 0; i < 14; i++) {
      g.fillStyle = pick(['#ff8c1a', '#e23b2e', '#ffb400', '#3fae4a', '#ff5d8f']);
      g.globalAlpha = 0.9;
      g.beginPath(); g.arc(rand(50, w - 50), gy + rand(28, 66), rand(9, 15), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  });
}
const FACADE_TEX = FACADE_BASES.map((b, i) =>
  facadeTex(b, TRIM_COLS[i % TRIM_COLS.length], i + 1));
function signTex(text, bg, fg, icon) {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.strokeStyle = fg; g.lineWidth = 7;
    g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 20); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 60px "Baloo 2", system-ui, sans-serif';
    g.fillText((icon ? icon + ' ' : '') + text, w / 2, h / 2 + 3);
  });
}
const SIGN_TEX = [
  signTex('CHAI', '#b3372a', '#fff3e0', '☕'), signTex('SWEETS', '#7a2e6e', '#ffe9f5', '🍬'),
  signTex('HOTEL', '#14532d', '#eaffea'), signTex('BIRYANI', '#8a3b12', '#fff3e0', '🍛'),
  signTex('PAAN', '#14532d', '#eaffea', '🌿'), signTex('SILKS', '#93336b', '#ffe9f5'),
  signTex('DHABA', '#a3541e', '#fff3e0', '🫓'), signTex('JUICE', '#b3540e', '#fff3e0', '🥭'),
];
const softDotTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const skylineTex = canvasTex(2048, 384, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const cols = ['#f2b8c6', '#f7cfa0', '#e8b4d8', '#f9dcb8', '#eaa6a6', '#f4d35e'];
  let x = -20, i = 0;
  while (x < w + 40) {
    const bw = rand(70, 150), bh = rand(90, 250);
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.92;
    g.fillRect(x, h - bh, bw, bh);
    if (hash(i * 7) > 0.4) {
      g.beginPath(); g.arc(x + bw / 2, h - bh, bw * 0.34, Math.PI, 0); g.fill();
      g.fillRect(x + bw / 2 - 3, h - bh - bw * 0.34 - 22, 6, 24);
      g.beginPath(); g.arc(x + bw / 2, h - bh - bw * 0.34 - 26, 7, 0, 7); g.fill();
    }
    if (hash(i * 13) > 0.62) {
      g.fillRect(x + bw - 16, h - bh - 90, 18, 90);
      g.beginPath(); g.arc(x + bw - 7, h - bh - 90, 14, Math.PI, 0); g.fill();
    }
    g.fillStyle = 'rgba(255,246,232,0.75)';
    for (let wy = h - bh + 26; wy < h - 30; wy += 42)
      for (let wx = x + 14; wx < x + bw - 18; wx += 34)
        if (hash(wx * 3 + wy) > 0.35) g.fillRect(wx, wy, 15, 22);
    x += bw + rand(2, 18); i++;
  }
  g.globalAlpha = 1;
});
const pinTex = canvasTex(192, 240, (g, w, h) => {
  g.fillStyle = '#ffb400'; g.strokeStyle = '#fff6e8'; g.lineWidth = 10;
  g.beginPath();
  g.arc(96, 88, 72, Math.PI * 0.85, Math.PI * 2.15);
  g.lineTo(96, 228); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#7a2e0e'; g.font = '900 74px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('⌂', 96, 92);
});
const samosaTex = canvasTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#fff3e0';
  g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
  g.strokeStyle = '#e8a33d'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#e8a33d';
  g.beginPath();
  g.moveTo(128, 52); g.quadraticCurveTo(196, 150, 198, 196);
  g.quadraticCurveTo(128, 222, 58, 196);
  g.quadraticCurveTo(60, 150, 128, 52); g.fill();
  g.fillStyle = '#c47b24';
  [[108, 140], [146, 128], [128, 172], [96, 178], [160, 172]].forEach(p => {
    g.beginPath(); g.arc(p[0], p[1], 8, 0, 7); g.fill();
  });
});
const rrBadgeTex = canvasTex(192, 192, (g) => {
  g.fillStyle = '#14532d'; g.beginPath(); g.arc(96, 96, 90, 0, 7); g.fill();
  g.strokeStyle = '#ffb400'; g.lineWidth = 9; g.stroke();
  g.fillStyle = '#ffb400'; g.font = '900 78px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RR', 96, 100);
});
const boltTex = canvasTex(192, 192, (g) => {
  g.fillStyle = '#26303a'; g.beginPath(); g.arc(96, 96, 90, 0, 7); g.fill();
  g.fillStyle = '#ffd23c';
  g.beginPath();
  g.moveTo(108, 22); g.lineTo(52, 108); g.lineTo(88, 108);
  g.lineTo(76, 170); g.lineTo(142, 78); g.lineTo(102, 78);
  g.closePath(); g.fill();
});

// ---------- Renderer / scene ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfe8f7, 62, 205);
const camera = new THREE.PerspectiveCamera(58, 390 / 844, 0.1, 600);

const hemi = new THREE.HemisphereLight(0xbfe3ff, 0xffd9a8, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.95);
sun.position.set(-26, 42, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -34; sun.shadow.camera.right = 34;
sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -30;
sun.shadow.camera.near = 5; sun.shadow.camera.far = 130;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
sun.target.position.set(0, 0, -24);
const fill = new THREE.DirectionalLight(0xffe0b8, 0.5);
fill.position.set(24, 18, 30);
scene.add(fill);

// Sky dome gradient + sun glow
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 24, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 top = vec3(0.16,0.55,0.95);
        vec3 mid = vec3(0.55,0.82,0.99);
        vec3 hor = vec3(1.0,0.90,0.72);
        vec3 c = h > 0.22 ? mix(mid, top, smoothstep(0.22,0.75,h))
                          : mix(hor, mid, smoothstep(-0.04,0.22,h));
        vec3 sd = normalize(vec3(-0.45,0.62,0.35));
        float s = max(dot(normalize(vP), sd), 0.0);
        c += vec3(1.0,0.85,0.55) * (pow(s, 220.0)*0.9 + pow(s, 8.0)*0.22);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
scene.add(sky);
// distant skyline backdrop (follows player, pastel domes/minarets)
const skyline = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 64),
  new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, fog: false, depthWrite: false }));
skylineTex.wrapS = THREE.RepeatWrapping; skylineTex.repeat.x = 2.2;
skyline.position.set(0, 17, -275);
scene.add(skyline);
// clouds: soft sprite puffs
const clouds = [];
for (let i = 0; i < 10; i++) {
  const m = new THREE.SpriteMaterial({ map: softDotTex, color: 0xffffff,
    transparent: true, opacity: rand(0.5, 0.9), fog: false, depthWrite: false });
  const s = new THREE.Sprite(m);
  const sc = rand(26, 64);
  s.scale.set(sc, sc * 0.36, 1);
  s.position.set(rand(-190, 190), rand(46, 105), rand(-300, -150));
  scene.add(s); clouds.push(s);
}
// birds: tiny dark chevrons
const birds = [];
const birdMat = new THREE.MeshBasicMaterial({ color: 0x33404d, fog: false });
for (let i = 0; i < 7; i++) {
  const b = new THREE.Group();
  [-1, 1].forEach(s => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.34), birdMat);
    w.position.x = s * 0.72; w.rotation.z = s * 0.5;
    b.add(w);
  });
  b.position.set(rand(-70, 70), rand(30, 52), rand(-190, -70));
  b.userData = { sp: rand(2.5, 5), ph: rand(0, 9) };
  scene.add(b); birds.push(b);
}

// ---------- Materials / geometry helpers ----------
const MATS = {};
function mat(col, rough, extra) {
  const key = col + '|' + (rough || 0.85) + '|' + (extra ? 'x' : '');
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial(
    Object.assign({ color: col, roughness: rough || 0.85, metalness: 0.02 }, extra || {}));
  return MATS[key];
}
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(0.5, 13, 10),
  sphLow: new THREE.SphereGeometry(0.5, 12, 9),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 11),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 9),
  cone: new THREE.ConeGeometry(0.5, 1, 11),
  torus: new THREE.TorusGeometry(0.5, 0.09, 7, 16),
};
function mesh(geo, material, x, y, z, sx, sy, sz, parent, shadow) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x || 0, y || 0, z || 0);
  m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
  if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  if (parent) parent.add(m);
  return m;
}
const box = (m, x, y, z, sx, sy, sz, p, sh) => mesh(GEO.box, m, x, y, z, sx, sy, sz, p, sh);
const sph = (m, x, y, z, sx, sy, sz, p, sh) => mesh(GEO.sph, m, x, y, z, sx, sy, sz, p, sh);
const cyl = (m, x, y, z, sx, sy, sz, p, sh) => mesh(GEO.cyl, m, x, y, z, sx, sy, sz, p, sh);
const cone = (m, x, y, z, sx, sy, sz, p, sh) => mesh(GEO.cone, m, x, y, z, sx, sy, sz, p, sh);
function roundedBoxMat(col) { return mat(col, 0.55); }
const SKIN = [0x8d5524, 0xa0662c, 0x7a4a21, 0xb07a45];
const CLOTH = [0xe23b2e, 0xffb400, 0x159947, 0x2e6be6, 0xff5d8f, 0xff7a1a,
               0x7a2e6e, 0x0e9594, 0xf4d35e, 0xffffff];
const LEAF = [0x3fae4a, 0x2e8b3a, 0x57c84e, 0x7ac74f];


// Merge static meshes by material (huge draw-call saving). Subtrees
// marked userData.keep (animated parts) are left alone.
const VC_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });
function mergeStatic(root) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), remove = [];
  const hasKeep = o => {
    let p = o.parent;
    while (p && p !== root) { if (p.userData.keep) return true; p = p.parent; }
    return false;
  };
  const isPlain = m => m.isMeshStandardMaterial && !m.map && !m.transparent &&
    !(m.emissive && m.emissive.getHex() !== 0) && !(m.metalness > 0.2);
  root.traverse(o => {
    if (!o.isMesh || o.userData.keep || hasKeep(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = (Array.isArray(o.material) && o.geometry.groups.length)
      ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    const world = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (const grp of groups) {
      const m = mats[grp.materialIndex || 0];
      if (!m) continue;
      const plain = isPlain(m);
      const key = plain ? 'VC' : m;
      if (!buckets.has(key)) buckets.set(key, { geos: [], cols: [], cast: false, recv: false });
      const b = buckets.get(key);
      let geo = o.geometry.clone();
      // slice to this material group (indexed or not)
      const total = geo.index ? geo.index.count : geo.attributes.position.count;
      const startI = grp.start || 0;
      const countI = Math.min(grp.count === Infinity ? total - startI : grp.count, total - startI);
      if (startI > 0 || countI < total) {
        const srcIdx = geo.index ? geo.index.array
          : Array.from({ length: total }, (_, k) => k);
        geo.setIndex(Array.from(srcIdx.slice(startI, startI + countI)));
      } else if (!geo.index) {
        geo.setIndex(Array.from({ length: total }, (_, k) => k));
      }
      geo.applyMatrix4(world);
      b.geos.push(geo);
      b.cols.push(plain ? m : null);
      b.cast = b.cast || o.castShadow;
      b.recv = b.recv || o.receiveShadow;
    }
    remove.push(o);
  });
  remove.forEach(o => o.parent.remove(o));
  for (const [key, b] of buckets) {
    let vCount = 0, iCount = 0;
    b.geos.forEach(g => { vCount += g.attributes.position.count; iCount += g.index.count; });
    const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3),
          uv = new Float32Array(vCount * 2), col = new Float32Array(vCount * 3),
          idx = new Uint32Array(iCount);
    let vo = 0, io = 0;
    b.geos.forEach((g, gi) => {
      pos.set(g.attributes.position.array, vo * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, vo * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
      const m = b.cols[gi];
      if (m) {
        const c = m.color, vc = (m.vertexColors && g.attributes.color)
          ? g.attributes.color.array : null;
        for (let i = 0; i < g.attributes.position.count; i++) {
          const k = vc ? (g.attributes.color.itemSize === 4 ? i * 4 : i * 3) : 0;
          col[(vo + i) * 3]     = c.r * (vc ? vc[k] : 1);
          col[(vo + i) * 3 + 1] = c.g * (vc ? vc[k + 1] : 1);
          col[(vo + i) * 3 + 2] = c.b * (vc ? vc[k + 2] : 1);
        }
      }
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i++) idx[io + i] = idxArr[i] + vo;
      vo += g.attributes.position.count; io += idxArr.length;
      g.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, key === 'VC' ? VC_MAT : key);
    m.castShadow = b.cast; m.receiveShadow = b.recv;
    root.add(m);
  }
  return root;
}

// Person: chunky toy figure, pivot arms/legs for animation.
// opts: shirt, pants, skin, turban(col)|bun|cap|helmet, sari, scale
function makePerson(o) {
  o = o || {};
  const g = new THREE.Group();
  const skin = mat(o.skin || pick(SKIN), 0.65);
  const shirt = mat(o.shirt != null ? o.shirt : pick(CLOTH), 0.8);
  const pants = mat(o.pants != null ? o.pants : pick(CLOTH), 0.85);
  const hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);
  if (o.sari) {
    cone(shirt, 0, -0.42, 0, 0.78, 0.95, 0.78, hips);            // skirt
    const sash = box(mat(0xffb400, 0.7), 0.05, 0.34, 0.17, 0.34, 0.62, 0.06, hips);
    sash.rotation.z = 0.6;
  } else {
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-0.13, 0, 0); legR.position.set(0.13, 0, 0);
    cyl(pants, 0, -0.42, 0, 0.21, 0.84, 0.21, legL);
    cyl(pants, 0, -0.42, 0, 0.21, 0.84, 0.21, legR);
    box(mat(0x4a3423, 0.9), 0, -0.87, 0.07, 0.2, 0.1, 0.34, legL);
    box(mat(0x4a3423, 0.9), 0, -0.87, 0.07, 0.2, 0.1, 0.34, legR);
    hips.add(legL, legR);
    g.userData.legL = legL; g.userData.legR = legR;
  }
  // torso: slightly tapered capsule feel
  const torso = cyl(shirt, 0, 0.34, 0, 0.56, 0.72, 0.42, hips);
  torso.geometry = GEO.cyl;
  sph(shirt, 0, 0.68, 0, 0.58, 0.34, 0.44, hips);
  // arms
  const mkArm = side => {
    const a = new THREE.Group();
    a.position.set(side * 0.33, 0.62, 0);
    cyl(shirt, 0, -0.2, 0, 0.17, 0.42, 0.17, a);
    cyl(skin, 0, -0.52, 0, 0.14, 0.3, 0.14, a);
    sph(skin, 0, -0.7, 0, 0.16, 0.16, 0.16, a);
    a.rotation.z = side * 0.14;
    hips.add(a);
    return a;
  };
  g.userData.armL = mkArm(-1); g.userData.armR = mkArm(1);
  // head
  const head = new THREE.Group(); head.position.y = 1.02; hips.add(head);
  sph(skin, 0, 0.14, 0, 0.46, 0.5, 0.46, head);
  sph(skin, 0, 0.1, 0.22, 0.13, 0.16, 0.13, head);               // nose
  if (o.moustache) {
    const mo = box(mat(0x2b2118, 0.95), 0, 0.015, 0.215, 0.3, 0.07, 0.07, head);
    mo.rotation.x = 0.25;
  }
  if (o.turban != null) {
    const tm = mat(o.turban, 0.8);
    sph(tm, 0, 0.34, -0.02, 0.56, 0.4, 0.56, head);
    const wrap = mesh(GEO.torus, tm, 0, 0.27, 0, 0.92, 0.92, 0.92, head);
    wrap.rotation.x = Math.PI / 2 - 0.25;
    sph(tm, 0, 0.52, 0.08, 0.22, 0.2, 0.22, head);
  } else if (o.bun) {
    sph(mat(0x241a12, 0.95), 0, 0.3, -0.06, 0.5, 0.42, 0.5, head);
    sph(mat(0x241a12, 0.95), 0, 0.46, -0.2, 0.26, 0.26, 0.26, head);
    sph(skin, 0, 0.12, 0.1, 0.42, 0.46, 0.4, head);
  } else if (o.helmet != null) {
    const hm = mat(o.helmet, 0.35);
    const dome = sph(hm, 0, 0.24, -0.02, 0.56, 0.5, 0.58, head);
    dome.scale.y = 0.5;
    box(hm, 0, 0.2, 0.26, 0.44, 0.05, 0.24, head);
  } else if (o.bandana) {
    const bm = mat(0xe23b2e, 0.8);
    sph(mat(0x241a12, 0.95), 0, 0.3, -0.04, 0.48, 0.4, 0.48, head);
    sph(bm, 0, 0.36, 0.02, 0.52, 0.34, 0.52, head);
    box(bm, 0, 0.3, 0.2, 0.46, 0.13, 0.1, head);
    const knot = sph(bm, 0.24, 0.3, -0.14, 0.2, 0.2, 0.2, head);
    g.userData.bandanaKnot = knot;
    const tail1 = box(bm, 0.34, 0.08, -0.24, 0.16, 0.42, 0.05, head);
    const tail2 = box(bm, 0.2, 0.02, -0.3, 0.14, 0.36, 0.05, head);
    tail1.geometry.translate(0, 0, 0);
    g.userData.bandanaTails = [tail1, tail2];
  } else {
    sph(mat(0x241a12, 0.95), 0, 0.3, -0.05, 0.5, 0.42, 0.5, head);
    sph(skin, 0, 0.12, 0.09, 0.42, 0.46, 0.4, head);
  }
  g.userData.head = head; g.userData.hips = hips;
  [g.userData.armL, g.userData.armR, g.userData.legL, g.userData.legR, head]
    .forEach(n => { if (n) { n.userData.keep = true; mergeStatic(n); } });
  hips.userData.keep = true;
  mergeStatic(hips);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  mergeStatic(g);
  if (o.scale) g.scale.setScalar(o.scale);
  return g;
}
function animatePerson(p, t, speed, phase) {
  const u = p.userData, s = Math.sin(t * speed + (phase || 0));
  if (u.legL) { u.legL.rotation.x = s * 0.75; u.legR.rotation.x = -s * 0.75; }
  if (u.armL && !u.armLock) { u.armL.rotation.x = -s * 0.65; u.armR.rotation.x = s * 0.65; }
  if (u.hips) u.hips.position.y = 0.92 + Math.abs(Math.cos(t * speed + (phase || 0))) * 0.055;
}

// ---------- Hero rickshaw ----------
function makeRickshaw(o) {
  o = o || {};
  const body = o.body != null ? o.body : 0x159947;
  const trim = o.trim != null ? o.trim : 0xffc21a;
  const g = new THREE.Group();
  const bodyM = mat(body, 0.38), trimM = mat(trim, 0.42);
  const blackM = mat(0x22242a, 0.6), darkM = mat(0x33363e, 0.7);
  // lower body tub (rounded feel: main box + spheres corners)
  box(bodyM, 0, 0.62, 0.1, 1.5, 0.72, 2.3, g);
  sph(bodyM, -0.72, 0.62, 1.18, 0.34, 0.7, 0.34, g);
  sph(bodyM, 0.72, 0.62, 1.18, 0.34, 0.7, 0.34, g);
  box(trimM, 0, 0.99, 0.1, 1.54, 0.1, 2.34, g);                  // yellow waist band
  box(bodyM, 0, 0.34, 0.1, 1.44, 0.3, 2.2, g);
  // front cowl (driver leg shield) — nose at -z (forward)
  const cowl = sph(bodyM, 0, 0.78, -1.28, 1.06, 1.25, 0.85, g);
  box(trimM, 0, 1.28, -1.34, 1.0, 0.34, 0.5, g);
  const shield = box(new THREE.MeshStandardMaterial({
    color: 0xbfe3f2, roughness: 0.12, metalness: 0.1,
    transparent: true, opacity: 0.5 }), 0, 1.72, -1.28, 1.06, 0.78, 0.06, g, false);
  shield.rotation.x = -0.16;
  // headlamps
  [-0.42, 0.42].forEach(x => {
    const lamp = cyl(blackM, x, 0.92, -1.62, 0.34, 0.22, 0.34, g);
    lamp.rotation.x = Math.PI / 2;
    const bulb = sph(new THREE.MeshStandardMaterial({
      color: 0xfff2b8, emissive: 0xffdf80, emissiveIntensity: 1.6, roughness: 0.3 }),
      x, 0.92, -1.74, 0.27, 0.27, 0.18, g, false);
  });
  // canopy: black soft top with yellow front valance
  const canopy = new THREE.Group(); canopy.position.set(0, 1.06, 0.42); g.add(canopy);
  sph(blackM, 0, 0.74, 0, 1.66, 0.74, 1.9, canopy);               // domed soft top
  box(blackM, 0, 0.42, 0.86, 1.5, 0.95, 0.1, canopy);             // back panel
  box(mat(0x5d7d94, 0.25), 0, 0.58, 0.92, 0.78, 0.46, 0.05, canopy, false); // rear window
  box(trimM, 0, 0.92, 0.92, 1.52, 0.09, 0.05, canopy, false);
  box(trimM, 0, 1.02, -0.92, 1.58, 0.24, 0.14, canopy);           // yellow valance
  [-0.72, 0.72].forEach(x => {
    cyl(darkM, x, 0.45, -0.86, 0.07, 1.05, 0.07, canopy);
    cyl(darkM, x, 0.45, 0.82, 0.07, 1.05, 0.07, canopy);
  });
  // bench seat + driver seat
  box(mat(0x6e3b1e, 0.8), 0, 0.98, 0.78, 1.3, 0.16, 0.62, g);
  box(mat(0x6e3b1e, 0.8), 0, 1.28, 1.05, 1.3, 0.55, 0.14, g);
  box(darkM, 0, 0.98, -0.42, 0.72, 0.16, 0.55, g);
  // handlebar + mirrors
  const bar = cyl(darkM, 0, 1.42, -0.92, 0.07, 0.95, 0.07, g);
  bar.rotation.z = Math.PI / 2;
  cyl(darkM, 0, 1.18, -0.92, 0.09, 0.55, 0.09, g);
  [-0.55, 0.55].forEach(x => {
    const stalk = cyl(darkM, x, 1.66, -0.92, 0.045, 0.42, 0.045, g);
    stalk.rotation.z = x > 0 ? -0.5 : 0.5;
    sph(blackM, x * 1.28, 1.84, -0.92, 0.24, 0.3, 0.08, g);
  });
  // wheels
  const wheelM = mat(0x1c1d21, 0.9), hubM = mat(0xd8d2c2, 0.4);
  const mkWheel = (x, z, r) => {
    const w = new THREE.Group(); w.position.set(x, r, z); g.add(w);
    const tyre = cyl(wheelM, 0, 0, 0, r * 2, 0.2, r * 2, w);
    tyre.rotation.z = Math.PI / 2;
    const hub = cyl(hubM, 0, 0, 0, r * 0.95, 0.23, r * 0.95, w);
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const spoke = box(hubM, 0, 0, 0, 0.24, r * 1.7, 0.07, w);
      spoke.rotation.x = i * Math.PI / 3;
    }
    return w;
  };
  const wheels = [mkWheel(0, -1.42, 0.34), mkWheel(-0.78, 0.92, 0.38), mkWheel(0.78, 0.92, 0.38)];
  // mudguards
  [-0.78, 0.78].forEach(x => {
    const mg = sph(bodyM, x, 0.52, 0.92, 0.34, 0.5, 1.0, g);
  });
  const fmg = sph(bodyM, 0, 0.5, -1.42, 0.42, 0.42, 0.9, g);
  // tail lights + RR badge
  [-0.55, 0.55].forEach(x => {
    sph(new THREE.MeshStandardMaterial({ color: 0xe23b2e, emissive: 0xc22018,
      emissiveIntensity: 1.1, roughness: 0.35 }), x, 0.72, 1.28, 0.22, 0.22, 0.14, g, false);
  });
  if (o.hero) {
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24),
      new THREE.MeshBasicMaterial({ map: rrBadgeTex, transparent: true }));
    badge.position.set(0, 0.66, 1.27); g.add(badge);
    // marigold garland across the back
    for (let i = 0; i < 11; i++) {
      const f = i / 10, x = -0.68 + f * 1.36;
      const y = 1.02 - Math.sin(f * Math.PI) * 0.22;
      sph(mat(i % 2 ? 0xff8c1a : 0xffc21a, 0.8), x, y, 1.3, 0.13, 0.13, 0.13, g, false);
    }
    // orange food box (left rear) with samosa badge
    const foodBox = new THREE.Group(); foodBox.position.set(-0.58, 1.36, 1.1); foodBox.scale.setScalar(1.14); g.add(foodBox);
    box(mat(0xf26419, 0.55), 0, 0, 0, 0.66, 0.72, 0.5, foodBox);
    box(mat(0xd94f10, 0.55), 0, 0.4, 0, 0.72, 0.12, 0.56, foodBox);
    box(blackM, 0, 0.05, 0, 0.7, 0.09, 0.54, foodBox);
    const sb = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24),
      new THREE.MeshBasicMaterial({ map: samosaTex, transparent: true }));
    sb.position.set(0, -0.08, 0.26); foodBox.add(sb);
    g.userData.foodBox = foodBox;
    // rocket (right rear)
    const rocket = new THREE.Group(); rocket.position.set(0.56, 1.34, 1.14); rocket.scale.setScalar(1.16); g.add(rocket);
    const silver = new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.28, metalness: 0.65 });
    cyl(silver, 0, 0.18, 0, 0.46, 1.05, 0.46, rocket);
    cone(mat(0xe23b2e, 0.4), 0, 0.95, 0, 0.48, 0.55, 0.48, rocket);
    cyl(mat(0xe23b2e, 0.4), 0, -0.38, 0, 0.4, 0.16, 0.4, rocket);
    [-1, 1].forEach(s => {
      const fin = box(mat(0xe23b2e, 0.45), s * 0.3, -0.34, 0, 0.08, 0.52, 0.4, rocket);
      fin.rotation.z = s * -0.35;
    });
    const bolt = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24),
      new THREE.MeshBasicMaterial({ map: boltTex, transparent: true }));
    bolt.position.set(0, 0.22, 0.24); rocket.add(bolt);
    const flame = cone(new THREE.MeshBasicMaterial({ color: 0xff6a00,
      transparent: true, opacity: 0.92 }), 0, -0.85, 0, 0.44, 0.95, 0.44, rocket, false);
    flame.rotation.x = Math.PI;
    const flameCore = cone(new THREE.MeshBasicMaterial({ color: 0xffe27a,
      transparent: true, opacity: 0.95 }), 0, -0.72, 0, 0.26, 0.65, 0.26, rocket, false);
    flameCore.rotation.x = Math.PI;
    flame.visible = flameCore.visible = false;
    g.userData.rocket = rocket; g.userData.flame = flame; g.userData.flameCore = flameCore;
    // driver
    const driver = makePerson({ shirt: 0xffd23c, pants: 0x2e4a7a, bandana: true,
                                moustache: true, skin: 0xa0662c });
    driver.position.set(0, 0.52, -0.34);
    driver.scale.setScalar(0.94);
    driver.userData.legL.rotation.x = -1.25; driver.userData.legR.rotation.x = -1.25;
    driver.userData.armL.rotation.x = -0.95; driver.userData.armR.rotation.x = -0.95;
    driver.userData.armL.rotation.z = 0.5; driver.userData.armR.rotation.z = -0.5;
    driver.userData.armLock = true;
    g.add(driver);
    g.userData.driver = driver;
    // --- hero detail pass: chrome, trim, plate, scalloped valance ---
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecf2,
      roughness: 0.18, metalness: 0.85 });
    const bumper = cyl(chrome, 0, 0.42, 1.38, 0.13, 1.5, 0.13, g);
    bumper.rotation.z = Math.PI / 2;
    const bumperF = cyl(chrome, 0, 0.42, -1.78, 0.13, 1.1, 0.13, g);
    bumperF.rotation.z = Math.PI / 2;
    box(mat(0xfff6e8, 0.6), 0, 0.42, 1.42, 0.62, 0.2, 0.04, g, false); // plate
    [-0.77, 0.77].forEach(x => {
      box(chrome, x, 0.82, 0.1, 0.05, 0.09, 2.1, g, false);          // side trim
      box(mat(0x22242a, 0.85), x, 0.22, 1.32, 0.3, 0.42, 0.06, g);   // mudflaps
      box(chrome, x * 1.02, 0.3, -0.35, 0.16, 0.07, 0.8, g);         // side step
    });
    for (let i = 0; i < 9; i++) {                                      // scalloped canopy edge
      const x = -0.72 + i * 0.18;
      sph(trimM, x, 1.94, -0.5, 0.17, 0.17, 0.1, g, false);
      sph(trimM, x, 1.94, 1.36, 0.17, 0.17, 0.1, g, false);
    }
    const exhaust = cyl(chrome, 0.62, 0.3, 1.42, 0.11, 0.5, 0.11, g);
    exhaust.rotation.x = Math.PI / 2 - 0.25;
    // white-wall rings on rear wheels
    [-0.78, 0.78].forEach(x => {
      const ring = mesh(new THREE.TorusGeometry(0.27, 0.045, 8, 24),
        mat(0xf7f0e2, 0.7), x + (x > 0 ? 0.11 : -0.11), 0.38, 0.92, 1, 1, 1, g, false);
      ring.rotation.y = Math.PI / 2;
    });
  }
  g.userData.wheels = wheels;
  g.userData.canopy = canopy;
  wheels.forEach(w => { w.userData.keep = true; mergeStatic(w); });
  if (g.userData.driver) g.userData.driver.userData.keep = true;
  if (g.userData.flame) { g.userData.flame.userData.keep = true; g.userData.flameCore.userData.keep = true; }
  mergeStatic(g);
  return g;
}

// ---------- Traffic models ----------
function makeCar(col) {
  const g = new THREE.Group();
  const paint = mat(col, 0.32);
  box(paint, 0, 0.55, 0, 1.72, 0.62, 3.5, g);
  sph(paint, 0, 0.55, -1.72, 1.66, 0.6, 0.5, g);
  sph(paint, 0, 0.55, 1.72, 1.66, 0.6, 0.5, g);
  const cabin = box(new THREE.MeshStandardMaterial({ color: 0x2c4256,
    roughness: 0.15, metalness: 0.25 }), 0, 1.12, 0.08, 1.5, 0.62, 1.9, g);
  box(paint, 0, 1.47, 0.08, 1.56, 0.12, 2.0, g);
  box(mat(0xfff6e8, 0.6), 0, 0.42, -1.98, 0.72, 0.2, 0.05, g, false);
  [-0.58, 0.58].forEach(x => {
    sph(new THREE.MeshStandardMaterial({ color: 0xfff2b8, emissive: 0xffdf80,
      emissiveIntensity: 1.2 }), x, 0.66, -1.92, 0.3, 0.24, 0.16, g, false);
    sph(new THREE.MeshStandardMaterial({ color: 0xe23b2e, emissive: 0xc22018,
      emissiveIntensity: 0.9 }), x, 0.68, 1.94, 0.3, 0.2, 0.14, g, false);
  });
  const wheels = [];
  [[-0.82, -1.15], [0.82, -1.15], [-0.82, 1.15], [0.82, 1.15]].forEach(p => {
    const w = new THREE.Group(); w.position.set(p[0], 0.36, p[1]); g.add(w);
    const t = cyl(mat(0x1c1d21, 0.9), 0, 0, 0, 0.72, 0.26, 0.72, w);
    t.rotation.z = Math.PI / 2;
    const hub = cyl(mat(0xd8d2c2, 0.4), 0, 0, 0, 0.38, 0.29, 0.38, w);
    hub.rotation.z = Math.PI / 2;
    wheels.push(w);
  });
  g.userData.wheels = wheels;
  wheels.forEach(w => { w.userData.keep = true; mergeStatic(w); });
  mergeStatic(g);
  return g;
}
function makeScooter(col, riderCol, helmetCol, scarf) {
  const g = new THREE.Group();
  const paint = mat(col, 0.35);
  sph(paint, 0, 0.55, 0.42, 0.52, 0.62, 1.0, g);                 // rear body
  box(paint, 0, 0.34, -0.12, 0.44, 0.14, 0.85, g);               // floorboard
  const shield = sph(paint, 0, 0.82, -0.62, 0.56, 0.95, 0.4, g); // leg shield
  box(mat(0x33363e, 0.8), 0, 0.92, 0.34, 0.5, 0.16, 0.95, g);    // seat
  const bar = cyl(mat(0x33363e, 0.6), 0, 1.32, -0.58, 0.06, 0.72, 0.06, g);
  bar.rotation.z = Math.PI / 2;
  sph(new THREE.MeshStandardMaterial({ color: 0xfff2b8, emissive: 0xffdf80,
    emissiveIntensity: 1.3 }), 0, 1.06, -0.86, 0.24, 0.24, 0.16, g, false);
  const wheels = [];
  [[0, -0.78, 0.27], [0, 0.72, 0.29]].forEach(p => {
    const w = new THREE.Group(); w.position.set(p[0], p[2], p[1]); g.add(w);
    const t = cyl(mat(0x1c1d21, 0.9), 0, 0, 0, p[2] * 2, 0.15, p[2] * 2, w);
    t.rotation.z = Math.PI / 2;
    const hub = cyl(mat(0xd8d2c2, 0.4), 0, 0, 0, p[2], 0.18, p[2], w);
    hub.rotation.z = Math.PI / 2;
    wheels.push(w);
  });
  const rider = new THREE.Group(); // no rider yet (people round later)
  if (scarf) {
    const sc = box(mat(0xff5d8f, 0.85), 0.14, 1.78, 0.62, 0.2, 0.07, 0.85, g);
    sc.rotation.x = 0.35;
    g.userData.scarf = sc;
  }
  g.userData.wheels = wheels; g.userData.rider = rider;
  wheels.forEach(w => { w.userData.keep = true; mergeStatic(w); });
  if (g.userData.scarf) g.userData.scarf.userData.keep = true;
  mergeStatic(g);
  return g;
}
function makeCow() {
  const g = new THREE.Group();
  const hide = mat(0xf7f0e2, 0.85), patch = mat(0xa0662c, 0.85);
  const body = sph(hide, 0, 0.78, 0, 1.35, 1.15, 2.15, g);
  sph(patch, 0.42, 0.98, -0.3, 0.85, 0.7, 1.0, g);
  sph(patch, -0.5, 0.72, 0.55, 0.7, 0.6, 0.8, g);
  sph(hide, 0, 1.28, -0.72, 0.72, 0.62, 0.8, g);                  // hump/shoulders
  // folded legs
  [[-0.55, -0.72], [0.55, -0.72], [-0.6, 0.78], [0.6, 0.78]].forEach(p => {
    const leg = cyl(hide, p[0], 0.24, p[1], 0.34, 0.95, 0.34, g);
    leg.rotation.x = Math.PI / 2;
    box(mat(0x5a4632, 0.9), p[0], 0.16, p[1] - 0.5, 0.3, 0.22, 0.3, g);
  });
  // head
  const head = new THREE.Group(); head.position.set(0, 1.22, -1.28); g.add(head);
  sph(hide, 0, 0, 0, 0.72, 0.78, 0.85, head);
  sph(mat(0xf2c4ce, 0.8), 0, -0.18, -0.42, 0.58, 0.46, 0.42, head); // muzzle
  [-0.13, 0.13].forEach(x =>
    sph(mat(0x8a4b5e, 0.8), x, -0.2, -0.62, 0.13, 0.1, 0.08, head, false));
  // happy closed eyes (arcs)
  [-0.24, 0.24].forEach(x => {
    const eye = mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI),
      mat(0x2b2118, 0.9), x, 0.14, -0.4, 1, 1, 1, head, false);
    eye.rotation.z = Math.PI;
  });
  // horns + ears
  [-1, 1].forEach(s => {
    const horn = cone(mat(0xe8dcc8, 0.7), s * 0.34, 0.42, 0.05, 0.16, 0.55, 0.16, head);
    horn.rotation.z = s * -0.55;
    const ear = sph(hide, s * 0.48, 0.08, 0.02, 0.42, 0.16, 0.26, head);
    ear.rotation.z = s * -0.4;
    if (s < 0) g.userData.earL = ear; else g.userData.earR = ear;
  });
  sph(patch, 0.16, 0.3, -0.28, 0.34, 0.3, 0.3, head);
  // marigold garland + bell
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI * 2;
    sph(mat(i % 2 ? 0xff8c1a : 0xffc21a, 0.8),
      Math.sin(a) * 0.52, 0.95 + Math.cos(a) * 0.52, -0.98 + Math.abs(Math.sin(a)) * 0.06,
      0.15, 0.15, 0.15, g, false);
  }
  sph(new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.3, metalness: 0.6 }),
    0, 0.38, -1.05, 0.2, 0.24, 0.2, g, false);
  // tail
  const tail = new THREE.Group(); tail.position.set(0.3, 1.05, 1.08); g.add(tail);
  const t1 = cyl(hide, 0.1, -0.42, 0.08, 0.11, 0.9, 0.11, tail);
  t1.rotation.z = 0.22;
  cone(mat(0x5a4632, 0.95), 0.22, -0.95, 0.12, 0.24, 0.42, 0.24, tail);
  g.userData.tail = tail; g.userData.head = head;
  tail.userData.keep = true; head.userData.keep = true;
  if (g.userData.earL) g.userData.earL.userData.keep = true;
  if (g.userData.earR) g.userData.earR.userData.keep = true;
  mergeStatic(head); mergeStatic(g);
  return g;
}
function makeMonkey() {
  const g = new THREE.Group();
  const fur = mat(0x8a5a33, 0.9), tan = mat(0xe8c39a, 0.85);
  sph(fur, 0, 0.34, 0, 0.55, 0.66, 0.5, g);
  sph(tan, 0, 0.3, 0.2, 0.42, 0.5, 0.3, g);
  const head = new THREE.Group(); head.position.y = 0.82; g.add(head);
  sph(fur, 0, 0, 0, 0.52, 0.52, 0.5, head);
  sph(tan, 0, -0.06, 0.18, 0.42, 0.4, 0.34, head);
  [-0.3, 0.3].forEach(x => {
    sph(fur, x, 0.08, 0, 0.24, 0.24, 0.14, head);
    sph(tan, x, 0.08, 0.06, 0.15, 0.15, 0.08, head);
  });
  [-0.11, 0.11].forEach(x =>
    sph(mat(0x241a12, 0.6), x, 0.06, 0.3, 0.09, 0.11, 0.06, head, false));
  sph(tan, 0, -0.16, 0.32, 0.24, 0.16, 0.14, head);
  const mkArm = side => {
    const a = new THREE.Group(); a.position.set(side * 0.3, 0.55, 0.05); g.add(a);
    cyl(fur, 0, -0.24, 0, 0.15, 0.5, 0.15, a);
    sph(tan, 0, -0.52, 0, 0.16, 0.16, 0.16, a);
    return a;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  armR.rotation.z = -2.4; armR.rotation.x = -0.4;               // holding samosa up
  cone(mat(0xe8a33d, 0.8), 0.52, 1.06, 0.16, 0.3, 0.36, 0.3, g);
  armL.rotation.z = 0.7;
  [[-0.2, 0.18], [0.2, 0.18]].forEach(p => {
    const leg = cyl(fur, p[0], 0.1, p[1], 0.17, 0.5, 0.17, g);
    leg.rotation.x = Math.PI / 2.4;
  });
  // curly tail
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.26); g.add(tail);
  for (let i = 0; i < 5; i++) {
    const a = i / 4 * Math.PI * 1.2;
    sph(fur, Math.sin(a) * 0.3, i * 0.13, -0.12 - Math.cos(a) * 0.18,
      0.11, 0.11, 0.11, tail, false);
  }
  g.userData = { armL, armR, head, tail };
  [armL, armR, head, tail].forEach(n => { n.userData.keep = true; mergeStatic(n); });
  mergeStatic(g);
  return g;
}
function makeHorse() {
  const g = new THREE.Group();
  const hide = mat(0xf3ead8, 0.8), mane = mat(0x8a4b26, 0.9);
  sph(hide, 0, 1.45, 0, 0.95, 1.05, 2.1, g);
  const neck = cyl(hide, 0, 1.95, -1.05, 0.52, 1.15, 0.52, g);
  neck.rotation.x = 0.7;
  const head = new THREE.Group(); head.position.set(0, 2.42, -1.5); g.add(head);
  sph(hide, 0, 0, 0, 0.5, 0.58, 0.95, head);
  sph(mat(0xe8c39a, 0.85), 0, -0.14, -0.48, 0.4, 0.4, 0.42, head);
  [-0.16, 0.16].forEach(x => {
    cone(hide, x, 0.36, 0.22, 0.15, 0.34, 0.15, head);
    sph(mat(0x241a12, 0.6), x * 1.5, 0.08, -0.3, 0.09, 0.11, 0.06, head, false);
  });
  box(mane, 0, 0.32, 0.32, 0.16, 0.5, 0.5, head);
  const legs = [];
  [[-0.34, -0.78], [0.34, -0.78], [-0.34, 0.82], [0.34, 0.82]].forEach(p => {
    const leg = new THREE.Group(); leg.position.set(p[0], 1.15, p[1]); g.add(leg);
    cyl(hide, 0, -0.52, 0, 0.24, 1.05, 0.24, leg);
    box(mat(0x5a4632, 0.9), 0, -1.08, -0.04, 0.26, 0.14, 0.34, leg);
    legs.push(leg);
  });
  const tail = cyl(mane, 0, 1.5, 1.12, 0.2, 1.0, 0.2, g);
  tail.rotation.x = -0.35;
  // decorated saddle blanket + garland
  box(mat(0xe23b2e, 0.8), 0, 1.86, 0.05, 1.06, 0.34, 1.15, g);
  box(mat(0xffb400, 0.8), 0, 1.72, 0.05, 1.1, 0.1, 1.2, g);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 2;
    sph(mat(i % 2 ? 0xff8c1a : 0xffc21a, 0.8),
      Math.sin(a) * 0.42, 1.95 + Math.cos(a) * 0.42, -0.95, 0.13, 0.13, 0.13, g, false);
  }
  g.userData = { legs, head };
  legs.forEach(l => { l.userData.keep = true; mergeStatic(l); });
  head.userData.keep = true; mergeStatic(head);
  mergeStatic(g);
  return g;
}

// ---------- Street building blocks ----------
const worldGroup = new THREE.Group();
scene.add(worldGroup);
const SEG_LEN = 20, SEG_COUNT = 10;
const animProps = [];   // {obj, kind, phase} monkeys/bunting/steam anchors

function makeTree(palm) {
  const g = new THREE.Group();
  if (palm) {
    let x = 0, y = 0;
    for (let i = 0; i < 5; i++) {
      const seg = cyl(mat(0x9a6b42, 0.95), x, y + 0.55, 0, 0.34 - i * 0.03, 1.15, 0.34 - i * 0.03, g);
      seg.rotation.z = -0.09;
      x += 0.1; y += 1.05;
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const frond = cone(mat(pick(LEAF), 0.9), x + Math.cos(a) * 1.05, y + 0.55, Math.sin(a) * 1.05,
        0.55, 2.6, 0.16, g);
      frond.rotation.z = Math.cos(a) * 1.15;
      frond.rotation.x = -Math.sin(a) * 1.15;
    }
    sph(mat(0x8a5a33, 0.9), x - 0.25, y - 0.1, 0.15, 0.3, 0.3, 0.3, g);
    sph(mat(0x8a5a33, 0.9), x + 0.28, y - 0.16, -0.1, 0.26, 0.26, 0.26, g);
  } else {
    cyl(mat(0x7a4a26, 0.95), 0, 1.15, 0, 0.42, 2.3, 0.5, g);
    sph(mat(pick(LEAF), 0.92), 0, 3.3, 0, 2.7, 2.5, 2.7, g);
    sph(mat(pick(LEAF), 0.92), -0.95, 2.75, 0.4, 1.7, 1.6, 1.7, g);
    sph(mat(pick(LEAF), 0.92), 0.95, 2.85, -0.35, 1.8, 1.7, 1.8, g);
    sph(mat(pick(LEAF), 0.92), 0.25, 4.15, 0.2, 1.7, 1.5, 1.7, g);
    sph(mat(pick(LEAF), 0.92), -0.55, 3.85, -0.6, 1.35, 1.25, 1.35, g);
    for (let i = 0; i < 7; i++)   // marigold dots in foliage
      sph(mat(0xffb400, 0.85), rand(-1.2, 1.2), rand(2.5, 4.1), rand(-1.2, 1.2),
        0.17, 0.17, 0.17, g, false);
  }
  return g;
}

function makeAssetTree(seed) {
  if (!assetsReady || hash(seed * 31.3) < 0.35) return null;
  const name = hash(seed * 37.7) < 0.5 ? 'buriti' : 'ipe_amarelo';
  const model = assetClone(name, seed);
  if (!model) return null;
  const g = new THREE.Group();
  model.scale.setScalar(name === 'buriti' ? 3.4 : 3.1);
  const bb = new THREE.Box3().setFromObject(model);
  model.position.y = -bb.min.y;
  g.add(model);
  return g;
}

function makeLamp() {
  const g = new THREE.Group();
  const iron = mat(0x2e3a42, 0.55);
  cyl(iron, 0, 2.3, 0, 0.13, 4.6, 0.17, g);
  cyl(iron, 0, 0.25, 0, 0.42, 0.5, 0.42, g);
  const arm = cyl(iron, 0.55, 4.62, 0, 0.09, 1.25, 0.09, g);
  arm.rotation.z = Math.PI / 2 - 0.18;
  cone(iron, 1.12, 4.78, 0, 0.55, 0.4, 0.55, g);
  sph(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc95e,
    emissiveIntensity: 2.0, roughness: 0.4 }), 1.12, 4.52, 0, 0.34, 0.4, 0.34, g, false);
  return g;
}
function makeStall(withMonkey) {
  const g = new THREE.Group();
  const wood = mat(0x9a5a2e, 0.88), woodD = mat(0x74421f, 0.9);
  box(wood, 0, 0.62, 0, 3.4, 1.15, 1.5, g);
  box(woodD, 0, 1.24, 0, 3.55, 0.12, 1.65, g);
  box(mat(0xe23b2e, 0.8), 0, 0.32, 0.78, 3.3, 0.5, 0.06, g, false);
  [[-1.6, -0.65], [1.6, -0.65], [-1.6, 0.65], [1.6, 0.65]].forEach(p =>
    cyl(woodD, p[0], 1.85, p[1], 0.1, 2.5, 0.1, g));
  const canopyM = new THREE.MeshStandardMaterial({
    map: pick(AWNING_TEX), roughness: 0.85, side: THREE.DoubleSide });
  const canopy = box(canopyM, 0, 3.12, 0.05, 3.9, 0.1, 2.15, g);
  canopy.rotation.x = 0.14;
  const valance = box(canopyM, 0, 2.82, 1.06, 3.9, 0.42, 0.06, g);
  // steaming pots + food mounds + samosa tray
  const potM = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.32, metalness: 0.7 });
  [[-1.05, 0xf2a007], [0.05, 0xe2641e]].forEach(p => {
    cyl(potM, p[0], 1.52, 0.28, 0.85, 0.5, 0.85, g);
    sph(mat(p[1], 0.75), p[0], 1.78, 0.28, 0.78, 0.3, 0.78, g);
    for (let i = 0; i < 5; i++)
      sph(mat(0x3fae4a, 0.8), p[0] + rand(-0.26, 0.26), 1.9, 0.28 + rand(-0.26, 0.26),
        0.11, 0.08, 0.11, g, false);
    animProps.push({ kind: 'steam', obj: g, x: p[0], y: 2.05, z: 0.28, phase: rand(0, 9) });
  });
  // glass samosa case
  box(new THREE.MeshStandardMaterial({ color: 0xcfeaf5, transparent: true,
    opacity: 0.32, roughness: 0.12 }), 1.15, 1.62, 0.3, 0.95, 0.62, 0.8, g, false);
  for (let i = 0; i < 6; i++)
    cone(mat(0xe8a33d, 0.8), 0.88 + (i % 3) * 0.28, 1.48 + ((i / 3) | 0) * 0.24,
      0.3, 0.24, 0.3, 0.24, g, false);
  // naan stack
  for (let i = 0; i < 4; i++)
    cyl(mat(0xf2d8a7, 0.85), -1.45, 1.36 + i * 0.07, -0.35, 0.62, 0.06, 0.62, g, false);
  // (no vendor — people assets come in a later round, per Dawud)
  // crates + clay pots beside
  box(wood, -2.05, 0.32, 0.55, 0.65, 0.65, 0.65, g);
  box(woodD, -2.0, 0.95, 0.5, 0.55, 0.55, 0.55, g);
  [[2.0, 0.6], [2.35, 0.15]].forEach(p => {
    sph(mat(0xc96f3b, 0.9), p[0], 0.34, p[1], 0.52, 0.66, 0.52, g);
    cyl(mat(0xa8542a, 0.9), p[0], 0.72, p[1], 0.3, 0.18, 0.3, g);
  });
  if (withMonkey) {
    const monkey = makeMonkey();
    monkey.userData.keep = true;
    monkey.position.set(1.35, 3.22, 0.35);
    monkey.rotation.y = -0.5;
    g.add(monkey);
    animProps.push({ kind: 'monkey', obj: monkey, phase: rand(0, 9) });
  }
  return g;
}

// ---------- Downloaded asset packs (free licences, see README credits) ----------
// B2 Retro Town Buildings + B3 Low Poly City Kit, both CC0 by Kayque Rotondo.
// (B1/B4 itch.io and B5 lowpoly.download could not be fetched without a
// browser download flow; Sketchfab rickshaws R1/R5 need a login — pending.)
const ASSETS = {};
let assetsReady = false;
const ASSET_FILES = ['street_shop_1','street_shop_2','street_shop_3','street_shop_4',
  'low_rise_building','low_rise_building_with_awning','downtown_office_building',
  'seafront_apartment_building','parked_car_light','street_light',
  'loja_esquina','predio_misto','galeria_salas','hotel','predio_apartamentos',
  'predio_economico','carro','taxi','buriti','ipe_amarelo','quiosque'];
const PASTELS = [0xf7a8b8, 0xf9c784, 0xfde8c9, 0xe8b4d8, 0xf6b17a, 0xa8d8b9,
                 0xf4d35e, 0xffb59e, 0xcdb4f0, 0x9fd4e8];
const PASTEL_TRIM = [0xe23b2e, 0x159947, 0x2e6be6, 0xff7a1a, 0xff5d8f, 0x7a4a9e];
function loadAssets() {
  if (!THREE.GLTFLoader) return Promise.resolve(false);
  const loader = new THREE.GLTFLoader();
  const jobs = ASSET_FILES.map(name => new Promise(res => {
    loader.load('assets/' + name + '.glb',
      gltf => { ASSETS[name] = gltf.scene; res(true); },
      undefined, () => res(false));
  }));
  const timeout = new Promise(res => setTimeout(() => res(false), 6000));
  return Promise.race([Promise.all(jobs).then(() => true), timeout])
    .then(ok => { assetsReady = ok && Object.keys(ASSETS).length > 8; return assetsReady; });
}
// Clone an asset, recolouring wall/plot materials into the pastel palette so
// packs from different sources read as one Indian street.
function assetClone(name, seed) {
  const src = ASSETS[name];
  if (!src) return null;
  const pastel = new THREE.Color(PASTELS[(hash(seed * 3.7) * PASTELS.length) | 0]);
  const trim = new THREE.Color(PASTEL_TRIM[(hash(seed * 9.1) * PASTEL_TRIM.length) | 0]);
  const obj = src.clone(true);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = mats.map(m => {
      const c = m.clone();
      const n = (c.name || '').toLowerCase();
      if (/parede|creme|concreto$|tinta|salmao/.test(n)) c.color.copy(pastel);
      else if (/grama|piso/.test(n)) c.color.set(0xe8d9bd);       // plot -> pavement
      else if (/telhado/.test(n)) c.color.copy(trim);
      else if (n === 'liso') c.color.copy(pastel).multiplyScalar(1.35);
      c.roughness = Math.max(c.roughness != null ? c.roughness : 0.9, 0.8);
      c.metalness = 0;
      return c;
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  return obj;
}
// Asset building with Indian-street dressing (sign, awning, bougainvillea).
// Returns null if assets not loaded (caller falls back to coded building).
const B2_BUILDINGS = [ // [name, scale, frontageWidthAlongZ after rotation]
  ['street_shop_1', 1.3], ['street_shop_2', 1.3], ['street_shop_3', 1.3],
  ['street_shop_4', 1.3], ['low_rise_building', 0.95],
  ['low_rise_building_with_awning', 1.0], ['downtown_office_building', 0.9],
  ['seafront_apartment_building', 0.62]];
const B3_BUILDINGS = [ // 1.9-unit plots, scaled up
  ['loja_esquina', 7.6], ['predio_misto', 7.2], ['galeria_salas', 7.6],
  ['hotel', 6.4], ['predio_apartamentos', 7.0], ['predio_economico', 7.6]];
function makeAssetBuilding(side, seed) {
  if (!assetsReady) return null;
  const useB3 = hash(seed * 13.7) < 0.45;
  const list = useB3 ? B3_BUILDINGS : B2_BUILDINGS;
  const [name, scale] = list[(hash(seed * 7.7) * list.length) | 0];
  const model = assetClone(name, seed);
  if (!model) return null;
  const g = new THREE.Group();
  model.scale.setScalar(scale);
  // B2 front faces +z with width on x; B3 front faces +z on a square plot.
  // Rotate so the front faces the road and width runs along the street.
  model.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  const bb = new THREE.Box3().setFromObject(model);
  const depth = bb.max.x - bb.min.x;
  model.position.x = side * (8.55 + depth / 2) - (bb.min.x + bb.max.x) / 2 + (side > 0 ? 0 : 0);
  model.position.y = -bb.min.y - 0.05;
  model.position.z = -(bb.min.z + bb.max.z) / 2;
  g.add(model);
  const fx = side * 8.5;
  // sign board + striped awning at street level
  const signM = new THREE.MeshStandardMaterial({ map: pick(SIGN_TEX), roughness: 0.7 });
  const sign = new THREE.Mesh(GEO.box, [signM, signM, mat(0x5a4632, 0.8),
    mat(0x5a4632, 0.8), mat(0x5a4632, 0.8), mat(0x5a4632, 0.8)]);
  sign.scale.set(0.16, 1.05, 3.8);
  sign.position.set(fx - side * 0.35, 4.6, rand(-3.5, 3.5));
  sign.castShadow = false;
  g.add(sign);
  const awnM = new THREE.MeshStandardMaterial({ map: pick(AWNING_TEX),
    roughness: 0.85, side: THREE.DoubleSide });
  const awn = box(awnM, fx - side * 1.0, 3.45, sign.position.z, 2.2, 0.09, 6.2, g);
  awn.rotation.z = side * 0.32;
  if (hash(seed * 17.9) > 0.4) {
    const bz = rand(-6, 6);
    for (let i = 0; i < 10; i++)
      sph(mat(pick([0xff5d8f, 0xe23b6e, 0xff8fab, 0x3fae4a]), 0.9),
        fx - side * rand(0.05, 0.45), rand(5.6, 8.6), bz + rand(-1.2, 1.2),
        rand(0.26, 0.48), rand(0.26, 0.48), rand(0.26, 0.48), g, false);
  }
  // rooftop water tank silhouette on some
  if (hash(seed * 23.7) > 0.55)
    cyl(mat(0x2b2b30, 0.8), side * rand(11, 13), rand(10.5, 13), rand(-5, 5),
      1.5, 1.5, 1.5, g);
  return g;
}

function makeBuildingCoded(side, seed) {
  const g = new THREE.Group();
  const hgt = 10.5 + hash(seed * 3.1) * 6.5;
  const wid = SEG_LEN - 1.2, dep = 7;
  const tex = FACADE_TEX[(hash(seed * 7.7) * FACADE_TEX.length) | 0];
  const sideM = mat(new THREE.Color(FACADE_BASES[(hash(seed * 5.3) * 10) | 0]).getHex(), 0.92);
  const faceM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
  const mats = [sideM, sideM, mat(0xb08968, 0.95), sideM, faceM, sideM];
  // facade faces the road: for right side (+x) facade is -x face (index1),
  // for left side facade is +x face (index0). Box material order:
  // [+x, -x, +y, -y, +z, -z]. Building depth along x, width along z:
  // use box scaled (dep, hgt, wid) and put facade on road-facing x side.
  const m2 = [sideM, sideM, mat(0xb08968, 0.95), sideM, sideM, sideM];
  m2[side > 0 ? 1 : 0] = faceM;
  const b = new THREE.Mesh(GEO.box, m2);
  b.scale.set(dep, hgt, wid);
  b.position.set(side * (8.6 + dep / 2), hgt / 2, 0);
  b.castShadow = false; b.receiveShadow = true;
  g.add(b);
  const fx = side * 8.55;                       // facade plane x
  // cornice + parapet
  box(mat(0xfff6e8, 0.85), side * (8.6 + dep / 2), hgt + 0.18, 0, dep + 0.5, 0.36, wid + 0.4, g);
  box(sideM, side * (8.6 + dep / 2), hgt + 0.62, 0, dep - 0.6, 0.55, wid - 0.8, g);
  // rooftop: water tank / dome / AC
  const roofKind = hash(seed * 11.3);
  if (roofKind < 0.34) {
    cyl(mat(0x2b2b30, 0.8), side * 11.4, hgt + 1.35, rand(-5, 5), 1.5, 1.5, 1.5, g);
    cone(mat(0x1c1d21, 0.8), side * 11.4, hgt + 2.35, 0, 1.6, 0.6, 1.6, g)
      .position.z = g.children[g.children.length - 2].position.z;
  } else if (roofKind < 0.62) {
    const dome = sph(mat(pick([0xf2a65a, 0xe88ca0, 0xf4d35e]), 0.7),
      side * 11.6, hgt + 0.85, rand(-4, 4), 3.0, 2.2, 3.0, g);
    cone(mat(0xffb400, 0.5), side * 11.6, hgt + 2.5, dome.position.z, 0.3, 1.0, 0.3, g);
    sph(mat(0xffb400, 0.5), side * 11.6, hgt + 3.05, dome.position.z, 0.34, 0.34, 0.34, g, false);
  } else {
    box(mat(0xd8dde2, 0.7), side * 11.2, hgt + 1.0, rand(-5, 5), 1.3, 0.9, 1.0, g);
    box(mat(0xd8dde2, 0.7), side * 12.6, hgt + 1.0, rand(-5, 5), 1.1, 0.8, 0.9, g);
  }
  // shop awning + sign board
  const awnM = new THREE.MeshStandardMaterial({ map: pick(AWNING_TEX),
    roughness: 0.85, side: THREE.DoubleSide });
  const awn = box(awnM, fx - side * 1.05, 3.35, rand(-3.5, 3.5), 2.3, 0.09, 6.4, g);
  awn.rotation.z = side * 0.32;
  const signM = new THREE.MeshStandardMaterial({ map: pick(SIGN_TEX), roughness: 0.7 });
  const sign = new THREE.Mesh(GEO.box, [
    signM, signM, mat(0x5a4632, 0.8), mat(0x5a4632, 0.8),
    mat(0x5a4632, 0.8), mat(0x5a4632, 0.8),
  ]);
  sign.scale.set(0.16, 1.05, 3.6);
  sign.position.set(fx - side * 0.42, 4.5, awn.position.z);
  sign.castShadow = false;
  g.add(sign);
  // bougainvillea spilling from a balcony
  if (hash(seed * 17.9) > 0.42) {
    const bz = rand(-6, 6);
    for (let i = 0; i < 10; i++) {
      sph(mat(pick([0xff5d8f, 0xe23b6e, 0xff8fab, 0x3fae4a, 0x3fae4a]), 0.9),
        fx - side * rand(0.08, 0.5), rand(5.4, 8.2), bz + rand(-1.2, 1.2),
        rand(0.26, 0.48), rand(0.26, 0.48), rand(0.26, 0.48), g, false);
    }
  }
  // AC unit on facade
  if (hash(seed * 23.7) > 0.5)
    box(mat(0xd8dde2, 0.7), fx - side * 0.32, rand(5.5, 8.5), rand(-7, 7),
      0.55, 0.75, 1.05, g);
  return g;
}
function makeBunting() {
  const g = new THREE.Group();
  const cols = [0xe23b2e, 0xffb400, 0x3fae4a, 0x2e6be6, 0xff5d8f, 0xff7a1a];
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const f = i / 20;
    pts.push(new THREE.Vector3(-8.6 + f * 17.2, 8.3 - Math.sin(f * Math.PI) * 1.15, 0));
  }
  const line = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.025, 5),
    mat(0x5a4632, 0.9));
  g.add(line);
  const flags = [];
  for (let i = 1; i < 20; i++) {
    const f = i / 20;
    const flag = cone(new THREE.MeshStandardMaterial({ color: cols[i % cols.length],
      roughness: 0.85 }), -8.6 + f * 17.2,
      8.3 - Math.sin(f * Math.PI) * 1.15 - 0.34, 0, 0.62, 0.72, 0.05, g, false);
    flag.rotation.x = Math.PI;
    flags.push(flag);
    if (i % 2 === 0)
      sph(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc95e,
        emissiveIntensity: 1.7 }), -8.6 + f * 17.2,
        8.3 - Math.sin(f * Math.PI) * 1.15 - 0.12, 0.09, 0.15, 0.19, 0.15, g, false);
  }
  animProps.push({ kind: 'bunting', obj: g, flags: [], phase: rand(0, 9) });
  return g;
}
function makeArchway() {
  const g = new THREE.Group();
  const stone = mat(0xe8a86b, 0.88), stoneD = mat(0xc97f45, 0.9),
        cream = mat(0xfde8c9, 0.88);
  [-8.9, 8.9].forEach(x => {
    box(stone, x, 5.2, 0, 3.4, 10.4, 3.6, g);
    box(stoneD, x, 10.7, 0, 3.9, 0.7, 4.1, g);
    // arched window insets (dark planes)
    [3.2, 6.2, 8.8].forEach(y => {
      const win = box(mat(0x4a3423, 0.9), x, y, 1.83, 1.1, 1.9, 0.06, g, false);
      const win2 = box(mat(0x4a3423, 0.9), x, y, -1.83, 1.1, 1.9, 0.06, g, false);
    });
    // minaret
    cyl(cream, x * 1.13, 8.5, 0, 1.15, 17, 1.15, g);
    cyl(stoneD, x * 1.13, 13.4, 0, 1.7, 0.5, 1.7, g);
    sph(stone, x * 1.13, 17.6, 0, 1.5, 1.7, 1.5, g);
    cone(mat(0xffb400, 0.5), x * 1.13, 19.1, 0, 0.34, 1.3, 0.34, g);
  });
  // top span with big arch opening suggested by trim + hanging lamps
  box(stone, 0, 12.6, 0, 21.5, 4.6, 3.6, g);
  box(stoneD, 0, 15.2, 0, 22.2, 0.7, 4.2, g);
  const archTrim = mesh(new THREE.TorusGeometry(6.4, 0.42, 10, 32, Math.PI),
    cream, 0, 6.2, 1.85, 1, 1, 1, g);
  const archTrim2 = mesh(new THREE.TorusGeometry(6.4, 0.42, 10, 32, Math.PI),
    cream, 0, 6.2, -1.85, 1, 1, 1, g);
  // small domes along top
  [-6.5, 0, 6.5].forEach(x => {
    sph(stone, x, 15.9, 0, 2.2, 1.9, 2.2, g);
    cone(mat(0xffb400, 0.5), x, 17.6, 0, 0.3, 1.1, 0.3, g);
  });
  // clock medallion
  const clock = cyl(cream, 0, 12.8, 1.9, 1.7, 0.18, 1.7, g, false);
  clock.rotation.x = Math.PI / 2;
  return g;
}

// One street segment (20m). Contents placed in world coords:
// x lateral, z along street (group positioned at -zGame).
const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 });
roadTex.repeat.set(1, 1);
const walkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });
function makeSegment(seed) {
  const g = new THREE.Group();
  const road = new THREE.Mesh(new THREE.PlaneGeometry(11, SEG_LEN), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  g.add(road);
  [-1, 1].forEach(side => {
    const walk = box(walkMat, side * 7.05, 0.09, 0, 3.1, 0.18, SEG_LEN, g, false);
    walk.receiveShadow = true;
    if (side < 0) walk.rotation.y = Math.PI;
    g.add(makeAssetBuilding(side, seed * 2 + (side > 0 ? 1 : 0)) ||
          makeBuildingCoded(side, seed * 2 + (side > 0 ? 1 : 0)));
    // sidewalk props, seeded
    const r = hash(seed * 41 + side * 7);
    const pz = rand(-7.5, 7.5);
    if (r < 0.34) {
      const stall = makeStall(hash(seed * 53 + side) > 0.55);
      stall.userData.caster = true;
      stall.position.set(side * 7.15, 0.18, pz);
      stall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(stall);
    } else if (r < 0.62) {
      const tree = makeAssetTree(seed) || makeTree(hash(seed * 59 + side) > 0.6);
      tree.userData.caster = true;
      tree.position.set(side * 7.5, 0.18, pz);
      g.add(tree);
    } else if (r < 0.8) {
      const lamp = makeLamp();
      lamp.userData.caster = true;
      lamp.position.set(side * 6.15, 0.18, pz);
      lamp.rotation.y = side > 0 ? Math.PI : 0;
      g.add(lamp);
      const planter = new THREE.Group();
      planter.userData.caster = true;
      planter.position.set(side * 7.6, 0.18, pz + 3.4);
      cyl(mat(0xc96f3b, 0.9), 0, 0.42, 0, 0.95, 0.85, 0.8, planter);
      sph(mat(pick(LEAF), 0.92), 0, 1.25, 0, 1.35, 1.15, 1.35, planter);
      sph(mat(pick(LEAF), 0.92), 0.4, 1.6, 0.25, 0.9, 0.8, 0.9, planter);
      g.add(planter);
    } else {
      // crates, pots, parked scooter
      box(mat(0x9a5a2e, 0.9), side * 7.5, 0.5, pz, 0.95, 0.95, 0.95, g);
      box(mat(0x74421f, 0.9), side * 7.4, 1.35, pz + 0.15, 0.75, 0.75, 0.75, g);
      sph(mat(0xc96f3b, 0.9), side * 6.7, 0.45, pz + 1.6, 0.65, 0.85, 0.65, g);
      if (hash(seed * 67 + side) > 0.45) {
        const parked = makeScooter(pick([0xff5d8f, 0x2e6be6, 0xffb400, 0x159947]),
          0xffffff, 0xe23b2e, false);
        parked.position.set(side * 6.35, 0.18, pz - 3.6);
        parked.rotation.y = rand(-0.25, 0.25);
        g.add(parked);
      }
    }
    // always-on sidewalk dressing: planter + lamp rhythm
    const planter2 = new THREE.Group();
    planter2.userData.caster = true;
    planter2.position.set(side * 6.35, 0.18, pz > 0 ? pz - 8.5 : pz + 8.5);
    cyl(mat(0xc96f3b, 0.9), 0, 0.4, 0, 0.85, 0.8, 0.72, planter2);
    sph(mat(pick(LEAF), 0.92), 0, 1.15, 0, 1.2, 1.05, 1.2, planter2);
    sph(mat(pick(LEAF), 0.92), 0.35, 1.45, 0.2, 0.8, 0.72, 0.8, planter2);
    g.add(planter2);
    if (hash(seed * 83 + side) > 0.35) {
      const lamp2 = makeLamp();
      lamp2.userData.caster = true;
      lamp2.position.set(side * 6.15, 0.18, pz > 0 ? pz - 13.5 : pz + 13.5);
      lamp2.rotation.y = side > 0 ? Math.PI : 0;
      g.add(lamp2);
    }
    // extra tree/lamp filler opposite rhythm
    if (hash(seed * 71 + side * 3) > 0.55) {
      const tree = makeTree(hash(seed * 73 + side) > 0.7);
      tree.userData.caster = true;
      tree.position.set(side * 7.7, 0.18, pz > 0 ? pz - 11 : pz + 11);
      tree.scale.setScalar(rand(0.72, 0.92));
      g.add(tree);
    }
  });
  if (seed % 2 === 0) {
    const bunt = makeBunting();
    bunt.position.z = rand(-6, 6);
    g.add(bunt);
  }
  // crosswalk every 5 segments
  if (seed % 5 === 3) {
    for (let i = 0; i < 6; i++) {
      const stripe = box(mat(0xd9d2c0, 0.9), -4.4 + i * 1.78, 0.015, 0,
        0.78, 0.03, 2.7, g, false);
      stripe.receiveShadow = true;
    }
  }
  g.traverse(o => {
    if (!o.isMesh) return;
    let p = o, caster = false;
    while (p && p !== g) { if (p.userData.caster) { caster = true; break; } p = p.parent; }
    if (!caster) o.castShadow = false;
  });
  mergeStatic(g);
  return g;
}
const segments = [];
function buildSegments() {
  for (const s of segments) worldGroup.remove(s);
  segments.length = 0;
  animProps.length = 0;
  for (let i = 0; i < SEG_COUNT; i++) {
    const seg = makeSegment(i + 1);
    seg.userData.index = i;
    worldGroup.add(seg);
    segments.push(seg);
  }
}
buildSegments();                       // coded street immediately
loadAssets().then(ok => { if (ok) buildSegments(); });  // swap in asset street
const archway = mergeStatic(makeArchway());
worldGroup.add(archway);
let nextArchZ = 250;

// Target markers: glowing ring + bouncing pin + light beam
function makeTargetMarker(isHouse) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(1.7, 0.13, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xffc21a }), 0, 0.12, 0, 1, 1, 1, g, false);
  ring.rotation.x = Math.PI / 2;
  const ring2 = mesh(new THREE.TorusGeometry(2.25, 0.07, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.75 }),
    0, 0.1, 0, 1, 1, 1, g, false);
  ring2.rotation.x = Math.PI / 2;
  const beam = cyl(new THREE.MeshBasicMaterial({ color: 0xffd94d, transparent: true,
    opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    0, 5.5, 0, 3.1, 11, 3.1, g, false);
  const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex,
    transparent: true, depthWrite: false, depthTest: false, fog: false }));
  pin.renderOrder = 20;
  pin.scale.set(3.1, 3.9, 1);
  pin.position.y = 6.0;
  g.add(pin);
  g.userData = { ring, ring2, pin, beam };
  return g;
}
const pickupMarker = makeTargetMarker(false);
const houseMarker = makeTargetMarker(true);
worldGroup.add(pickupMarker, houseMarker);
// destination house front (glowing doorway) + customer
const destHouse = new THREE.Group();
{
  const wall = box(mat(0xf9c784, 0.9), 0, 3.4, 0, 0.5, 6.8, 7.5, destHouse);
  box(mat(0x8a4b26, 0.85), -0.3, 1.55, 0, 0.22, 3.1, 1.7, destHouse);
  const glow = box(new THREE.MeshBasicMaterial({ color: 0xffd94d, transparent: true,
    opacity: 0.35 }), -0.45, 1.55, 0, 0.1, 3.3, 2.0, destHouse, false);
  const awnM = new THREE.MeshStandardMaterial({ map: AWNING_TEX[0], roughness: 0.85 });
  const awn = box(awnM, -0.95, 3.55, 0, 1.9, 0.09, 3.4, destHouse);
  awn.rotation.z = 0.3;
  [-2.6, 2.6].forEach(z => {
    box(mat(0xfff6e8, 0.85), -0.28, 4.6, z, 0.1, 1.7, 1.25, destHouse, false);
    box(mat(0x7fb2cc, 0.4), -0.34, 4.6, z, 0.08, 1.45, 1.0, destHouse, false);
  });
  for (let i = 0; i < 12; i++)
    sph(mat(pick([0xff5d8f, 0xe23b6e, 0xff8fab]), 0.9),
      -0.5, rand(3.6, 6.4), rand(-3.4, 3.4), 0.42, 0.42, 0.42, destHouse, false);
}
const customer = makePerson({ shirt: 0xff5d8f, sari: true, bun: true, skin: 0x8d5524 });
customer.position.set(0, 0.18, 0);
mergeStatic(destHouse);
worldGroup.add(destHouse, customer);
// pickup stall (special, glowing)
const pickupStall = makeStall(true);
worldGroup.add(pickupStall);

// ---------- Particles ----------
const P_MAX = 900;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(P_MAX * 3);
const pCol = new Float32Array(P_MAX * 3);
const pSize = new Float32Array(P_MAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.PointsMaterial({ size: 0.42, map: softDotTex, transparent: true,
  depthWrite: false, vertexColors: true, opacity: 0.9, sizeAttenuation: true });
const points = new THREE.Points(pGeo, pMat);
points.frustumCulled = false;
scene.add(points);
const particles = [];
const _c = new THREE.Color();
function spawnP(x, y, z, vx, vy, vz, life, col, grav, drag) {
  if (particles.length >= P_MAX) particles.shift();
  particles.push({ x, y, z, vx, vy, vz, t: 0, life, col, grav: grav || 0, drag: drag || 0 });
}
function burstAt(x, y, z, n, cols, spd, up, life) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0.2, 1) * spd;
    spawnP(x, y, z, Math.cos(a) * r, rand(0.4, 1) * up, Math.sin(a) * r,
      rand(0.6, 1.15) * (life || 0.9), pick(cols), -6.5, 0.6);
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt;
    if (p.t >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.grav * dt;
    const dr = Math.max(0, 1 - p.drag * dt);
    p.vx *= dr; p.vz *= dr;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.06) { p.y = 0.06; p.vy *= -0.35; }
  }
  for (let i = 0; i < P_MAX; i++) {
    if (i < particles.length) {
      const p = particles[i];
      pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
      _c.set(p.col);
      const fade = 1 - p.t / p.life;
      pCol[i * 3] = _c.r * fade + (1 - fade) * 0.9;
      pCol[i * 3 + 1] = _c.g * fade + (1 - fade) * 0.9;
      pCol[i * 3 + 2] = _c.b * fade + (1 - fade) * 0.9;
    } else {
      pPos[i * 3 + 1] = -50;
    }
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}
// horn rings
const hornRings = [];
for (let i = 0; i < 3; i++) {
  const r = mesh(new THREE.TorusGeometry(1, 0.05, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd94d, transparent: true, opacity: 0 }),
    0, -50, 0, 1, 1, 1, scene, false);
  hornRings.push({ mesh: r, t: 9 });
}

// ---------- Game state ----------
const FOODS = [
  { name: 'BIRYANI + NAAN', icons: '🍛 + 🫓' },
  { name: 'BUTTER CHICKEN', icons: '🍗 + 🍚' },
  { name: 'SAMOSA PLATE', icons: '🥟 + 🍵' },
  { name: 'MASALA DOSA', icons: '🫓 + 🍲' },
  { name: 'PANEER TIKKA', icons: '🧀 + 🫓' },
];
const state = {
  mode: 'home', phase: 'pickup', food: FOODS[0], heat: 100, timer: 84,
  target: { z: 240, side: -1, type: 'pickup' },
  orderDist: 240, orderStartZ: 0,
  boost: 100, boosting: false, steer: 0, crashCd: 0, hornCd: 0, time: 0,
  deliveriesThisRun: 0, customerJump: 0, shake: 0,
};
const player = { x: -1.6, z: 0, speed: 0, lean: 0 };
const hero = makeRickshaw({ hero: true });
scene.add(hero);
function maxSpeed() { return 23 + save.up.speed * 2.4; }
function boostCap() { return 100 + save.up.rocket * 45; }
function hornRadius() { return 52 + save.up.horn * 16; }

// ---------- Entities ----------
const vehicles = [], cows = [], processions = [], peds = [];
let spawnZ = 42, nextCowZ = 200, nextProcZ = 620;
const CAR_COLS = [0xffc21a, 0x2e9be6, 0xe23b2e, 0xffffff, 0x159947, 0xff7a1a];

function makeAssetCar() {
  if (!assetsReady) return null;
  const name = pick(['carro', 'taxi', 'parked_car_light']);
  const model = assetClone(name, rand(0, 99));
  if (!model) return null;
  const g = new THREE.Group();
  // carro/taxi are ~0.95 long facing +x-ish; parked_car_light is real metres.
  const s = name === 'parked_car_light' ? 0.92 : 4.1;
  model.scale.setScalar(s);
  if (name !== 'parked_car_light') model.rotation.y = Math.PI / 2;
  const bb = new THREE.Box3().setFromObject(model);
  model.position.y = -bb.min.y;
  model.position.x = -(bb.min.x + bb.max.x) / 2;
  model.position.z = -(bb.min.z + bb.max.z) / 2;
  model.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.add(model);
  g.userData.wheels = [];
  return g;
}

function spawnVehicle(z) {
  const oncoming = Math.random() < 0.4;
  const kind = pick(['car', 'scooter', 'rickshaw', 'scooter', 'car', 'scooter']);
  let group;
  if (kind === 'car') group = makeAssetCar() || makeCar(pick(CAR_COLS));
  else if (kind === 'scooter') group = makeScooter(
    pick([0xffc21a, 0xff5d8f, 0x2e9be6, 0xe23b2e, 0x159947]),
    pick(CLOTH), pick([0xffc21a, 0xffffff, 0xe23b2e, 0x2e6be6]),
    Math.random() < 0.4);
  else group = makeRickshaw({ body: 0x22242a, trim: 0xffc21a });
  const lane = oncoming ? pick([1.5, 3.7]) : pick([-3.7, -1.5, -3.7]);
  const v = { kind, group, x: lane, baseX: lane, z,
    dir: oncoming ? -1 : 1,
    speed: oncoming ? -(10 + rand(0, 6)) : 8.5 + rand(0, 6),
    wob: rand(0, 9), swerve: 0, honked: 0,
    halfW: kind === 'car' ? 1.45 : kind === 'rickshaw' ? 1.25 : 0.85,
    halfL: kind === 'car' ? 2.5 : 1.9 };
  group.rotation.y = oncoming ? Math.PI : 0;
  worldGroup.add(group);
  vehicles.push(v);
  return v;
}
function spawnCow(z) {
  const group = makeCow();
  const c = { group, x: pick([-3.3, -1.2, 0.5, 2.3]), z,
              shuffle: 0, dir: 1, phase: rand(0, 9) };
  group.rotation.y = Math.PI + rand(-0.45, 0.45);   // face the player
  worldGroup.add(group);
  cows.push(c);
}
function makeProcession() {
  const g = new THREE.Group();
  const horse = makeHorse();
  g.add(horse);
  const rider = makePerson({ shirt: 0xfff6e8, pants: 0xe23b2e,
    turban: 0xe23b2e, moustache: true, skin: 0xa0662c });
  rider.position.set(0, 1.72, 0.05);
  rider.userData.legL.rotation.x = -0.7; rider.userData.legR.rotation.x = -0.7;
  rider.userData.legL.rotation.z = 0.55; rider.userData.legR.rotation.z = -0.55;
  rider.userData.armR.rotation.z = -2.6;
  rider.userData.armLock = true;
  g.add(rider);
  // ceremonial umbrella over rider
  const umb = new THREE.Group(); umb.position.set(0.9, 0, 0.4); g.add(umb);
  cyl(mat(0x8a4b26, 0.85), 0, 2.2, 0, 0.07, 4.4, 0.07, umb);
  const canopyM = new THREE.MeshStandardMaterial({ map: AWNING_TEX[0],
    roughness: 0.85, side: THREE.DoubleSide });
  cone(canopyM, 0, 4.55, 0, 3.1, 0.95, 3.1, umb);
  sph(mat(0xffb400, 0.5), 0, 5.15, 0, 0.24, 0.3, 0.24, umb, false);
  const holder = makePerson({ shirt: 0xffb400, turban: 0xe23b2e, skin: 0x8d5524 });
  holder.position.set(0.95, 0, 0.55);
  holder.userData.armR.rotation.x = -2.6; holder.userData.armLock = true;
  g.add(holder);
  // drummers + dancers + crowd
  const members = [];
  const addMember = (x, z, drummer) => {
    const p = makePerson({ shirt: pick(CLOTH), pants: pick(CLOTH),
      turban: Math.random() < 0.6 ? pick([0xe23b2e, 0xffb400, 0xff5d8f]) : null,
      bun: Math.random() < 0.3, sari: Math.random() < 0.22, skin: pick(SKIN) });
    p.position.set(x, 0, z);
    if (drummer) {
      const drum = cyl(mat(0xc96f3b, 0.85), 0, 1.02, -0.42, 0.62, 0.55, 0.62, p);
      drum.rotation.x = 0.5;
      cyl(mat(0xf7f0e2, 0.85), 0, 1.24, -0.52, 0.56, 0.06, 0.56, p).rotation.x = 0.5;
      p.userData.drummer = true;
    } else {
      p.userData.dancer = true;
    }
    g.add(p); members.push(p);
    return p;
  };
  addMember(-1.5, 2.6, true); addMember(1.5, 2.9, true);
  addMember(-1.7, -2.8, false); addMember(1.7, -3.1, false);
  addMember(-0.6, 4.6, false); addMember(0.9, 4.9, true);
  addMember(-1.9, 0.6, false); addMember(2.0, -0.9, false);
  g.userData = { horse, members, rider, umb };
  return g;
}
function spawnProcession(z) {
  const group = makeProcession();
  const p = { group, x: -2.3, z, shuffle: 0, phase: rand(0, 9) };
  worldGroup.add(group);
  processions.push(p);
}
function spawnPed() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const cross = Math.random() < 0.24;
  const p = makePerson({ shirt: pick(CLOTH), pants: pick(CLOTH),
    sari: Math.random() < 0.3, bun: Math.random() < 0.35,
    turban: Math.random() < 0.25 ? pick([0xffb400, 0xe23b2e, 0xff5d8f]) : null,
    skin: pick(SKIN) });
  const ped = { group: p, x: side * rand(6.4, 7.8),
    z: player.z + rand(55, 300), side,
    dir: Math.random() < 0.5 ? 1 : -1,
    speed: rand(1.0, 1.9), phase: rand(0, 9), scatter: 0, cross,
    crossT: 0 };
  if (Math.random() < 0.16) {           // kid with balloon
    p.scale.setScalar(0.62);
    const bal = sph(mat(pick([0xff5d8f, 0xe23b2e, 0x2e9be6]), 0.35),
      0.55, 2.6, 0, 0.62, 0.74, 0.62, p, false);
    const str = cyl(mat(0x5a4632, 0.9), 0.42, 1.85, 0, 0.025, 1.3, 0.025, p, false);
    str.rotation.z = 0.18;
    ped.balloon = bal;
  }
  worldGroup.add(p);
  peds.push(ped);
}
function cleanupEntities() {
  const drop = (arr, minDz) => {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].z < player.z + minDz || arr[i].z > player.z + 460) {
        worldGroup.remove(arr[i].group);
        arr.splice(i, 1);
      }
    }
  };
  drop(vehicles, -35); drop(cows, -35); drop(processions, -45); drop(peds, -30);
}
function spawnAhead() {
  while (spawnZ < player.z + 320) {
    spawnZ += rand(26, 50);
    spawnVehicle(spawnZ);
  }
  while (nextCowZ < player.z + 330) {
    spawnCow(nextCowZ);
    nextCowZ += rand(230, 420);
  }
  // Wedding procession + pedestrians paused until the people-assets round.
}

// ---------- Orders / HUD ----------
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}
const popups = [];
function popup(text, colour) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);' +
    'font-weight:900;font-size:30px;color:' + (colour || '#ffd94d') +
    ';text-shadow:0 3px 0 rgba(90,40,0,.55),0 6px 16px rgba(60,30,0,.4);pointer-events:none;z-index:15';
  $('hud').appendChild(el);
  popups.push({ el, t: 0 });
}
function updateCash() { $('cash-text').textContent = '₹' + save.cash; }
function updateOrderCard() {
  $('order-icons').textContent = state.food.icons;
  $('order-food').textContent = state.food.name;
  $('hot-label').textContent = state.phase === 'pickup' ? 'PICK UP!' : 'FOOD HOT';
}
function placeTargetVisuals() {
  const t = state.target;
  const marker = t.type === 'pickup' ? pickupMarker : houseMarker;
  const other = t.type === 'pickup' ? houseMarker : pickupMarker;
  marker.visible = true; other.visible = false;
  marker.position.set(t.side * 4.55, 0, -t.z);
  pickupStall.visible = t.type === 'pickup';
  pickupStall.position.set(t.side * 7.15, 0.18, -t.z);
  pickupStall.rotation.y = t.side > 0 ? -Math.PI / 2 : Math.PI / 2;
  destHouse.visible = t.type === 'house';
  customer.visible = false; // no people yet (Dawud: people round later)
  destHouse.position.set(t.side * 8.75, 0, -t.z);
  destHouse.rotation.y = t.side > 0 ? 0 : Math.PI;
  customer.position.set(t.side * 6.35, 0.18, -t.z);
  customer.rotation.y = t.side > 0 ? -Math.PI / 2 : Math.PI / 2;
}
function newOrder(first) {
  state.food = pick(FOODS);
  state.phase = 'pickup';
  state.heat = 100;
  const dist = first ? 235 : rand(360, 620);
  state.target = { z: player.z + dist, side: Math.random() < 0.5 ? -1 : 1, type: 'pickup' };
  state.orderDist = dist; state.orderStartZ = player.z;
  state.timer = Math.round(dist / 15 + 26);
  placeTargetVisuals();
  updateOrderCard();
}
function toDelivery() {
  state.phase = 'deliver';
  const dist = rand(600, 1020);
  state.target = { z: player.z + dist, side: Math.random() < 0.5 ? -1 : 1, type: 'house' };
  state.orderDist = dist; state.orderStartZ = player.z;
  state.timer = Math.round(dist / 15 + 30);
  placeTargetVisuals();
  updateOrderCard();
}
function completeTarget() {
  const t = state.target;
  const tx = t.side * 4.55, tz = player.z - t.z;
  if (t.type === 'pickup') {
    sfx.pickup(); sfx.bell();
    toast('🍛 Order picked up — GO GO GO!');
    burstAt(tx, 1.6, tz, 22, [0xffd23c, 0xff8c1a, 0x7ee83c], 3.2, 4.2, 0.9);
    toDelivery();
    return;
  }
  const base = 90 + state.orderDist * 0.085;
  const tip = Math.round(state.heat * 1.15 * (1 + save.up.box * 0.15));
  const timeBonus = Math.max(0, Math.round(state.timer)) * 2;
  const total = Math.round(base + tip + timeBonus);
  save.cash += total;
  save.deliveries++;
  state.deliveriesThisRun++;
  persist(); updateCash();
  sfx.jingle(); sfx.cash();
  toast('🎉 Delivered! +' + '₹' + total);
  popup('+₹' + total);
  burstAt(tx, 2.0, tz, 42, [0xff5d8f, 0xffb400, 0x3fae4a, 0x2e9be6, 0xff7a1a], 4.2, 5.6, 1.25);
  state.customerJump = 1.6;
  newOrder(false);
}
function honk() {
  if (state.mode !== 'play' || state.hornCd > 0) return;
  state.hornCd = 0.35;
  sfx.horn();
  const R = hornRadius();
  for (const v of vehicles) {
    const dz = v.z - player.z;
    if (dz > -6 && dz < R) {
      v.swerve = (v.x >= player.x ? 1 : -1) * (1.7 + save.up.horn * 0.45);
      v.honked = 1;
    }
  }
  for (const c of cows) {
    const dz = c.z - player.z;
    if (dz > -4 && dz < R && !c.shuffle) {
      c.shuffle = 1; c.dir = c.x >= 0 ? 1 : -1; sfx.moo();
    }
  }
  for (const p of processions) {
    const dz = p.z - player.z;
    if (dz > -4 && dz < R + 16 && !p.shuffle) p.shuffle = 1;
  }
  for (const p of peds) {
    const dz = p.z - player.z;
    if (dz > -4 && dz < R * 0.7) p.scatter = 1;
  }
  const ring = hornRings.find(r => r.t > 1) || hornRings[0];
  ring.t = 0;
  ring.mesh.position.set(player.x, 1.5, -2.2);
}
function crash(obX, strength) {
  if (state.crashCd > 0) return;
  state.crashCd = 1.25;
  player.speed *= 0.34;
  state.shake = 1;
  player.x += (player.x >= obX ? 1 : -1) * 0.9;
  if (state.phase === 'deliver') state.heat = Math.max(0, state.heat - 9);
  sfx.crash();
  burstAt(player.x, 1.1, -2.4, 20, [0xffd23c, 0xff8c1a, 0xfff6e8], 3.6, 3.8, 0.8);
  toast(pick(['💥 Ouch! Curry spill!', '💥 BANG! Watch out!', '💥 Thud!']));
}

// ---------- Minimap ----------
const mm = $('minimap').getContext('2d');
function drawMinimap() {
  const g = mm, S = 208;
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#b8d99a'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#a5cc85';
  for (let i = 0; i < 26; i++) {
    g.beginPath();
    g.arc(hash(i * 3) * S, hash(i * 7) * S, rand(7, 15), 0, 7); g.fill();
  }
  g.strokeStyle = '#8b8f98'; g.lineWidth = 17; g.lineCap = 'round';
  [42, 104, 166].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); });
  [48, 118, 182].forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); });
  g.strokeStyle = '#f5eeda'; g.lineWidth = 2; g.setLineDash([7, 7]);
  g.beginPath(); g.moveTo(104, 0); g.lineTo(104, S); g.stroke();
  g.setLineDash([]);
  const prog = clamp((player.z - state.orderStartZ) / Math.max(1, state.orderDist), 0, 1);
  const pinX = 104 + state.target.side * 52, pinY = 34;
  const px = 104 + player.x * 4.5, py = 182;
  g.strokeStyle = '#17b6e8'; g.lineWidth = 8;
  g.beginPath();
  g.moveTo(px, py);
  g.lineTo(px, py - (py - 118) * Math.min(1, prog * 1.6));
  if (prog > 0.45) { g.lineTo(pinX, 118); g.lineTo(pinX, pinY + 16); }
  g.stroke();
  g.fillStyle = '#ffb400'; g.strokeStyle = '#fff6e8'; g.lineWidth = 4;
  g.beginPath(); g.arc(pinX, pinY, 17, 0, 7); g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(pinX - 9, pinY + 13); g.lineTo(pinX, pinY + 30); g.lineTo(pinX + 9, pinY + 13);
  g.fill();
  g.font = '19px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(state.target.type === 'house' ? '🏠' : '🍛', pinX, pinY + 1);
  g.save();
  g.translate(px, py);
  g.rotate(state.steer * 0.5);
  g.fillStyle = '#e23b2e'; g.strokeStyle = '#fff6e8'; g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(0, -19); g.lineTo(13, 13); g.lineTo(0, 6); g.lineTo(-13, 13);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------- Shop / pause ----------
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
  const cr = $('credits');
  if (cr) cr.textContent = 'Buildings & cars: Retro Town Buildings + Low Poly City Kit by Kayque Rotondo (CC0). Three.js (MIT).';
}
function buyUpgrade(id) {
  const lvl = save.up[id];
  if (lvl >= 5 || save.cash < COSTS[lvl]) return false;
  save.cash -= COSTS[lvl];
  save.up[id]++;
  persist(); updateCash(); renderShop(); sfx.cash();
  return true;
}

// ---------- Update ----------
const _v = new THREE.Vector3();
let steamAcc = 0, exhaustAcc = 0, fpsCount = 0, fpsTime = 0, headlessFps = 0;
function update(dt) {
  state.time += dt;
  const t = state.time;
  state.crashCd = Math.max(0, state.crashCd - dt);
  state.hornCd = Math.max(0, state.hornCd - dt);
  state.shake = Math.max(0, state.shake - dt * 2.6);
  state.customerJump = Math.max(0, state.customerJump - dt);

  const boosting = state.boosting && state.boost > 0;
  if (boosting) state.boost = Math.max(0, state.boost - dt * 26);
  else state.boost = Math.min(boostCap(), state.boost + dt * 7.5);
  const cruise = maxSpeed();
  const targetSpeed = boosting ? cruise + 17 : cruise;
  const accel = boosting ? 15 : 8.5;
  player.speed += clamp(targetSpeed - player.speed, -accel * 1.7 * dt, accel * dt);
  player.z += player.speed * dt;
  const latSpeed = state.steer * (6.5 + player.speed * 0.34);
  player.x = clamp(player.x + latSpeed * dt, -5.35, 5.35);
  player.lean = lerp(player.lean, -state.steer * 0.30, dt * 7);

  // heat + timer
  if (state.phase === 'deliver')
    state.heat = Math.max(0, state.heat - dt * (100 / (78 + save.up.box * 16)));
  state.timer -= dt;
  if (state.timer < 0) state.timer = 0;

  spawnAhead();
  cleanupEntities();

  // traffic
  for (const v of vehicles) {
    v.z += v.speed * dt;
    if (v.swerve) {
      v.x += v.swerve * dt * 2.2;
      v.swerve *= Math.max(0, 1 - dt * 1.6);
      if (Math.abs(v.swerve) < 0.05) v.swerve = 0;
    } else if (v.kind === 'scooter') {
      v.x = v.baseX + Math.sin(t * 1.5 + v.wob) * 0.55;
    }
    v.x = clamp(v.x, -4.9, 4.9);
    v.group.position.set(v.x, 0, -v.z);
    v.group.rotation.z = Math.sin(t * 9 + v.wob) * 0.008;
    const spin = v.speed * dt / 0.36;
    (v.group.userData.wheels || []).forEach(w => w.rotation.x -= spin * (v.dir > 0 ? 1 : -1));
    if (v.group.userData.scarf)
      v.group.userData.scarf.rotation.x = 0.35 + Math.sin(t * 11 + v.wob) * 0.22;
    const dz = v.z - player.z;
    if (Math.abs(dz) < v.halfL + 1.5 && Math.abs(v.x - player.x) < v.halfW + 0.72)
      crash(v.x);
  }
  for (const c of cows) {
    if (c.shuffle) {
      c.x += c.dir * dt * 1.55;
      c.group.rotation.y += dt * 0.5 * c.dir;
      if (Math.abs(c.x) > 6.4) c.shuffle = 0;
    }
    c.group.position.set(c.x, Math.sin(t * 1.7 + c.phase) * 0.02, -c.z);
    c.group.userData.tail.rotation.z = Math.sin(t * 3.4 + c.phase) * 0.55;
    c.group.userData.head.rotation.z = Math.sin(t * 0.9 + c.phase) * 0.07;
    if (c.group.userData.earL)
      c.group.userData.earL.rotation.z = 0.4 + Math.max(0, Math.sin(t * 2.3 + c.phase)) * 0.35;
    const dz = c.z - player.z;
    if (Math.abs(dz) < 2.3 && Math.abs(c.x - player.x) < 1.55) crash(c.x);
  }
  for (const p of processions) {
    p.z += 2.1 * dt;
    if (p.shuffle) p.x = Math.max(-4.7, p.x - dt * 1.15);
    p.group.position.set(p.x, 0, -p.z);
    const u = p.group.userData;
    u.horse.userData.legs.forEach((leg, i) =>
      leg.rotation.x = Math.sin(t * 5.2 + (i % 2) * Math.PI + p.phase) * 0.42);
    u.horse.position.y = Math.abs(Math.sin(t * 5.2 + p.phase)) * 0.07;
    u.horse.userData.head.rotation.x = Math.sin(t * 2.6 + p.phase) * 0.09;
    u.members.forEach((m, i) => {
      animatePerson(m, t, 7.5, p.phase + i * 1.7);
      if (m.userData.drummer) {
        m.userData.armL.rotation.x = -0.9 + Math.sin(t * 10 + i) * 0.55;
        m.userData.armR.rotation.x = -0.9 + Math.cos(t * 10 + i) * 0.55;
        m.userData.armLock = true;
      } else if (m.userData.dancer) {
        m.userData.armL.rotation.z = 2.5 + Math.sin(t * 6 + i * 2) * 0.5;
        m.userData.armR.rotation.z = -2.5 + Math.cos(t * 6 + i * 2) * 0.5;
        m.position.y = Math.abs(Math.sin(t * 6 + i * 1.3)) * 0.16;
        m.userData.armLock = true;
      }
    });
    const dz = p.z - player.z;
    if (Math.abs(dz) < 4.6 && Math.abs(p.x - player.x) < 2.1) crash(p.x);
  }
  for (const p of peds) {
    p.z += p.dir * p.speed * dt;
    if (p.scatter) {
      p.x += Math.sign(p.x || p.side) * dt * 3.4;
      p.scatter = Math.max(0, p.scatter - dt * 0.8);
    } else if (p.cross) {
      p.crossT += dt * 0.16;
      const f = Math.sin(p.crossT * Math.PI);
      p.x = p.side * (7.2 - f * 11.5);
      if (p.crossT > 1) { p.cross = false; p.x = -p.side * 7.2; p.side = -p.side; }
    }
    p.group.position.set(p.x, 0.18, -p.z);
    p.group.rotation.y = p.cross ? (p.side > 0 ? Math.PI / 2 : -Math.PI / 2)
                                  : (p.dir > 0 ? Math.PI : 0);
    animatePerson(p.group, t, p.scatter ? 13 : 8.5, p.phase);
    const dz = p.z - player.z;
    if (Math.abs(dz) < 1.25 && Math.abs(p.x - player.x) < 0.85) {
      p.scatter = 1;
      crash(p.x);
    }
  }

  // target reached?
  const tg = state.target, tdz = tg.z - player.z;
  if (Math.abs(tdz) < 5.5 && Math.abs(player.x - tg.side * 4.55) < 3.6) {
    completeTarget();
  } else if (tdz < -16) {
    // missed it: loop the target ahead so the game never soft-locks
    tg.z = player.z + 190;
    state.orderDist += 190;
    placeTargetVisuals();
    toast(tg.type === 'pickup' ? '🛺 Stall is up ahead!' : '🏠 House is up ahead!');
  }
  // marker animation
  const marker = tg.type === 'pickup' ? pickupMarker : houseMarker;
  marker.position.z = -tg.z;
  marker.userData.pin.position.y = 6.0 + Math.sin(t * 3.2) * 0.45;
  const pulse = 1 + Math.sin(t * 4.4) * 0.1;
  marker.userData.ring.scale.set(pulse, pulse, 1);
  marker.userData.beam.material.opacity = 0.12 + Math.sin(t * 4.4) * 0.05;
  if (tg.type === 'pickup') pickupStall.position.z = -tg.z;
  else {
    destHouse.position.z = -tg.z;
    customer.position.z = -tg.z;
    if (state.customerJump > 0) {
      customer.position.y = 0.18 + Math.abs(Math.sin(t * 11)) * 0.42;
      customer.userData.armL.rotation.z = 2.6;
      customer.userData.armR.rotation.z = -2.6;
      customer.userData.armLock = true;
    } else {
      customer.position.y = 0.18 + Math.sin(t * 2.4) * 0.03;
      customer.userData.armR.rotation.z = -2.4 + Math.sin(t * 7) * 0.55; // wave
      customer.userData.armL.rotation.z = 0.25;
      customer.userData.armLock = true;
    }
  }

  // hero animation
  const bounce = Math.sin(t * (7 + player.speed * 0.55)) * 0.028 *
                 clamp(player.speed / 14, 0.25, 1.25);
  hero.position.set(player.x, Math.abs(bounce), 0);
  hero.rotation.z = player.lean;
  hero.rotation.y = -state.steer * 0.16;
  hero.rotation.x = boosting ? -0.045 : Math.sin(t * 9) * 0.006;
  const squash = 1 + Math.sin(t * (7 + player.speed * 0.55)) * 0.012;
  hero.scale.set(1.14 * (2 - squash > 1.02 ? 1.02 : 2 - squash), 1.14 * squash, 1.14);
  hero.userData.wheels.forEach(w => w.rotation.x -= player.speed * dt / 0.37);
  const drv = hero.userData.driver;
  drv.rotation.z = -state.steer * 0.22;
  drv.position.y = 0.62 + Math.abs(bounce) * 0.8;
  (drv.userData.bandanaTails || []).forEach((tail, i) => {
    tail.rotation.x = 0.55 + player.speed * 0.022 + Math.sin(t * 13 + i * 2) * 0.3;
    tail.rotation.z = Math.sin(t * 11 + i * 3) * 0.35;
  });
  const flameOn = boosting;
  hero.userData.flame.visible = flameOn;
  hero.userData.flameCore.visible = flameOn;
  if (flameOn) {
    const fl = 0.85 + Math.sin(t * 47) * 0.3 + Math.random() * 0.22;
    hero.userData.flame.scale.set(0.46, 0.98 * fl, 0.46);
    hero.userData.flameCore.scale.set(0.27, 0.68 * fl, 0.27);
    // smoke + sparks from rocket
    for (let i = 0; i < 3; i++)
      spawnP(player.x + 0.52 + rand(-0.14, 0.14), 0.75, 1.55,
        rand(-0.7, 0.7), rand(-1.6, -0.4), rand(7, 12),
        rand(0.5, 0.95), pick([0xff8c1a, 0xffd23c, 0xf5f0e6]), 1.6, 0.4);
    // speed streaks
    for (let i = 0; i < 2; i++)
      spawnP(player.x + rand(-6.5, 6.5), rand(0.5, 4.5), rand(-34, -16),
        0, 0, player.speed + 26, 0.55, 0xffffff, 0, 0);
  }
  // exhaust puffs + food steam
  exhaustAcc += dt * (4 + player.speed * 0.5);
  while (exhaustAcc > 1) {
    exhaustAcc -= 1;
    spawnP(player.x - 0.55, 0.32, 1.42, rand(-0.3, 0.3), rand(0.5, 1.0),
      rand(2.5, 4.5), rand(0.55, 0.9), 0xe9e4da, 1.1, 0.5);
  }
  steamAcc += dt * 7;
  while (steamAcc > 1) {
    steamAcc -= 1;
    spawnP(player.x - 0.52 + rand(-0.12, 0.12), 1.95, 1.06,
      rand(-0.15, 0.15), rand(0.8, 1.25), rand(0.4, 1.0),
      rand(0.7, 1.1), 0xffffff, 0.7, 0.3);
  }
  // stall steam (nearby anchors only)
  for (const ap of animProps) {
    if (ap.kind !== 'steam') continue;
    ap.obj.getWorldPosition(_v);
    const dz = -_v.z;                       // metres ahead of player
    if (dz > -6 && dz < 95 && Math.random() < dt * 5) {
      spawnP(_v.x + ap.x * Math.cos(ap.obj.rotation.y), ap.y,
        _v.z + ap.z * Math.cos(ap.obj.rotation.y),
        rand(-0.12, 0.12), rand(0.7, 1.1), rand(-0.1, 0.3),
        rand(0.8, 1.3), 0xffffff, 0.65, 0.3);
    }
  }
  // horn rings
  for (const r of hornRings) {
    if (r.t > 1) continue;
    r.t += dt * 1.9;
    const s = 0.6 + r.t * 7.5;
    r.mesh.scale.set(s, s, 1);
    r.mesh.position.z -= dt * 17;
    r.mesh.material.opacity = Math.max(0, 0.85 * (1 - r.t));
  }
  // engine sound
  if (AC && engineGain) {
    const on = state.mode === 'play' && !save.muted;
    engineGain.gain.value = on ? 0.028 + player.speed * 0.0016 : 0;
    engineOsc.frequency.value = 52 + player.speed * 4.6 + (boosting ? 42 : 0);
  }
  updateHUD();
}
let lastTimerText = '', lastCashText = '';
function updateHUD() {
  const secs = Math.max(0, Math.ceil(state.timer));
  const tt = String((secs / 60) | 0).padStart(2, '0') + ':' +
             String(secs % 60).padStart(2, '0');
  if (tt !== lastTimerText) { lastTimerText = tt; $('timer-text').textContent = tt; }
  const ct = '₹' + save.cash;
  if (ct !== lastCashText) { lastCashText = ct; $('cash-text').textContent = ct; }
  const segs = $('heatsegs').children;
  const lit = state.phase === 'pickup' ? 5 : Math.ceil(state.heat / 20);
  for (let i = 0; i < 5; i++) {
    segs[i].className = i < lit
      ? (state.heat > 55 ? 'on' : state.heat > 28 ? 'warm' : 'cold') : '';
  }
  $('boostfill').style.width = clamp(state.boost / boostCap() * 100, 0, 100) + '%';
  drawMinimap();
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.t += 0.016;
    p.el.style.top = (42 - p.t * 13) + '%';
    p.el.style.opacity = Math.max(0, 1 - p.t / 1.25);
    if (p.t > 1.25) { p.el.remove(); popups.splice(i, 1); }
  }
}

// ---------- World presentation (segments, camera, props) ----------
function present(dt) {
  const t = state.time;
  worldGroup.position.z = player.z;
  for (const seg of segments) {
    let segZ = seg.userData.index * SEG_LEN - 10;
    while (segZ < player.z - 32) {
      seg.userData.index += SEG_COUNT;
      segZ += SEG_COUNT * SEG_LEN;
    }
    seg.position.z = -segZ;
  }
  if (nextArchZ < player.z - 40) nextArchZ += 480;
  archway.position.z = -nextArchZ;
  // skyline + clouds + birds drift
  skyline.position.x = -player.x * 1.6;
  for (const c of clouds) {
    c.position.x += dt * 0.55;
    if (c.position.x > 220) c.position.x = -220;
  }
  for (const b of birds) {
    b.position.x += dt * b.userData.sp;
    b.position.y += Math.sin(t * 6 + b.userData.ph) * dt * 1.4;
    b.children[0].rotation.z = 0.5 + Math.sin(t * 13 + b.userData.ph) * 0.55;
    b.children[1].rotation.z = -0.5 - Math.sin(t * 13 + b.userData.ph) * 0.55;
    if (b.position.x > 110) b.position.x = -110;
  }
  // animated props near the camera
  for (const ap of animProps) {
    if (ap.kind === 'steam') continue;
    ap.obj.getWorldPosition(_v);
    if (_v.z < -150 || _v.z > 26) continue;
    if (ap.kind === 'monkey') {
      ap.obj.position.y = 3.22 + Math.abs(Math.sin(t * 5.4 + ap.phase)) * 0.17;
      ap.obj.userData.armL.rotation.z = 0.7 + Math.sin(t * 8.5 + ap.phase) * 0.75;
      ap.obj.userData.head.rotation.z = Math.sin(t * 3.1 + ap.phase) * 0.16;
      ap.obj.userData.tail.rotation.y = Math.sin(t * 4.2 + ap.phase) * 0.5;
    } else if (ap.kind === 'vendor') {
      ap.obj.userData.armR.rotation.x = -0.9 + Math.sin(t * 3.6 + ap.phase) * 0.42;
      ap.obj.position.y = 0.15 + Math.abs(Math.sin(t * 3.6 + ap.phase)) * 0.045;
    } else if (ap.kind === 'bunting') {
      ap.obj.visible = _v.z < -21;
      ap.obj.rotation.x = Math.sin(t * 2.6 + ap.phase) * 0.035;
      ap.obj.position.y = Math.sin(t * 3.4 + ap.phase) * 0.07;
    }
  }
  updateParticles(dt);
  // chase camera with lag, sway, boost FOV, crash shake
  const boosting = state.boosting && state.boost > 0 && state.mode === 'play';
  const camX = player.x * 0.58 + Math.sin(t * 0.7) * 0.05;
  const shakeAmp = state.shake * 0.32;
  camera.position.set(
    camX + (Math.random() - 0.5) * shakeAmp,
    4.85 + Math.sin(t * 8.5) * 0.035 * clamp(player.speed / 16, 0, 1.4) +
      (Math.random() - 0.5) * shakeAmp,
    11.3 - clamp(player.speed, 0, 42) * 0.028);
  camera.lookAt(player.x * 0.82, 2.0, -19);
  const targetFov = boosting ? 67 : 58;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = lerp(camera.fov, targetFov, dt * 5.5);
    camera.updateProjectionMatrix();
  }
  if (state.mode === 'home') {
    // gentle idle street behind home overlay edges
    hero.position.set(-1.6, 0, 0);
    hero.rotation.y = Math.sin(t * 0.4) * 0.05;
    camera.position.set(-0.9, 4.85, 11.3);
    camera.lookAt(-1.3, 2.0, -19);
  }
}

// ---------- Input ----------
let wheelDrag = null;
function bindInput() {
  const wheel = $('wheel'), inner = $('wheel-inner');
  const setWheelVisual = () =>
    inner.style.transform = `rotate(${state.steer * 115}deg)`;
  const setSteerFromEvent = e => {
    const r = wheel.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    state.steer = clamp(dx / (r.width * 0.42), -1, 1);
    setWheelVisual();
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
      wheelDrag = null; state.steer = 0; setWheelVisual();
    }
  };
  wheel.addEventListener('pointerup', endWheel);
  wheel.addEventListener('pointercancel', endWheel);
  let roadDrag = null;
  canvas.addEventListener('pointerdown', e => {
    initAudio();
    roadDrag = { id: e.pointerId, x: e.clientX };
  });
  canvas.addEventListener('pointermove', e => {
    if (roadDrag && roadDrag.id === e.pointerId) {
      state.steer = clamp((e.clientX - roadDrag.x) / 85, -1, 1);
      setWheelVisual();
    }
  });
  const endRoad = e => {
    if (roadDrag && roadDrag.id === e.pointerId) {
      roadDrag = null; state.steer = 0; setWheelVisual();
    }
  };
  canvas.addEventListener('pointerup', endRoad);
  canvas.addEventListener('pointercancel', endRoad);

  $('btn-horn').addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio(); honk();
  });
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
    if (engineGain) engineGain.gain.value = 0;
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
      setWheelVisual();
    } else if (!wheelDrag && !roadDrag) {
      state.steer = 0; setWheelVisual();
    }
    state.boosting = keys.has('shift') || keys.has('w') || keys.has('arrowup');
  };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(k)) e.preventDefault();
    if (k === ' ') { if (!e.repeat) { initAudio(); honk(); } return; }
    if ((k === 'shift' || k === 'w') && !state.boosting && state.boost > 4) sfx.boost();
    keys.add(k); applyKeys();
  });
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); applyKeys(); });
  addEventListener('blur', () => { keys.clear(); applyKeys(); });
}

// ---------- Layout: vertical everywhere, fits screen ----------
const VIEW_W = 390, VIEW_H = 844;
let playRect = { x: 0, y: 0, w: 390, h: 844 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  const w = Math.round(VIEW_W * scale), h = Math.round(VIEW_H * scale);
  playRect = { x: Math.round((innerWidth - w) / 2),
               y: Math.round((innerHeight - h) / 2), w, h };
  const hud = $('hud');
  hud.style.left = playRect.x + 'px';
  hud.style.top = playRect.y + 'px';
  hud.style.width = w + 'px';
  hud.style.height = h + 'px';
  const frame = $('frame');
  if (frame) {
    frame.style.left = playRect.x + 'px';
    frame.style.top = playRect.y + 'px';
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    frame.style.display = (w < innerWidth - 4) ? 'block' : 'none';
  }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  layoutHomeButtons();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 60));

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
  player.x = -1.6; player.z = 0; player.speed = 0; player.lean = 0;
  state.steer = 0; state.boosting = false;
  for (const arr of [vehicles, cows, processions, peds]) {
    arr.forEach(e => worldGroup.remove(e.group));
    arr.length = 0;
  }
  particles.length = 0;
  segments.forEach((seg, i) => seg.userData.index = i);
  spawnZ = 42; nextCowZ = 200; nextProcZ = 620; nextArchZ = 250;
  state.boost = boostCap();
  state.deliveriesThisRun = 0;
  newOrder(true);
  updateCash();
  toast('🍛 Pick up the order at the stall!');
  sfx.pop();
}

// ---------- Main loop ----------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.5, (now - lastT) / 1000);
  lastT = now;
  fpsCount++; fpsTime += dt;
  if (fpsTime >= 1) { headlessFps = fpsCount / fpsTime; fpsCount = 0; fpsTime = 0; }
  if (state.mode === 'play') {
    // substep so low-fps devices still run in real time, physics stable
    const steps = Math.max(1, Math.ceil(dt / 0.05));
    for (let i = 0; i < steps; i++) update(dt / steps);
  } else state.time += dt;
  if (state.mode === 'home') return;   // home art covers screen; save GPU
  present(dt);
  const dpr = renderer.getPixelRatio();
  renderer.setScissorTest(false);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true);
  renderer.setScissorTest(true);
  renderer.setViewport(playRect.x, innerHeight - playRect.y - playRect.h,
                       playRect.w, playRect.h);
  renderer.setScissor(playRect.x, innerHeight - playRect.y - playRect.h,
                      playRect.w, playRect.h);
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
}

(function boot() {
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
  updateCash();
  newOrder(true);
  spawnAhead();
  let p = 0;
  const loadTick = setInterval(() => {
    p = Math.min(100, p + 34);
    $('loadfill').style.width = p + '%';
    if (p >= 100) {
      clearInterval(loadTick);
      $('loading').style.display = 'none';
      $('home').style.display = 'block';
      layoutHomeButtons();
    }
  }, 90);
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
  warpToTarget: back => {
    player.z = state.target.z - (back || 60);
    spawnZ = Math.max(spawnZ, player.z + 70);
    placeTargetVisuals();
  },
  fps: () => Math.round(headlessFps),
  debugSpawn: kind => {
    if (kind === 'cow') spawnCow(player.z + 34);
    else if (kind === 'procession') spawnProcession(player.z + 52);
    else if (kind === 'traffic') { spawnVehicle(player.z + 30); spawnVehicle(player.z + 48); }
  },
  debugEntities: () => ({
    cows: cows.map(c => {
      const v = new THREE.Vector3(); c.group.getWorldPosition(v);
      return [c.x, Math.round(c.z), Math.round(v.x), Math.round(v.z), c.group.visible];
    }),
    processions: processions.map(p => {
      const v = new THREE.Vector3(); p.group.getWorldPosition(v);
      return [p.x, Math.round(p.z), Math.round(v.x), Math.round(v.z), p.group.visible, p.group.children.length];
    }),
    vehicles: vehicles.map(v => [v.kind, v.x, Math.round(v.z)]),
    peds: peds.length,
  }),
  debugTarget: () => {
    const m = state.target.type === 'pickup' ? pickupMarker : houseMarker;
    const v = new THREE.Vector3(); m.getWorldPosition(v);
    return { visible: m.visible, pos: [v.x, v.y, v.z], pinVisible: m.userData.pin.visible };
  },
  drawCalls: () => renderer.info.render.calls,
  scene,
  stats: () => ({ calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles, fps: Math.round(headlessFps) }),
  snapshot: () => ({ mode: state.mode, phase: state.phase, cash: save.cash,
    deliveries: save.deliveries, heat: Math.round(state.heat),
    timer: Math.round(state.timer), speed: +player.speed.toFixed(1),
    x: +player.x.toFixed(2), z: Math.round(player.z),
    targetDz: Math.round(state.target.z - player.z),
    boost: Math.round(state.boost), up: { ...save.up } }),
};
