import { describe, expect, it } from "vitest";
import { AREAS } from "@/data/areas";
import { buildCoverGrid, classForDraw, COVER_GRID_SIZE, toRatios } from "@/lib/cover";
import { mixAt } from "@/lib/simulation";

describe("cobertura simulada", () => {
  it("toRatios converte HECTARES em proporções que somam 1 (o bug antigo tratava ha como proporção)", () => {
    const r = toRatios({ forest: 722, pasture: 35, crop: 0, urban: 0 });
    expect(r.forest).toBeCloseTo(722 / 757, 5);
    expect(r.forest + r.pasture + r.crop + r.urban).toBeCloseTo(1, 10);
  });
  it("sem dados, assume 100% floresta em vez de dividir por zero", () => {
    expect(toRatios({ forest: 0, pasture: 0, crop: 0, urban: 0 }).forest).toBe(1);
  });
  it("classForDraw respeita as faixas", () => {
    const r = { forest: 0.5, pasture: 0.3, crop: 0.15, urban: 0.05 };
    expect([0.1, 0.6, 0.9, 0.99].map((d) => classForDraw(d, r))).toEqual([
      "forest",
      "pasture",
      "crop",
      "urban",
    ]);
  });
  it("gera a mesma grade para mapa e miniatura, com células e posições idênticas", () => {
    const mix = { forest: 500, pasture: 200, crop: 50, urban: 7 };
    const mapCells = buildCoverGrid(mix, 3);
    const previewCells = buildCoverGrid(mix, 3);
    expect(mapCells).toHaveLength(COVER_GRID_SIZE * COVER_GRID_SIZE);
    expect(previewCells).toEqual(mapCells);
    expect(new Set(mapCells).size).toBeGreaterThan(1);
  });

  it("mantém sorteios estáveis por área e atualiza as células ao mudar o ano", () => {
    const area = AREAS[0]!;
    const oldCells = buildCoverGrid(mixAt(area, 1985), area.seed);
    const newCells = buildCoverGrid(mixAt(area, 2025), area.seed);
    expect(buildCoverGrid(mixAt(area, 2025), area.seed)).toEqual(newCells);
    expect(newCells).not.toEqual(oldCells);
    expect(buildCoverGrid(mixAt(area, 2025), area.seed + 1)).not.toEqual(newCells);
  });

  it("a fração de floresta desenhada cai de 1985 para 2025, como a série simulada", () => {
    const area = AREAS[0]!;
    const share = (year: number) => {
      const ratios = toRatios(mixAt(area, year));
      let forest = 0;
      const N = 4000;
      for (let i = 0; i < N; i++) if (classForDraw((i + 0.5) / N, ratios) === "forest") forest++;
      return forest / N;
    };
    expect(share(1985)).toBeGreaterThan(0.9);
    expect(share(2025)).toBeLessThan(0.5);
  });
});
