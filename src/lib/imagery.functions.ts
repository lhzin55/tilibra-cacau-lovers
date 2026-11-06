import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  areaId: z.string().min(1).max(40),
  year: z.number().int().min(1985).max(2025),
  source: z.enum(["auto", "landsat"]).default("auto"),
});

// Executa NO SERVIDOR. O navegador só informa (área, ano, fonte); as coordenadas
// vêm do cadastro de áreas, então este endpoint não funciona como proxy aberto.
export const getImagery = createServerFn({ method: "POST" })
  .validator(Input)
  .handler(async ({ data }) => {
    const { AREAS } = await import("@/data/areas");
    const { resolveImagery } = await import("@/server/imagery");
    const area = AREAS.find((a) => a.id === data.areaId);
    if (!area)
      return { ok: false as const, requestedYear: data.year, reason: "Área não encontrada." };
    return resolveImagery({ coords: area.coords, year: data.year, source: data.source });
  });
