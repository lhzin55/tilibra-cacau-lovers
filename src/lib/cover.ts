import type { Cls } from "./types";

export const COVER_COLORS: Record<Cls, string> = {
  forest: "#125e34",
  pasture: "#d4b138",
  crop: "#ea580c",
  urban: "#b91c1c",
};

/** Converte hectares por classe em proporções (0–1). */
export function toRatios(mix: Record<Cls, number>): Record<Cls, number> {
  const total = mix.forest + mix.pasture + mix.crop + mix.urban;
  if (total <= 0) return { forest: 1, pasture: 0, crop: 0, urban: 0 };
  return {
    forest: mix.forest / total,
    pasture: mix.pasture / total,
    crop: mix.crop / total,
    urban: mix.urban / total,
  };
}

/** Classe de uma célula a partir de um sorteio r em [0,1) e das proporções do ano. */
export function classForDraw(r: number, ratios: Record<Cls, number>): Cls {
  if (r < ratios.forest) return "forest";
  if (r < ratios.forest + ratios.pasture) return "pasture";
  if (r < ratios.forest + ratios.pasture + ratios.crop) return "crop";
  return "urban";
}
