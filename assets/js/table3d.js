// 3D table: every tile is one instance, and sync() moves each tile to where the game state says it is.
import * as THREE from './vendor/three.min.js';
import { TILES } from './rules.js';
const { RoundedBoxGeometry, RoomEnvironment, mergeGeometries } = THREE;

const TW = 1, TH = 1.34, TD = 0.72, N = 152;
export const MATS = {
  peacock: { a: '#0b5c61', b: '#053a40', line: '#e9b55a' },
  plum: { a: '#5f2149', b: '#3a1030', line: '#f0b7c4' },
  navy: { a: '#1c3f7a', b: '#0e2149', line: '#f2c66d' },
  jade: { a: '#1f6b43', b: '#0e4229', line: '#f4dca0' },
};

function matTexture(m) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * 0.72);
  r.addColorStop(0, m.a); r.addColorStop(1, m.b); g.fillStyle = r; g.fillRect(0, 0, S, S);
  // overlapping scallops, like a printed silk mat
  g.globalAlpha = 0.085; g.strokeStyle = m.line; g.lineWidth = 2;
  for (let y = 0, row = 0; y < S + 40; y += 16, row++) for (let x = (row % 2) * 32; x < S + 64; x += 64)
    for (const q of [30, 21, 12]) { g.beginPath(); g.arc(x, y + 20, q, Math.PI, 0); g.stroke(); }
  g.globalAlpha = 0.05; for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.random() * S, Math.random() * S, 1.6, 1.6); }
  g.globalAlpha = 0.9; g.strokeStyle = m.line;
  g.lineWidth = 5; g.strokeRect(22, 22, S - 44, S - 44); g.lineWidth = 2; g.strokeRect(34, 34, S - 68, S - 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#6a3a1e'; g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 150; i++) { const y = Math.random() * 128, a = Math.random() * 5, f = 0.004 + Math.random() * 0.006; g.strokeStyle = `rgba(${Math.random() < 0.6 ? '38,16,6' : '176,108,60'},${0.08 + Math.random() * 0.2})`; g.lineWidth = 0.6 + Math.random() * 2; g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x * f + i) * a); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

export class Table3D {
  constructor(el, atlasUrl, opts = {}) {
    this.el = el; this.opts = { mat: 'peacock', ...opts };
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.75 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.domElement.setAttribute('aria-hidden', 'true'); el.prepend(r.domElement);
    const s = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.42;
    this.cam = new THREE.PerspectiveCamera(28, 1, 1, 200);
    const sun = this.sun = new THREE.DirectionalLight('#fff3dc', 2.3); sun.position.set(-11, 26, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 5, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
    s.add(sun, new THREE.HemisphereLight('#e8f4ff', '#3b2a1c', 0.55));
    // tiles
    const face = tint(new RoundedBoxGeometry(TW, 0.5, TH, 4, 0.085), '#fbf3df').translate(0, TD / 2 - 0.25, 0);
    const back = tint(new RoundedBoxGeometry(TW, 0.34, TH, 4, 0.085), '#c98528').translate(0, -TD / 2 + 0.17, 0);
    const body = this.body = new THREE.InstancedMesh(mergeGeometries([face, back]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }), N);
    body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    const pg = new THREE.PlaneGeometry(TW * 0.92, TH * 0.93).rotateX(-Math.PI / 2).translate(0, TD / 2 + 0.004, 0);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 6);
    const off = new Float32Array(N * 2); TILES.forEach((t, i) => { off[i * 2] = (t.art % 8) / 8; off[i * 2 + 1] = 1 - (Math.floor(t.art / 8) + 1) / 6; });
    pg.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2));
    const tex = new THREE.TextureLoader().load(atlasUrl, () => this.draw()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = r.capabilities.getMaxAnisotropy();
    const fm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
    fm.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec2 aOff;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv += aOff;'); };
    const faces = this.faces = new THREE.InstancedMesh(pg, fm, N); faces.frustumCulled = false; faces.receiveShadow = true; faces.renderOrder = 2;
    s.add(body, faces);
    // glow under the last discard
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glowTex(), transparent: true, depthWrite: false, toneMapped: false })); this.glow.visible = false; s.add(this.glow);
    this.tableGroup = new THREE.Group(); s.add(this.tableGroup); this.wood = woodTexture();
    this.cur = TILES.map(() => ({ p: new THREE.Vector3(0, -5, 0), q: new THREE.Quaternion(), s: 0.0001 }));
    this.tw = new Map(); this.state = null; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onlost && this.onlost(); });
  }
  glowTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d'); g.filter = 'blur(9px)'; g.fillStyle = '#ffd879'; g.beginPath(); g.roundRect(22, 22, 84, 116, 14); g.fill(); return new THREE.CanvasTexture(c); }
  buildTable() {
    const L = this.L, g = this.tableGroup; g.clear();
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(L.hw * 2, L.z1 - L.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.matTex || (this.matTex = matTexture(MATS[this.opts.mat])), roughness: 0.92 }));
    mat.position.set(0, 0, (L.z0 + L.z1) / 2); mat.receiveShadow = true; g.add(mat);
    const wm = new THREE.MeshPhysicalMaterial({ map: this.wood, roughness: 0.42, clearcoat: 0.5 }), R = 0.9, h = 1.1;
    const bar = (w, x, z, ry) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, R, 4, 0.22), wm); b.position.set(x, 0.02, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); };
    const mid = (L.z0 + L.z1) / 2, len = L.z1 - L.z0;
    bar(L.hw * 2 + R * 2, 0, L.z0 - R / 2, 0); bar(L.hw * 2 + R * 2, 0, L.z1 + R / 2, 0); bar(len, -L.hw - R / 2, mid, Math.PI / 2); bar(len, L.hw + R / 2, mid, Math.PI / 2);
  }
  setMat(name) { this.opts.mat = name; this.matTex?.dispose(); this.matTex = null; this.buildTable(); this.draw(); }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; const tall = w / h < 1;
    this.L = tall
      ? { tall, walls: false, cols: 9, ds: 1.32, hw: 9.2, z0: -12.6, z1: 12, side: 7.9, far: 11.7, near: 10.9, cz: 0.1, elev: 66 }
      : { tall, walls: true, cols: 12, ds: 1.33, hw: 15.9, z0: -15.9, z1: 14, side: 12.7, far: 12.7, near: 12.7, cz: 0, rack: 14.6, elev: 57 };
    this.r.setSize(w, h); this.cam.aspect = w / h; this.fit(); this.buildTable();
    if (this.state) this.sync(this.state, { instant: true, reveal: this.reveal }); else this.draw();
    this.onlayout && this.onlayout();
  }
  fit() {
    const L = this.L, e = THREE.MathUtils.degToRad(L.elev), dir = new THREE.Vector3(0, Math.sin(e), Math.cos(e));
    const pts = []; for (const x of [-1, 1]) for (const z of [L.z0 - 0.9, L.z1 + 0.6]) pts.push(new THREE.Vector3(x * (L.hw + 0.9), 0.6, z));
    let lo = 10, hi = 150, tz = 0; const v = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2; let m = 0, y0, y1;
      for (let k = 0; k < 6; k++) {
        this.cam.position.set(0, 0, tz).addScaledVector(dir, d); this.cam.lookAt(0, 0, tz); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
        y0 = 9; y1 = -9; m = 0; for (const p of pts) { v.copy(p).project(this.cam); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); m = Math.max(m, Math.abs(v.x)); }
        tz -= (y0 + y1) / 2 * d * 0.25;
      }
      if (Math.max(m, (y1 - y0) / 2) > 0.99) lo = d; else hi = d;
    }
  }
  // local = pose for the player at the bottom; the other seats are rotations of it
  place(seat, x, y, z, rx, scale = 1, dist = null) {
    const ry = seat * Math.PI / 2, p = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)));
    return { p, q, s: scale };
  }
  poses(st, reveal) {
    const L = this.L, out = new Array(N), up = TD / 2 + 0.01;
    // walls
    const start = N - st.wall.length;
    st.wall.forEach((id, j) => {
      const i = start + j, stack = (Math.floor(i / 2) + (st.brk || 0)) % 76, top = i % 2 === 0;
      if (!L.walls) { out[id] = { p: new THREE.Vector3(0, -3, L.z0), q: new THREE.Quaternion(), s: 0.0001 }; return; }
      const side = [0, 3, 2, 1][Math.floor(stack / 19)], k = stack % 19;
      const o = this.place(side, 9 - k, up + (top ? TD : 0), 10.75, 0, 0.985);
      o.q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI))); out[id] = o;
    });
    // discards
    const cx = TW * L.ds * 1.035, cz = TH * L.ds * 1.035, rows = L.tall ? 11 : 9;
    st.discards.forEach((d, i) => {
      const c = i % L.cols, r = Math.floor(i / L.cols), j = ((d.id * 37) % 11 - 5) / 5;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, j * 0.03, 0));
      out[d.id] = { p: new THREE.Vector3((c - (L.cols - 1) / 2) * cx, up * L.ds, (r - (rows - 1) / 2) * cz + L.cz), q, s: L.ds };
    });
    for (const p of st.players) {
      const s = p.seat, dist = s === 0 ? L.near : s === 2 ? L.far : L.side, es = L.tall ? 1.05 : 1.12;
      const maxW = (s % 2 === 0 ? L.hw * 2 - 1 : (L.tall ? 20 : 23));
      const show = reveal && (reveal === true || reveal === s + 1 || reveal.includes?.(s));
      const ids = []; p.melds.forEach((m, mi) => { if (mi) ids.push(null); m.tiles.forEach(t => ids.push(t)); });
      if (show && (s !== 0 || reveal !== false)) { if (ids.length) ids.push(null); p.hand.forEach(t => ids.push(t)); }
      const units = ids.reduce((a, t) => a + (t === null ? 0.45 : 1.02), 0), sc = Math.min(es, maxW / Math.max(units, 1)); let x = -units * sc / 2;
      for (const t of ids) { if (t === null) { x += 0.45 * sc; continue; } out[t] = this.place(s, x + 0.51 * sc, up * sc, dist, 0, sc); x += 1.02 * sc; }
      if (!show) p.hand.forEach((t, i) => {
        if (s === 0) { out[t] = { p: new THREE.Vector3((i - p.hand.length / 2) * 1.2, 2, L.z1 + 4), q: new THREE.Quaternion(), s: 0.0001 }; return; }
        if (!L.walls) { out[t] = this.place(s, 0, -2, (s === 2 ? 12.8 : 9.4), 0, 0.0001); return; }
        out[t] = this.place(s, (i - (p.hand.length - 1) / 2) * 1.02, TH / 2 + 0.02, L.rack, Math.PI / 2 - 0.16, 1);
      });
    }
    return out;
  }
  sync(st, { instant = false, reveal = null, dur = 380, stagger = 0 } = {}) {
    this.state = st; this.reveal = reveal;
    if (!this.L) return;
    const t = this.poses(st, reveal), now = performance.now(); let n = 0;
    for (let i = 0; i < N; i++) {
      const to = t[i], c = this.cur[i]; if (!to) continue;
      if (instant || this.reduced) { c.p.copy(to.p); c.q.copy(to.q); c.s = to.s; this.tw.delete(i); continue; }
      const old = this.tw.get(i), ref = old ? old.to : c;
      if (ref.p.distanceToSquared(to.p) < 1e-5 && Math.abs(ref.s - to.s) < 1e-3 && ref.q.angleTo(to.q) < 1e-3) continue;
      const far = c.p.distanceTo(to.p);
      this.tw.set(i, { fp: c.p.clone(), fq: c.q.clone(), fs: c.s, to, t0: now + n * stagger, d: dur * (far < 2.5 ? 0.6 : 1), h: Math.min(3.2, far * 0.22) }); if (stagger) n++;
    }
    const last = st.lastDiscard; this.glowId = last != null && st.discards.length && st.discards.at(-1).id === last ? last : null;
    this.draw();
  }
  draw() { if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(performance.now())); }
  frame(now) {
    this.raf = 0;
    for (const [i, a] of this.tw) {
      let k = (now - a.t0) / a.d; if (k < 0) continue; const c = this.cur[i];
      if (k >= 1) { c.p.copy(a.to.p); c.q.copy(a.to.q); c.s = a.to.s; this.tw.delete(i); continue; }
      k = 1 - Math.pow(1 - k, 3); c.p.lerpVectors(a.fp, a.to.p, k); c.p.y += Math.sin(k * Math.PI) * a.h; c.q.slerpQuaternions(a.fq, a.to.q, k); c.s = a.fs + (a.to.s - a.fs) * k;
    }
    const m = this._m || (this._m = new THREE.Matrix4()), sv = this._s || (this._s = new THREE.Vector3());
    for (let i = 0; i < N; i++) { const c = this.cur[i]; m.compose(c.p, c.q, sv.setScalar(c.s)); this.body.setMatrixAt(i, m); this.faces.setMatrixAt(i, m); }
    this.body.instanceMatrix.needsUpdate = this.faces.instanceMatrix.needsUpdate = true;
    if (this.glowId != null) { const c = this.cur[this.glowId]; this.glow.visible = true; this.glow.position.set(c.p.x, 0.05, c.p.z); this.glow.scale.set(c.s * 1.62, 1, c.s * 2.0); } else this.glow.visible = false;
    this.r.render(this.scene, this.cam);
    if (this.tw.size) this.draw();
  }
  // where to put a name label on screen
  anchor(seat) {
    const L = this.L, v = [null, [L.hw + 0.4, 1.8, L.tall ? 9.3 : 0], [L.tall ? -L.hw : 7.6, 1, L.z0 + (L.tall ? 0 : 1.2)], [-L.hw - 0.4, 1.8, L.tall ? 9.3 : 0]][seat]; if (!v) return null;
    const p = new THREE.Vector3(...v).project(this.cam); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h };
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); this.r.dispose(); this.r.domElement.remove(); }
}
