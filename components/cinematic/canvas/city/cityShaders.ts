/**
 * GLSL for the city. Buildings are one instanced box with every window drawn procedurally in the
 * fragment shader (no textures): floors, columns, lit or dark rooms, warm tungsten or cool LED,
 * ground-floor shops, street light washing the lower floors. Windows smaller than a pixel are
 * replaced by their average so the distant city glitters instead of shimmering.
 */

export const fogChunk = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogDensity;
vec3 applyFog( vec3 c, float dist, float k ) {
  float f = 1.0 - exp( - pow( uFogDensity * k * dist, 2.0 ) );
  return mix( c, uFogColor, f );
}
`;

export const buildingVertex = /* glsl */ `
attribute vec4 aBld;   // seed, lit ratio, shop flag, unused
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vNrm;
varying vec4 vBld;
varying vec3 vTint;
void main() {
  vec3 sx = instanceMatrix[ 0 ].xyz;
  vec3 sy = instanceMatrix[ 1 ].xyz;
  vec3 sz = instanceMatrix[ 2 ].xyz;
  vSize = vec3( length( sx ), length( sy ), length( sz ) );
  vLocal = position * vSize;
  vNrm = normal;
  vBld = aBld;
  vTint = aTint;
  vec4 wp = modelMatrix * instanceMatrix * vec4( position, 1.0 );
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const buildingFragment = /* glsl */ `
uniform float uTime;
uniform float uLights;
${fogChunk}
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vNrm;
varying vec4 vBld;
varying vec3 vTint;

float h1( vec3 p ) {
  p = fract( p * 0.1031 );
  p += dot( p, p.zyx + 31.32 );
  return fract( ( p.x + p.y ) * p.z );
}

void main() {
  vec3 n = vNrm;
  float dist = distance( vWorld, cameraPosition );
  vec3 base = vTint;
  // night ambient: a dim sky from above, a warmer bounce from the lit streets below
  vec3 sky = vec3( 0.012, 0.014, 0.022 );
  vec3 col;
  float glow = 0.0;
  if ( n.y > 0.5 ) {
    float tex = h1( floor( vWorld * 0.7 ) );
    col = base * ( sky * 1.15 ) * ( 0.85 + tex * 0.3 );
  } else if ( n.y < -0.5 ) {
    col = vec3( 0.0 );
  } else {
    bool sideX = abs( n.x ) > 0.5;
    float faceW = sideX ? vSize.z : vSize.x;
    float u = sideX ? vLocal.z : vLocal.x;
    float v = vLocal.y;
    float H = vSize.y;
    float faceId = n.x > 0.5 ? 1.0 : ( n.x < -0.5 ? 2.0 : ( n.z > 0.5 ? 3.0 : 4.0 ) );
    float street = exp( - v / 6.0 ) * ( 0.35 + 0.65 * h1( vec3( vBld.x, faceId, 2.0 ) ) );
    float facing = 0.75 + 0.25 * h1( vec3( faceId, vBld.x, 5.0 ) );
    col = base * ( sky * facing + vec3( 1.0, 0.52, 0.2 ) * 0.045 * street );

    // window grid
    float fh = 3.1;
    float cols = max( 1.0, floor( faceW / 2.9 ) );
    float cw = faceW / cols;
    float cu = ( u + faceW * 0.5 ) / cw;
    float ci = floor( cu );
    float fu = fract( cu );
    float rv = ( v - ( H - floor( ( H - 1.1 ) / fh ) * fh - 1.1 ) ) / fh;
    float ri = floor( rv );
    float fv = fract( rv );
    vec2 fw = max( fwidth( vec2( cu, rv ) ), vec2( 1e-4 ) );
    bool shop = vBld.z > 0.5 && ri < 0.5;
    float x0 = shop ? 0.06 : 0.22;
    float x1 = shop ? 0.94 : 0.78;
    float y0 = shop ? 0.08 : 0.3;
    float y1 = shop ? 0.72 : 0.8;
    float wx = smoothstep( x0 - fw.x, x0 + fw.x, fu ) * ( 1.0 - smoothstep( x1 - fw.x, x1 + fw.x, fu ) );
    float wy = smoothstep( y0 - fw.y, y0 + fw.y, fv ) * ( 1.0 - smoothstep( y1 - fw.y, y1 + fw.y, fv ) );
    float inside = step( 0.0, rv ) * step( v, H - 1.1 );
    float win = wx * wy * inside;

    float r = h1( vec3( vBld.x * 13.1 + faceId * 3.7, ci, ri ) );
    float r2 = h1( vec3( ci + 0.5, ri + faceId, vBld.x * 0.37 ) );
    // a few rooms switch on or off every few minutes: the city is alive, not a still
    float ratio = ( shop ? 0.7 : vBld.y ) * uLights + 0.035 * sin( uTime * 0.04 + r2 * 60.0 );
    float lit = step( r, ratio );
    vec3 warm = mix( vec3( 1.0, 0.5, 0.2 ), vec3( 1.0, 0.72, 0.42 ), r2 );
    vec3 cool = vec3( 0.7, 0.8, 1.0 );
    vec3 wc = r2 > 0.84 ? cool : warm;
    float inten = mix( 1.6, 4.6, fract( r2 * 7.31 ) ) * ( shop ? 1.4 : 1.0 );
    if ( r2 > 0.975 ) inten *= 0.75 + 0.25 * sin( uTime * 7.0 + r * 40.0 ) * sin( uTime * 2.3 + r2 * 9.0 );
    // curtains: light falls off toward the bottom of the frame, some rooms are only half lit
    vec3 lightCol = wc * inten * ( 0.7 + 0.3 * fv ) * ( 0.6 + 0.4 * step( 0.3, fract( r * 9.7 ) ) );
    vec3 darkGlass = vec3( 0.008, 0.009, 0.014 ) + sky * 0.6;
    vec3 winCol = mix( darkGlass, lightCol, lit );
    vec3 nearCol = mix( col, winCol, win );
    // windows below a pixel: their average, so distance glitters instead of shimmering
    float area = ( x1 - x0 ) * ( y1 - y0 );
    vec3 avg = col * ( 1.0 - area ) + ( ratio * vec3( 1.0, 0.62, 0.32 ) * 3.0 + ( 1.0 - ratio ) * darkGlass ) * area * inside;
    float far = smoothstep( 0.3, 0.85, max( fw.x, fw.y ) );
    col = mix( nearCol, avg, far );
    glow = win * lit * ( 1.0 - far ) + far * ratio * area;
  }
  // lights cut through the haze further than the walls do
  col = applyFog( col, dist, mix( 1.0, 0.6, clamp( glow, 0.0, 1.0 ) ) );
  gl_FragColor = vec4( col, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const pointsVertex = /* glsl */ `
attribute vec4 aLight; // warmth / kind, size, phase, brightness
uniform float uScale;
uniform float uTime;
varying vec3 vColor;
varying float vFade;
${fogChunk}
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  float dist = - mv.z;
  float px = aLight.y * uScale / max( dist, 1.0 );
  // below a pixel: keep one pixel and dim it instead (no flicker, same energy)
  vFade = clamp( px * px, 0.0, 1.0 );
  gl_PointSize = clamp( px, 1.4, 9.0 );
  float tw = 0.88 + 0.12 * sin( uTime * ( 0.6 + aLight.z * 1.7 ) + aLight.z * 40.0 );
  vec3 sodium = vec3( 1.0, 0.48, 0.14 );
  vec3 led = vec3( 1.0, 0.86, 0.68 );
  vec3 c = mix( led, sodium, step( 0.5, aLight.x ) ) * aLight.w * tw;
  float f = 1.0 - exp( - pow( uFogDensity * 0.55 * dist, 2.0 ) );
  vColor = mix( c, uFogColor * 1.5, f );
  gl_Position = projectionMatrix * mv;
}
`;

export const pointsFragment = /* glsl */ `
varying vec3 vColor;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot( p, p );
  if ( r > 1.0 ) discard;
  float a = exp( - r * 3.2 );
  gl_FragColor = vec4( vColor * a * max( vFade, 0.25 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const trafficVertex = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec3 aCar; // phase, speed (1/s along the segment), kind (1 head, 0 tail)
uniform float uTime;
uniform float uScale;
varying vec3 vColor;
varying float vFade;
${fogChunk}
void main() {
  float t = fract( aCar.x + uTime * aCar.y );
  vec3 p = mix( aFrom, aTo, t );
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  float dist = - mv.z;
  float px = 2.6 * uScale / max( dist, 1.0 );
  vFade = clamp( px * px, 0.0, 1.0 ) * smoothstep( 0.0, 0.04, t ) * ( 1.0 - smoothstep( 0.96, 1.0, t ) );
  gl_PointSize = clamp( px, 1.2, 6.0 );
  vec3 c = aCar.z > 0.5 ? vec3( 1.0, 0.92, 0.8 ) * 3.0 : vec3( 1.0, 0.08, 0.04 ) * 2.4;
  float f = 1.0 - exp( - pow( uFogDensity * 0.55 * dist, 2.0 ) );
  vColor = mix( c, uFogColor, f );
  gl_Position = projectionMatrix * mv;
}
`;

export const terrainVertex = /* glsl */ `
attribute float aGlow;
varying vec3 vWorld;
varying float vGlow;
varying vec3 vN;
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vWorld = wp.xyz;
  vGlow = aGlow;
  vN = normalize( mat3( modelMatrix ) * normal );
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const terrainFragment = /* glsl */ `
${fogChunk}
varying vec3 vWorld;
varying float vGlow;
varying vec3 vN;
void main() {
  float dist = distance( vWorld, cameraPosition );
  vec3 ground = vec3( 0.018, 0.016, 0.014 ) * ( 0.6 + 0.4 * max( vN.y, 0.0 ) );
  vec3 col = ground + vec3( 1.0, 0.5, 0.2 ) * 0.03 * vGlow;
  col = applyFog( col, dist, 1.0 );
  gl_FragColor = vec4( col, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w * 0.99999;
}
`;

export const skyFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uHorizon;
varying vec3 vDir;
// (the rounding keeps the compiler from folding the +1 of a neighbouring cell into the dot product,
// which gave that cell another value on its other side and cut the clouds along straight lines)
float sh( vec2 p ) { return fract( sin( dot( floor( p + 0.5 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float sn( vec2 p ) {
  vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( sh( i ), sh( i + vec2( 1, 0 ) ), f.x ), mix( sh( i + vec2( 0, 1 ) ), sh( i + vec2( 1, 1 ) ), f.x ), f.y );
}
void main() {
  vec3 d = normalize( vDir );
  float e = d.y;
  // light pollution: a warm dome over the city (toward -Z), dark navy overhead
  float towardCity = 0.55 + 0.45 * smoothstep( 0.2, -0.9, d.z );
  vec3 zenith = vec3( 0.006, 0.008, 0.016 );
  vec3 mid = vec3( 0.014, 0.016, 0.026 );
  vec3 col = mix( mid, zenith, smoothstep( 0.05, 0.6, e ) );
  float dome = exp( - max( e, 0.0 ) * 9.0 ) * towardCity;
  col += uHorizon * dome;
  // a thin cloud deck catching the city's light from below
  vec2 cp = d.xz / max( e + 0.08, 0.05 ) * 1.6 + vec2( uTime * 0.004, 0.0 );
  float cl = smoothstep( 0.52, 0.85, sn( cp ) * 0.65 + sn( cp * 2.3 ) * 0.35 );
  col += uHorizon * cl * 0.55 * smoothstep( 0.02, 0.18, e ) * ( 1.0 - smoothstep( 0.25, 0.7, e ) ) * towardCity;
  // a handful of stars survive the city glow
  vec2 sp = vec2( atan( d.x, d.z ), asin( clamp( e, -1.0, 1.0 ) ) ) * 260.0;
  float s = step( 0.9975, sh( floor( sp ) ) ) * smoothstep( 0.18, 0.5, e ) * ( 1.0 - cl );
  col += vec3( 0.7, 0.75, 0.9 ) * s * 0.35;
  if ( e < 0.0 ) col = mix( col, vec3( 0.01, 0.009, 0.008 ), smoothstep( 0.0, -0.05, e ) );
  gl_FragColor = vec4( col, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
