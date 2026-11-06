import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  areaId: z.string().min(1).max(40),
  from: z.number().int().min(1985).max(2025),
  to: z.number().int().min(1985).max(2025),
  intendedUse: z.enum(["nao_informado", "agropecuaria", "industrial_data_center", "residencial"]),
});

// Executa NO SERVIDOR. O navegador envia apenas (área, período, uso pretendido);
// os fatos e as chaves de API nunca passam pelo cliente.
export const analyzeArea = createServerFn({ method: "POST" })
  .validator(Input)
  .handler(async ({ data }) => {
    const { buildFacts, findArea, runAnalysis } = await import("@/server/ai");
    const area = findArea(data.areaId);
    if (!area) throw new Error("Área não encontrada.");
    const [from, to] = data.from <= data.to ? [data.from, data.to] : [data.to, data.from];
    const facts = buildFacts(area, from, to, data.intendedUse);
    return runAnalysis(facts, area, { env: process.env });
  });
