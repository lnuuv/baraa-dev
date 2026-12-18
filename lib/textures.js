// Procedural textures, drawn once on a canvas. Client only.
import * as THREE from "three";
import { random } from "./city";

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function tex(c, { srgb = true, aniso = 4, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Dressed limestone: staggered blocks, mortar joints, speckle and rain streaks. Tileable. */
export function makeStoneTextures(aniso = 4) {
  const S = 512;
  const COURSES = 8;
  const rand = random(4242);
  const [cc, c] = canvas(S, S);
  const [bc, b] = canvas(S, S);
  c.fillStyle = "#b9ab94";
  c.fillRect(0, 0, S, S);
  b.fillStyle = "#2a2a2a";
  b.fillRect(0, 0, S, S);

  const ch = S / COURSES;
  for (let j = 0; j < COURSES; j++) {
    const weights = Array.from({ length: 4 }, () => 0.7 + rand() * 0.7);
    const sum = weights.reduce((a, v) => a + v, 0);
    let x = rand() * S;
    for (const wt of weights) {
      const bw = (wt / sum) * S;
      const shade = (rand() - 0.5) * 22;
      for (const dx of [0, -S]) {
        c.fillStyle = `rgb(${236 + shade}, ${227 + shade}, ${206 + shade})`;
        c.fillRect(x + dx + 2, j * ch + 2, bw - 3, ch - 3);
        b.fillStyle = `rgb(${196 + shade * 1.4}, ${196 + shade * 1.4}, ${196 + shade * 1.4})`;
        b.fillRect(x + dx + 2.5, j * ch + 2.5, bw - 4, ch - 4);
        // each block gets a soft light-to-dark gradient, like a chiselled face
        const g = c.createLinearGradient(0, j * ch, 0, (j + 1) * ch);
        g.addColorStop(0, "rgba(255,255,255,.10)");
        g.addColorStop(1, "rgba(60,40,20,.10)");
        c.fillStyle = g;
        c.fillRect(x + dx + 2, j * ch + 2, bw - 3, ch - 3);
      }
      x = (x + bw) % S;
    }
  }
  // rain streaks and soot under ledges
  for (let i = 0; i < 26; i++) {
    const sx = rand() * S;
    const sy = rand() * S;
    const len = 60 + rand() * 150;
    const g = c.createLinearGradient(0, sy, 0, sy + len);
    g.addColorStop(0, `rgba(70,55,40,${0.05 + rand() * 0.09})`);
    g.addColorStop(1, "rgba(70,55,40,0)");
    c.fillStyle = g;
    c.fillRect(sx, sy, 5 + rand() * 12, len);
  }
  // fine pitting
  for (let i = 0; i < 9000; i++) {
    const v = rand();
    c.fillStyle = v < 0.5 ? "rgba(90,70,50,.10)" : "rgba(255,255,255,.12)";
    c.fillRect(rand() * S, rand() * S, 1 + rand() * 1.6, 1 + rand() * 1.6);
    b.fillStyle = v < 0.5 ? "rgba(0,0,0,.25)" : "rgba(255,255,255,.18)";
    b.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }
  return { map: tex(cc, { aniso }), bump: tex(bc, { srgb: false, aniso }) };
}

/** Window glass: warm curtain glow with glazing bars. Tinted per house through colour. */
export function makeGlassTexture() {
  const [c, x] = canvas(128, 192);
  const g = x.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.6, "#e8e8e8");
  g.addColorStop(1, "#b0b0b0");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 192);
  // curtain folds
  for (let i = 0; i < 6; i++) {
    x.fillStyle = "rgba(0,0,0,.07)";
    x.fillRect(8 + i * 20, 0, 6, 192);
  }
  x.fillStyle = "#2b2b2b";
  x.fillRect(61, 0, 6, 192); // centre bar
  x.fillRect(0, 56, 128, 6); // transom, just below the arch
  x.fillRect(0, 118, 128, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Shop sign / roof sign. Draws immediately, then again once the fonts have arrived. */
export function makeSignTexture({ text, bg, fg, font, rtl = false, w = 512, h = 112, border }) {
  const [c, x] = canvas(w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const draw = () => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    if (border) {
      x.strokeStyle = border;
      x.lineWidth = 4;
      x.strokeRect(6, 6, w - 12, h - 12);
    }
    x.fillStyle = fg;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.direction = rtl ? "rtl" : "ltr";
    x.font = font;
    x.fillText(text, w / 2, h / 2 + 4);
    t.needsUpdate = true;
  };
  draw();
  if (document.fonts?.load) document.fonts.load(font, text).then(draw).catch(() => {});
  return t;
}

/** Asphalt with pavements either side and a dashed centre line. */
export function makeRoadTexture(aniso = 4) {
  const rand = random(9);
  const [c, x] = canvas(256, 128);
  x.fillStyle = "#3b364a";
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#8d86a0"; // pavements
  x.fillRect(0, 0, 256, 26);
  x.fillRect(0, 108, 256, 20);
  x.fillStyle = "#2a2638"; // kerbs
  x.fillRect(0, 26, 256, 4);
  x.fillRect(0, 104, 256, 4);
  x.fillStyle = "rgba(240,226,190,.8)";
  for (let i = 0; i < 4; i++) x.fillRect(i * 64 + 8, 64, 34, 4);
  for (let i = 0; i < 2500; i++) {
    x.fillStyle = rand() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.12)";
    x.fillRect(rand() * 256, rand() * 128, 1.5, 1.5);
  }
  return tex(c, { aniso });
}

/** Soft round glow for street lamps and lit windows. */
export function makeGlowTexture() {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
