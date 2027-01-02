let ctx, on = true, ready = false;
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { ready = true; }, { once: true, capture: true }); // browsers only allow sound after a tap or key
export const setSound = v => { on = v; };
function ac() { if (!on || !ready) return null; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } }
function click(f, vol, when = 0) {
  const c = ac(); if (!c) return; const t = c.currentTime + when, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.006));
  const bp = c.createBiquadFilter(), g = c.createGain(); n.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3.2; g.gain.value = vol * 2.4; n.connect(bp).connect(g).connect(c.destination); n.start(t);
  const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * 0.52; og.gain.setValueAtTime(vol * 0.22, t); og.gain.exponentialRampToValueAtTime(0.0004, t + 0.06); o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.07);
}
function note(f, t0, d, v) { const c = ac(); if (!c) return; const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d); }
export const sfx = {
  discard: () => { click(2300, 0.5); click(3000, 0.2, 0.045); }, draw: () => click(3100, 0.22), select: () => click(3600, 0.12),
  pass: () => { for (let i = 0; i < 3; i++) click(2600 + i * 250, 0.25, i * 0.07); },
  deal: () => { for (let i = 0; i < 16; i++) click(2000 + Math.random() * 1600, 0.2, i * 0.055 + Math.random() * 0.02); },
  call: () => { note(659, 0, 0.3, 0.1); note(880, 0.09, 0.35, 0.1); }, win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.1, 0.7, 0.11)), lose: () => { note(440, 0, 0.35, 0.08); note(349, 0.16, 0.5, 0.08); },
};
export function speak(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.1; speechSynthesis.speak(u); } catch {} }
