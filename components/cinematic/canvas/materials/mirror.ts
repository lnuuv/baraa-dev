/**
 * Lights mirrored in the corridor's polished floor, without a second picture of the world: every light
 * is drawn once more upside down under the floor, and only where the floor is in front of it
 * (`MIRRORED`: the depth test the other way round). Near the wall and at a steep angle the stone
 * reflects little, far away nearly everything.
 */
import * as THREE from "three";
import { CORRIDOR, FIGURE } from "@/lib/cinematic/layout";

/** Material settings for a mirrored light. */
export const MIRRORED = { transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, blending: THREE.AdditiveBlending } as const;

export const MIRROR_GLSL = /* glsl */ `
// how much the floor shows of a light mirrored at p (below it)
float mirrored( vec3 p ) {
  vec3 q = mix( cameraPosition, p, cameraPosition.y / max( cameraPosition.y - p.y, 0.001 ) );
  float steep = cameraPosition.y / max( distance( cameraPosition, q ), 0.001 );
  float inside = step( ${CORRIDOR.x0.toFixed(2)}, q.x ) * step( q.x, ${(FIGURE.x - 1).toFixed(2)} ) * smoothstep( 2.6, 2.1, abs( q.z ) );
  return inside * ( 0.04 + 0.96 * pow( 1.0 - steep, 4.0 ) );
}
`;

/** A self-lit surface as the floor mirrors it. Set `uColor` to its light. */
export function mirrorMaterial(strength = 0.5) {
  return new THREE.ShaderMaterial({
    vertexShader: "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vP; uniform vec3 uColor; ${MIRROR_GLSL} void main() { gl_FragColor = vec4( uColor * mirrored( vP ) * ${strength.toFixed(3)}, 1.0 ); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    uniforms: { uColor: { value: new THREE.Color(0, 0, 0) } },
    side: THREE.DoubleSide,
    ...MIRRORED,
  });
}
