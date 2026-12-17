// One description of the hillside, shared by the 3D scene and the flat SVG drawing.
// x = position across the hill, row = terrace (0 is nearest), w = width, h = height.
export const landmarks = [
  { id: "marj-al-hamam", label: "Marj Al-Hamam", note: "Project 1", href: "#marj-al-hamam", x: -3.1, row: 1, w: 1.9, h: 2.5, light: "#ffb545", door: "#1f8a70" },
  { id: "am-agency", label: "AM Agency", note: "Project 2", href: "#am-agency", x: 2.7, row: 2, w: 1.6, h: 2.7, light: "#8fd8ff", door: "#d4533b" },
  { id: "yours", label: "Your business", note: "Empty plot", href: "#contact", x: 1.2, row: 0, w: 1.7, h: 1.9, light: "#ffd98a", door: "#1f8a70", empty: true },
];

function random(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function makeHouses() {
  const rand = random(1987);
  const houses = [];
  for (let row = 0; row < 6; row++) {
    let x = -13 + rand();
    while (x < 13) {
      const w = 0.8 + rand() * 1.1;
      const h = 0.7 + rand() * (row === 0 ? 0.6 : 1.3);
      const cx = x + w / 2;
      const clash = landmarks.some(
        // keep the landmarks, and the view of them from the rows in front, clear
        (l) => Math.abs(l.x - cx) < (l.w + w) / 2 + 0.12 && (l.row === row || l.row - row === 1)
      );
      if (!clash) houses.push({ id: `h${houses.length}`, x: cx, row, w, h, tone: Math.floor(rand() * 3), lit: rand() < 0.12, tank: rand() < 0.35 });
      x += w + 0.14;
    }
  }
  return houses;
}

export function windowsFor(b) {
  const cols = Math.max(1, Math.floor(b.w / 0.5));
  const rows = Math.max(1, Math.floor((b.h - 0.45) / 0.55));
  const list = [];
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      list.push({ dx: (c - (cols - 1) / 2) * 0.46, y: 0.75 + r * 0.55 });
  return list;
}
