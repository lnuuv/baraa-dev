import { landmarks, makeHouses, windowsFor } from "@/lib/city";

const U = 50;
const W = 1200;
const H = 560;
const STONE = ["#8b7f86", "#9a8a85", "#7d7488"];
const px = (x) => W / 2 + x * U * 1.05;
const ground = (row) => H - 20 - row * 62;

function Arch({ x, y, w, h, fill }) {
  return <path d={`M${x} ${y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`} fill={fill} />;
}

/** Server-rendered drawing: visible instantly, and the whole experience without WebGL. */
export default function HillsideFlat() {
  const all = [...makeHouses(), ...landmarks].sort((a, b) => b.row - a.row);
  return (
    <svg className="flat" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {all.map((b) => {
        const w = b.w * U;
        const h = b.h * U;
        const x = px(b.x) - w / 2;
        const g = ground(b.row);
        const landmark = Boolean(b.light);
        if (b.empty)
          return (
            <g key={b.id} stroke={b.light} strokeWidth="2" fill="none">
              <rect x={x} y={g - h} width={w} height={h} strokeDasharray="7 6" />
              <path d={`M${x} ${g - h}L${x + w} ${g}M${x + w} ${g - h}L${x} ${g}`} opacity=".35" />
              <rect x={x - 6} y={g} width={w + 12} height="90" fill="#4a4266" stroke="none" />
            </g>
          );
        return (
          <g key={b.id}>
            <rect x={x} y={g - h} width={w} height={h} fill={landmark ? "#eadfc8" : STONE[b.tone]} />
            <rect x={x - 3} y={g - h - 6} width={w + 6} height="6" fill={landmark ? "#fff3da" : "#b3a3a0"} />
            <rect x={x - 6} y={g} width={w + 12} height="90" fill="#4a4266" />
            {windowsFor(b).map((win, i) => (
              <Arch key={i} x={px(b.x) + win.dx * U - 7} y={g - win.y * U + 13} w={14} h={22} fill={landmark ? b.light : b.lit ? "#e9a449" : "#2b2a4a"} />
            ))}
            <Arch x={px(b.x) - 9} y={g} w={18} h={28} fill={landmark ? b.door : "#35325a"} />
          </g>
        );
      })}
    </svg>
  );
}
