import { hasDoor, landmarks, makeHouses, windowsFor, type House, type Landmark } from "@/lib/three/city";

const U = 50;
const W = 1200;
const H = 560;
const px = (x: number) => W / 2 + x * U * 1.05;
const ground = (row: number) => H - 20 - row * 62;
const WARM = ["#ffb545", "#ffcb7a", "#ffdca0"];
const BODY = ["#1d1a16", "#221e19", "#26211b", "#1a1713", "#2a241d"];

function Arch({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  return <path d={`M${x} ${y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`} fill={fill} />;
}

type Building = (House | Landmark) & { light?: string; tint?: number; lit?: boolean; warm?: number; empty?: boolean };

/**
 * Server-rendered night drawing of the same hillside the WebGL world is built from.
 * The city beat of the film when WebGL or motion is unavailable.
 */
export default function HillsideFlat() {
  const all: Building[] = [...makeHouses(), ...landmarks].sort((a, b) => b.row - a.row);
  return (
    <svg className="still-flat" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {all.map((b) => {
        const w = b.w * U;
        const h = b.h * U;
        const cx = px(b.x);
        const x = cx - w / 2;
        const g = ground(b.row);
        if (b.empty)
          return (
            <g key={b.id} stroke={b.light} strokeWidth="1.5" fill="none" opacity=".8">
              <rect x={x} y={g - h} width={w} height={h} strokeDasharray="6 6" />
              <path d={`M${x} ${g - h}L${x + w} ${g}M${x + w} ${g - h}L${x} ${g}`} opacity=".35" />
            </g>
          );
        const landmark = "light" in b && Boolean(b.light);
        return (
          <g key={b.id}>
            <rect x={x - 8} y={g} width={w + 16} height="90" fill="#0f0d0b" />
            <rect x={x} y={g - h} width={w} height={h} fill={landmark ? "#2e2820" : BODY[(b as House).tint ?? 0]} />
            <rect x={x - 3} y={g - h - 5} width={w + 6} height="5" fill="#3a3329" />
            {windowsFor(b).map((win, i) => {
              const lit = landmark || (b as House).lit;
              const fill = lit ? (landmark ? (b as Landmark).light : WARM[(b as House).warm ?? 0]) : "#2b261f";
              return <Arch key={i} x={cx + win.dx * U - 6.5} y={g - win.y * U} w={13} h={22} fill={fill} />;
            })}
            {hasDoor(b) && <Arch x={cx - 8} y={g} w={16} h={28} fill="#3b3329" />}
          </g>
        );
      })}
    </svg>
  );
}
