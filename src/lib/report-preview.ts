import { AREAS } from "@/data/areas";
import { evaluateArea } from "@/lib/alerts";
import { forestChangePct } from "@/lib/simulation";
import type { AnalysisResult } from "@/server/ai";
import type { Area, IntendedUse } from "@/lib/types";

// Pareceres imediatos: nunca chamam rede ou modelo generativo.
// Os quatro cenarios padrao de demonstracao sao preparados ao iniciar o modulo.
const NEXT_STEP: Record<string, string> = {
  prodes: "Conferir a supressão em bases oficiais e verificar eventuais autorizações.",
  embargo: "Consultar a situação jurídica do embargo junto ao órgão ambiental.",
  "car-status": "Solicitar comprovantes e consultar o CAR no sistema oficial.",
  "car-sobreposicao": "Conferir memorial descritivo e possíveis sobreposições fundiárias.",
  "area-divergente":
    "Conferir matrícula e memorial descritivo para esclarecer a diferença de área.",
  trabalho: "Verificar eventuais registros trabalhistas em fontes oficiais.",
  rotatividade: "Reconstituir a cadeia dominial completa em cartório.",
  uso: "Solicitar avaliação ambiental preliminar de solo e água para o uso pretendido.",
  convergencia: "Priorizar vistoria de campo para checar as hipóteses.",
  "perda-cobertura": "Comparar imagens de satélite de diferentes datas.",
};

export function reportKey(
  areaId: string,
  from: number,
  to: number,
  intendedUse: IntendedUse,
): string {
  return JSON.stringify([areaId, Math.min(from, to), Math.max(from, to), intendedUse]);
}

function prepareReport(
  area: Area,
  from: number,
  to: number,
  intendedUse: IntendedUse,
): AnalysisResult {
  const change = forestChangePct(area, from, to);
  const evaluation = evaluateArea({
    area,
    from,
    to,
    forestChangePct: change,
    intendedUse,
  });
  const nextSteps = new Set<string>();
  for (const alert of evaluation.alerts) {
    const rule = Object.keys(NEXT_STEP).find((key) => alert.id.startsWith(key));
    if (rule) nextSteps.add(NEXT_STEP[rule]!);
  }
  if (evaluation.notConsulted.length > 0) {
    nextSteps.add("Consultar as bases oficiais ainda não verificadas para este perímetro.");
  }
  nextSteps.add(
    "Conferir documentos e imagens históricas em fontes oficiais antes de qualquer decisão.",
  );

  return {
    provider: "regras",
    dropped: 0,
    hasSimulatedData: true,
    notice:
      "Prévia pronta sem consulta à IA. Elaborada por regras determinísticas com dados fictícios de demonstração.",
    analysis: {
      summary: evaluation.summary,
      findings: evaluation.alerts.map((alert) => ({
        text: `${alert.title}. ${alert.evidence}`,
        type: alert.kind,
        sourceIds: alert.sourceIds,
        confidence: alert.confidence,
      })),
      positives: (area.positives ?? []).map((positive) => ({
        text: positive.text,
        sourceIds: positive.sourceIds,
      })),
      nextSteps: [...nextSteps],
      limitations:
        "Parecer preliminar automático, sem IA generativa e sem consulta às bases oficiais em tempo real. " +
        "Dados cadastrais, históricos de cobertura e registros de posse são fictícios (demonstração). " +
        "A ausência de alertas não atesta regularidade ambiental ou fundiária. " +
        "Exige conferência em fontes oficiais e vistoria quando pertinente.",
    },
  };
}

const DEFAULT_FROM = 2018;
const DEFAULT_TO = 2025;
const DEFAULT_USE: IntendedUse = "industrial_data_center";
const READY_REPORTS = new Map(
  AREAS.map((area) => [
    reportKey(area.id, DEFAULT_FROM, DEFAULT_TO, DEFAULT_USE),
    prepareReport(area, DEFAULT_FROM, DEFAULT_TO, DEFAULT_USE),
  ]),
);

/** Para o cenario inicial ha uma previa previamente montada por area.
 * Outras combinacoes sao calculadas localmente, tambem sem espera ou rede.
 */
export function getPreparedReport(
  area: Area,
  from: number,
  to: number,
  intendedUse: IntendedUse,
): AnalysisResult {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  return (
    READY_REPORTS.get(reportKey(area.id, low, high, intendedUse)) ??
    prepareReport(area, low, high, intendedUse)
  );
}
