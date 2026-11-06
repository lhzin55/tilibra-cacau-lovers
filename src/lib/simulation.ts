import type { Area, Cls } from "./types";

// ATENÇÃO: este módulo SIMULA a série de cobertura (curva sigmoide). Não são
// dados do MapBiomas. Será substituído pela integração real (ver README, seção
// "Integrações pendentes").

export const CLS: Cls[] = ["forest", "pasture", "crop", "urban"];
export const YEARS = Array.from({ length: 41 }, (_, i) => 1985 + i);

export function mixAt(a: Area, y: number): Record<Cls, number> {
  const t = 1 / (1 + Math.exp(-(y - a.pivot) / 4));
  const t0 = 1 / (1 + Math.exp(-(1985 - a.pivot) / 4));
  const t1 = 1 / (1 + Math.exp(-(2025 - a.pivot) / 4));
  const p = (t - t0) / (t1 - t0);
  const forest = a.f0 + (a.f1 - a.f0) * p;
  const crop = a.crop * Math.max(0, (y - 2000) / 25);
  const urban = a.urban * p;
  const pasture = Math.max(0, 1 - forest - crop - urban);
  const r = (v: number) => Math.round(v * a.totalHa);
  return { forest: r(forest), pasture: r(pasture), crop: r(crop), urban: r(urban) };
}

export function grid(mix: Record<Cls, number>, seed: number, n = 28) {
  const total = CLS.reduce((s, c) => s + mix[c], 0) || 1;
  const cells = n * n;
  const order = Array.from({ length: cells }, (_, i) => {
    const x = i % n,
      y = Math.floor(i / n);
    return {
      i,
      v:
        Math.sin(x * 0.4 + seed) +
        Math.cos(y * 0.33 + seed * 0.7) +
        Math.sin((x + y) * 0.2 + seed) * 0.8,
    };
  }).sort((a, b) => a.v - b.v);
  const out: Cls[] = new Array(cells).fill("forest");
  let k = 0;
  (["urban", "crop", "pasture"] as Cls[]).forEach((c) => {
    const count = Math.round((mix[c] / total) * cells);
    for (let j = 0; j < count && k < cells; j++) out[order[k++]!.i] = c;
  });
  return out;
}

/** Variação percentual de vegetação nativa entre dois anos (negativa = perda). */
export function forestChangePct(area: Area, from: number, to: number): number {
  const a = mixAt(area, from).forest;
  const b = mixAt(area, to).forest;
  return a ? ((b - a) / a) * 100 : 0;
}
