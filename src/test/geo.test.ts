import { describe, expect, it } from "vitest";
import { polygonAreaHa } from "@/lib/geo";

describe("polygonAreaHa", () => {
  it("calcula ~100 ha para um quadrado de 1 km x 1 km no equador", () => {
    const d = 0.5 / 111.132; // meio km em graus de latitude
    const lng = 0.5 / 111.32;
    const sq: [number, number][] = [
      [d, -lng],
      [d, lng],
      [-d, lng],
      [-d, -lng],
    ];
    expect(polygonAreaHa(sq)).toBeGreaterThan(98);
    expect(polygonAreaHa(sq)).toBeLessThan(102);
  });

  it("devolve 0 para menos de 3 pontos", () => {
    expect(
      polygonAreaHa([
        [0, 0],
        [1, 1],
      ]),
    ).toBe(0);
  });

  it("não depende da orientação (horário/anti-horário)", () => {
    const poly: [number, number][] = [
      [-3.3, -52.5],
      [-3.3, -52.4],
      [-3.4, -52.4],
      [-3.4, -52.5],
    ];
    expect(polygonAreaHa(poly)).toBeCloseTo(polygonAreaHa([...poly].reverse()), 6);
  });
});
