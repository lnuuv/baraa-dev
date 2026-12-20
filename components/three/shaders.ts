/**
 * One vertex shader moves every light between the six formations.
 *
 * uScene is a float (0–5). Each particle has its own delay (aMeta.x), so a morph ripples
 * across the sheet instead of snapping, and a curl-like turbulence lifts particles while
 * they are travelling. Scene-specific behaviour (lit floors, the door swinging, the lamp
 * glowing) is applied to that formation's position before the blend.
 *
 * The same program is drawn twice. The plain pass draws the crisp lights. A second pass,
 * compiled with `HALO`, draws only the brightest lights again as large soft sprites: a glow
 * around every lit window and, for the very brightest, a thin horizontal flare like the
 * streak an anamorphic lens leaves behind a street lamp. Both passes add up on screen.
 */
export const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uScene;
  uniform float uIgnite;
  uniform float uDim;
  uniform float uFocus;
  uniform float uFloor;
  uniform float uOpen;
  uniform float uGlow;
  uniform float uHover;
  uniform float uMirror;
  uniform float uFit;
  uniform float uSpread;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uCalm;
  uniform float uVelocity;
  uniform float uMute;
  uniform vec3 uPointer;
  uniform float uPointerStrength;
  uniform float uLampY;

  attribute vec4 aP0;
  attribute vec4 aP1;
  attribute vec4 aP2;
  attribute vec4 aP3;
  attribute vec4 aP4;
  attribute vec4 aP5;
  attribute vec4 aMeta;
  attribute float aLamp;
  attribute float aWin;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vStreak;
  varying float vStretch;

  const float PI = 3.14159265;

  float stage(float i, float r) {
    float t = clamp((uScene - i) * mix(1.7, 1.0, uCalm) - r * 0.7 * (1.0 - uCalm), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  mat2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  vec4 boost(vec4 p, float k) {
    // scale brightness but keep the sign (the sign carries warm / cool)
    return vec4(p.xyz, p.w * k);
  }

  void main() {
    float r = aMeta.x;

    // 0 · hillside: a hovered landmark (sign in the hero) burns brighter
    vec4 p0 = aP0;
    float hov = step(0.5, aMeta.w) * (1.0 - step(0.5, abs(aMeta.w - uHover)));
    p0 = boost(p0, 1.0 + hov * 1.1);
    // the city is alive: about a third of the lit house windows slowly go dark and light up
    // again, a whole window at a time (aWin is shared by every light of one window)
    float alive = step(0.01, aWin);
    float sleeper = step(0.62, fract(aWin * 7.31));
    float cycle = smoothstep(-0.25, 0.4, sin(uTime * (0.08 + aWin * 0.07) + aWin * 90.0));
    p0 = boost(p0, mix(1.0, 0.1 + 0.9 * cycle, alive * sleeper * (1.0 - uCalm)));

    // 1 · two windows: the project in view is lit, the other dims
    vec4 p1 = aP1;
    p1.x *= uFit * uMirror; // in Arabic the first (warm) window sits on the right, where reading starts
    float right = step(0.0, aP1.x);
    float act = mix(1.0 - right, right, uFocus);
    p1 = boost(p1, 0.35 + 0.85 * act);

    // 2 · building: floors switch on from the ground up
    vec4 p2 = aP2;
    float fl = aMeta.y;
    if (fl >= 0.0) {
      float on = smoothstep(fl + 0.05, fl + 0.6, uFloor);
      float hot = exp(-pow((uFloor - fl - 0.6) * 2.6, 2.0));
      p2 = boost(p2, 0.14 + on * 0.95 + hot * 0.5);
    }
    p2.x = p2.x * uFit - uMirror * uSpread;

    // 3 · door: two leaves swing towards you on their hinges, light spills out
    vec4 p3 = aP3;
    float leaf = aMeta.z;
    if (abs(leaf) > 0.5 && abs(leaf) < 1.5) {
      float hinge = leaf * 1.5;
      vec2 xz = vec2(p3.x - hinge, p3.z);
      xz = rot(-leaf * uOpen * 1.25) * xz;
      p3.x = xz.x + hinge;
      p3.z = xz.y;
    } else if (leaf > 1.5 && leaf < 2.5) {
      p3 = boost(p3, uOpen);
      p3.z += uOpen * 0.6;
    } else if (leaf > 2.5) {
      p3 = boost(p3, uOpen * 1.2);
    }
    p3.x *= uFit;

    // 4 · orbit: slow precession
    vec4 p4 = aP4;
    p4.xz = rot(uTime * 0.07 * (1.0 - uCalm)) * p4.xz;
    p4.x = p4.x * uFit + uMirror * uSpread;

    // 5 · lamp: the more of the form you fill in, the brighter and wider it shines
    vec4 p5 = aP5;
    if (aLamp > 1.5) {
      p5.xyz = vec3(0.0, uLampY, 0.0) + (p5.xyz - vec3(0.0, uLampY, 0.0)) * (0.55 + 0.6 * uGlow);
      p5 = boost(p5, 0.08 + 1.1 * uGlow);
    } else if (aLamp > 0.5) {
      p5 = boost(p5, 0.12 + 1.15 * uGlow);
    } else {
      p5 = boost(p5, 0.55 + 0.45 * uGlow);
    }
    p5.x = p5.x * uFit + uMirror * uSpread;

    float t1 = stage(0.0, r);
    float t2 = stage(1.0, r);
    float t3 = stage(2.0, r);
    float t4 = stage(3.0, r);
    float t5 = stage(4.0, r);
    vec4 p = mix(p0, p1, t1);
    p = mix(p, p2, t2);
    p = mix(p, p3, t3);
    p = mix(p, p4, t4);
    p = mix(p, p5, t5);

    float transit = (sin(t1 * PI) + sin(t2 * PI) + sin(t3 * PI) + sin(t4 * PI) + sin(t5 * PI)) * (1.0 - uCalm);
    vec3 pos = p.xyz;
    float tt = uTime * (1.0 - uCalm);
    pos += vec3(
      sin(pos.y * 1.7 + tt * 0.9 + r * 12.0),
      sin(pos.z * 1.3 + tt * 0.7 + r * 7.0),
      cos(pos.x * 1.1 + tt * 0.8 + r * 5.0)
    ) * transit * 0.85;
    pos.xz = rot(transit * (r - 0.5) * 0.9) * pos.xz;
    pos += vec3(sin(tt * 0.6 + r * 30.0), cos(tt * 0.5 + r * 20.0), sin(tt * 0.4 + r * 10.0)) * 0.012;

    // scrolling fast drags the light into vertical streaks: every point is pulled along the
    // scroll direction by an amount of its own, so shapes smear instead of sliding as a block
    float speed = abs(uVelocity);
    pos.y += uVelocity * (r - 0.3) * 1.5;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);

    // the cursor is a torch: it lights what it passes and gently parts it
    vec2 d = worldPos.xy - uPointer.xy;
    float dist2 = dot(d, d);
    float push = exp(-dist2 * 1.5) * uPointerStrength;
    worldPos.xy += normalize(d + 0.0001) * push * 0.32;
    float torch = exp(-dist2 * 0.8) * uPointerStrength;

    float b = abs(p.w);
    float cool = smoothstep(0.0, -0.15, p.w);
    float ig = smoothstep(r * 0.85, r * 0.85 + 0.15, uIgnite);
    float tw = 0.8 + 0.2 * sin(tt * (0.8 + r * 2.4) + r * 60.0);
    // distance haze: lights far behind the front terrace are dimmer and a little smaller, as
    // through the smoke of a real night city (it only dims: tinting orange towards blue turns pink)
    float haze = smoothstep(0.4, -7.5, pos.z);
    float bright = (b * tw + torch * 0.45) * ig * uDim * (1.0 - 0.38 * haze) * (1.0 - 0.6 * uMute) * (1.0 + speed * 0.3);

    vec3 dimC = vec3(0.34, 0.34, 0.76);
    vec3 warm = mix(vec3(1.0, 0.56, 0.16), vec3(1.0, 0.9, 0.72), smoothstep(0.75, 1.4, b));
    vec3 coolC = mix(vec3(0.42, 0.74, 1.0), vec3(0.86, 0.95, 1.0), smoothstep(0.75, 1.4, b));
    vec3 lit = mix(warm, coolC, cool);
    vColor = mix(dimC, lit, smoothstep(0.1, 0.55, b + torch * 0.35));
    vAlpha = bright;
    vStretch = speed;
    vStreak = 0.0;

    vec4 mv = viewMatrix * worldPos;
    float size = uSize * (0.55 + r * 0.55) * (0.65 + min(b, 1.5) * 0.85) * (1.0 + transit * 0.25) * (1.0 + speed * 1.3) * (1.0 - 0.22 * haze);
    float px = size * uPixelRatio * (10.0 / max(0.5, -mv.z));

  #ifdef HALO
    // second pass: only what is already bright gets a halo; everything else leaves the screen
    // (brightness is capped for the glow: a landmark packs far more lights into a window than a
    // house does, and would otherwise burn out to plain white)
    float glowAmt = smoothstep(0.45, 1.0, min(b, 1.25));
    float flare = smoothstep(1.0, 1.4, b);
    // a landmark window holds well over a hundred lights, a house window a few dozen: the
    // per-light strength of the brightest is a fraction, so a window still reads as a window
    vAlpha = bright * glowAmt * mix(0.13, 0.0026, flare);
    vStreak = flare;
    if (glowAmt < 0.02 || bright < 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }
    px *= mix(5.5, 17.0, flare);
  #endif

    gl_Position = projectionMatrix * mv;
    gl_PointSize = px;
  }
`;

export const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vStreak;
  varying float vStretch;

  void main() {
    vec2 s = gl_PointCoord - 0.5;

  #ifdef HALO
    // the flare sprites are large, so their glow is drawn tighter to stay a halo and not a fog
    float glow = exp(-dot(s, s) * mix(30.0, 70.0, vStreak));
    // a thin horizontal flare through the centre, fading out before the sprite's edge
    float streak = exp(-(s.x * s.x * 14.0 + s.y * s.y * 1400.0)) * smoothstep(0.5, 0.12, abs(s.x)) * vStreak;
    float a = (glow * 0.9 + streak * 0.8) * vAlpha;
    vec3 tint = mix(vColor, vec3(1.0, 0.93, 0.8), streak * 0.35);
    if (a < 0.0015) discard;
    gl_FragColor = vec4(tint, a);
  #else
    // fast scrolling squeezes the sprite sideways, so each light becomes a short vertical streak
    vec2 c = vec2(s.x * (1.0 + vStretch * 2.6), s.y);
    float core = smoothstep(0.5, 0.0, length(c));
    float a = core * core * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, a);
  #endif
  }
`;
