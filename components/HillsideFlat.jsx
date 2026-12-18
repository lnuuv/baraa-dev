import { TINTS, landmarks, makeHouses, windowsFor, hasDoor } from "@/lib/city";

const U = 50;
const W = 1200;
const H = 560;
const px = (x) => W / 2 + x * U * 1.05;
const ground = (row) => H - 20 - row * 62;
const WARM = ["#ffb545", "#ffcb7a", "#ffdca0"];

function Arch({ x, y, w, h, fill }) {
  return <path d={`M${x} ${y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`} fill={fill} />;
}

/** Server-rendered drawing: visible instantly, and the whole experience without WebGL. */
export default function HillsideFlat() {
  const all = [...makeHouses(), ...landmarks].sort((a, b) => b.row - a.row);
  return (
    <svg className="flat" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="shade" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#1a1030" stopOpacity=".28" />
        </linearGradient>
      </defs>
      {all.map((b) => {
        const w = b.w * U;
        const h = b.h * U;
        const cx = px(b.x);
        const x = cx - w / 2;
        const g = ground(b.row);
        const key = b.id;
        if (b.empty)
          return (
            <g key={key} stroke={b.light} strokeWidth="2" fill="none">
              <rect x={x} y={g - h} width={w} height={h} strokeDasharray="7 6" />
              <path d={`M${x} ${g - h}L${x + w} ${g}M${x + w} ${g - h}L${x} ${g}`} opacity=".35" />
              <rect x={x - 8} y={g} width={w + 16} height="90" fill="#4a4266" stroke="none" />
            </g>
          );
        const landmark = Boolean(b.light);
        const body = landmark ? (b.style === "modern" ? "#e6ecf7" : "#f4e4c4") : TINTS[b.tint];
        const modern = b.style === "modern";
        return (
          <g key={key}>
            <rect x={x - 8} y={g} width={w + 16} height="90" fill="#4a4266" />
            <rect x={x} y={g - h} width={w} height={h} fill={body} />
            <rect x={x} y={g - h} width={w} height={h} fill="url(#shade)" />
            <rect x={x - 3} y={g - h - 7} width={w + 6} height="7" fill="#fff6e3" />
            <rect x={x} y={g - 7} width={w} height="7" fill="#00000026" />
            {(b.roof || []).includes("tank") && <rect x={cx - w * 0.2} y={g - h - 24} width="13" height="17" rx="3" fill="#59566a" />}
            {(b.roof || []).includes("solar") && <path d={`M${cx + w * 0.1} ${g - h - 7}l22 -14h8l-22 14z`} fill="#27386b" />}
            {windowsFor(b).map((win, i) => {
              const lit = landmark || b.lit;
              const fill = lit ? (landmark ? b.light : WARM[b.warm]) : "#2b2a4a";
              return modern ? (
                <rect key={i} x={cx + win.dx * U - 8.5} y={g - win.y * U - 23} width="17" height="23" fill={fill} />
              ) : (
                <Arch key={i} x={cx + win.dx * U - 6.5} y={g - win.y * U} w={13} h={22} fill={fill} />
              );
            })}
            {hasDoor(b) && <Arch x={cx - 8} y={g} w={16} h={28} fill="#35325a" />}
            {b.ground === "shop" && (
              <>
                <rect x={x + 4} y={g - 36} width={w - 8} height="9" fill="#146b56" />
                <rect x={x + w * 0.14} y={g - 26} width={w * 0.5} height="19" fill={b.light} />
                <Arch x={cx + w * 0.2} y={g} w={15} h={27} fill="#146b56" />
              </>
            )}
            {b.ground === "lobby" && <rect x={x + w * 0.09} y={g - 24} width={w * 0.82} height="23" fill={b.light} />}
          </g>
        );
      })}
    </svg>
  );
}
