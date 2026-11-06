// Diagnóstico das imagens de satélite históricas.
// Uso (Node 22 ou superior):  npm run check:imagery
//
// Para cada ano de teste, resolve a fonte de imagem (Esri Wayback ou Landsat via
// Microsoft Planetary Computer), baixa UM tile real da área e confirma que veio
// uma imagem. Se algum ano falhar, a mensagem diz o motivo (ex.: sem internet).
import { resolveImagery } from "../src/server/imagery.ts";

// Mesma geometria da "Gleba A (demonstração)" de src/data/areas.ts
const box = (lat, lng, d) => [
  [lat + d, lng - d * 1.3],
  [lat + d * 0.8, lng + d * 1.2],
  [lat - d, lng + d],
  [lat - d * 0.9, lng - d * 1.1],
];
const coords = box(-3.33, -52.55, 0.012);
const [lat, lng] = [-3.33, -52.55];

const Z = 13;
const n = 2 ** Z;
const tx = Math.floor(((lng + 180) / 360) * n);
const latRad = (lat * Math.PI) / 180;
const ty = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);

const years = (
  process.argv[2] ? process.argv[2].split(",") : [1985, 1993, 2005, 2013, 2014, 2019, 2025]
).map(Number);
let failures = 0;

for (const year of years) {
  const r = await resolveImagery({ coords, year, source: "auto" });
  if (!r.ok) {
    failures++;
    console.log(`✗ ${year}  ${r.reason}`);
    continue;
  }
  const url = r.tileUrl.replace("{z}", Z).replace("{x}", tx).replace("{y}", ty);
  try {
    const res = await fetch(url);
    const type = res.headers.get("content-type") ?? "?";
    const bytes = (await res.arrayBuffer()).byteLength;
    const ok = res.ok && type.startsWith("image/") && bytes > 1000;
    if (!ok) failures++;
    console.log(
      `${ok ? "✓" : "✗"} ${year}  ${r.caption}  | tile z${Z}: HTTP ${res.status}, ${type}, ${bytes} bytes`,
    );
  } catch (err) {
    failures++;
    console.log(
      `✗ ${year}  ${r.caption}  | tile não baixou: ${err instanceof Error ? err.message : err}`,
    );
  }
}
console.log(
  failures === 0
    ? "\nTudo certo: as imagens reais de cada ano estão chegando."
    : `\n${failures} ano(s) com problema.`,
);
process.exit(failures === 0 ? 0 : 1);
