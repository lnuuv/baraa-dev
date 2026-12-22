/**
 * Signage drawn with the site's own web fonts onto canvas textures: the halo-lit name on the
 * glass wall, shop and agency signs, the construction banner. Canvas text shapes Arabic
 * correctly, so Arabic signs need no special handling.
 */
import * as THREE from "three";

export const FONT = {
  display: '"Bricolage Grotesque Variable", "IBM Plex Sans Arabic", sans-serif',
  sans: '"Instrument Sans Variable", "IBM Plex Sans Arabic", sans-serif',
  kufi: '"IBM Plex Sans Arabic", sans-serif',
  arabic: '"IBM Plex Sans Arabic", sans-serif',
  mono: '"JetBrains Mono Variable", ui-monospace, monospace',
};

type Ctx = CanvasRenderingContext2D;

export interface Line {
  text: string;
  font: string;
  /** Size as a fraction of the canvas height. */
  size: number;
  /** Baseline position as a fraction of the canvas height. */
  y: number;
  align?: CanvasTextAlign;
  /** Horizontal anchor as a fraction of the canvas width. */
  x?: number;
  weight?: number;
  tracking?: string;
  stretch?: CanvasFontStretch;
  color?: string;
  dir?: CanvasDirection;
}

function draw(ctx: Ctx, w: number, h: number, lines: Line[], color: string) {
  for (const l of lines) {
    ctx.save();
    ctx.direction = l.dir ?? "ltr";
    ctx.font = `${l.weight ?? 700} ${Math.round(l.size * h)}px ${l.font}`;
    ctx.letterSpacing = l.tracking ?? "0px";
    ctx.fontStretch = l.stretch ?? "normal";
    ctx.textAlign = l.align ?? "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = l.color ?? color;
    ctx.fillText(l.text, (l.x ?? 0.5) * w, l.y * h);
    ctx.restore();
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d") as Ctx] as const;
}

function finish(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Sharp letter mask (white on transparent) and a soft glow version of the same lines. */
export function letterTextures(lines: Line[], w = 2048, h = 512, blur = 0.035) {
  const [c1, x1] = canvas(w, h);
  draw(x1, w, h, lines, "#ffffff");
  // the halo: the letters' shadow only (drawn off-canvas, shadow offset back in), wide then tight.
  // shadowBlur works in every browser, unlike ctx.filter.
  const [c2, x2] = canvas(w, h);
  x2.shadowColor = "#ffffff";
  x2.shadowOffsetX = w * 2;
  for (const [radius, alpha] of [
    [blur * h, 1],
    [blur * h * 0.38, 0.9],
    [blur * h * 0.12, 0.75],
  ] as const) {
    x2.shadowBlur = radius;
    x2.globalAlpha = alpha;
    x2.drawImage(c1, -w * 2, 0);
  }
  return { mask: finish(c1), glow: finish(c2) };
}

/** A flat sign: background colour and coloured text. */
export function signTexture(lines: Line[], { w = 1024, h = 256, bg = "transparent", color = "#ffffff" } = {}) {
  const [c, x] = canvas(w, h);
  if (bg !== "transparent") {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
  }
  draw(x, w, h, lines, color);
  return finish(c);
}

/** Printed, slightly worn lettering (the construction banner). */
export function stencilTexture(lines: Line[], { w = 1024, h = 512, color = "#1b1a17", bg = "transparent" } = {}) {
  const [c, x] = canvas(w, h);
  draw(x, w, h, lines, color);
  // wear: knock random specks out of the paint
  x.globalCompositeOperation = "destination-out";
  let s = 1234;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    x.globalAlpha = 0.2 + r() * 0.6;
    x.beginPath();
    x.arc(r() * w, r() * h, 0.6 + r() * 2.4, 0, Math.PI * 2);
    x.fill();
  }
  if (bg !== "transparent") {
    // the cloth or board behind the paint
    x.globalCompositeOperation = "destination-over";
    x.globalAlpha = 1;
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
  }
  return finish(c);
}
