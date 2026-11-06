import { CORE_SOURCES, SOURCES } from "@/data/sources";
import { ACTIVITY_INFO, INTENDED_USE_LABEL } from "./activity-risks";
import { polygonAreaHa } from "./geo";
import type { Alert, Evaluation, EvalInput, OverallLevel, SourceId } from "./types";

// ---------------------------------------------------------------------------
// Motor de alertas — regras determinísticas e auditáveis.
//
// Princípios (orientação da mentoria):
//  1. Todo alerta aponta fonte, evidência e se é FATO (registro) ou HIPÓTESE.
//  2. Ausência de registro NÃO significa regularidade: "normal" exige que todas
//     as fontes essenciais tenham sido consultadas; senão o nível é "sem_dados".
//  3. Vermelho só nasce de registro verificável (fato), nunca de hipótese isolada.
//  Os limiares abaixo são heurísticas de MVP e devem ser validados com um
//  especialista antes de uso operacional.
// ---------------------------------------------------------------------------

export const THRESHOLDS = {
  /** Supressão PRODES no período: vermelho se >= 100 ha OU >= 15% da área. */
  prodesRedHa: 100,
  prodesRedPct: 15,
  /** Perda de vegetação nativa (MapBiomas) que merece atenção / convergência. */
  forestLossYellowPct: 5,
  forestLossConvergePct: 15,
  /** Diferença tolerada entre área declarada e área medida no polígono. */
  areaMismatchPct: 10,
  /** Trocas de proprietário numa janela de anos que sugerem rotatividade atípica. */
  ownerTransfers: 3,
  ownerWindowYears: 10,
} as const;

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function consultedSources(area: EvalInput["area"]): SourceId[] {
  const list: SourceId[] = ["mapbiomas"]; // série (simulada) sempre disponível no MVP
  if (area.prodes !== undefined) list.push("prodes");
  if (area.car !== undefined) list.push("car");
  if (area.embargoes !== undefined) list.push("ibama");
  if (area.laborRecords !== undefined) list.push("mte");
  if (area.owners !== undefined) list.push("sigef");
  return list;
}

export function evaluateArea(input: EvalInput): Evaluation {
  const { area, from, to, forestChangePct, intendedUse } = input;
  const alerts: Alert[] = [];
  const measuredHa = polygonAreaHa(area.coords);

  // R1 — PRODES: supressão por corte raso dentro do período escolhido
  const prodesIn = (area.prodes ?? []).filter((p) => p.year >= from && p.year <= to);
  const prodesHa = prodesIn.reduce((s, p) => s + p.ha, 0);
  const prodesPct = area.totalHa ? (prodesHa / area.totalHa) * 100 : 0;
  if (prodesHa > 0) {
    const red = prodesHa >= THRESHOLDS.prodesRedHa || prodesPct >= THRESHOLDS.prodesRedPct;
    alerts.push({
      id: "prodes",
      rule: "R1 · Supressão de vegetação (PRODES)",
      level: red ? "vermelho" : "amarelo",
      title: red
        ? "Supressão de vegetação relevante registrada"
        : "Supressão de vegetação registrada",
      detail:
        "Há registros de corte raso dentro da área no período. Isso não define legalidade: a supressão pode ter sido autorizada. É preciso conferir autorizações e o CAR.",
      evidence: `${prodesIn.length} registro(s) (${prodesIn.map((p) => p.year).join(", ")}), ${fmt(prodesHa)} ha = ${fmt(prodesPct)}% da área.`,
      sourceIds: ["prodes"],
      kind: "fato",
      confidence: "alta",
    });
  }

  // R2 — Perda de cobertura nativa (MapBiomas)
  const loss = -forestChangePct;
  if (loss >= THRESHOLDS.forestLossYellowPct) {
    alerts.push({
      id: "perda-cobertura",
      rule: "R2 · Perda de vegetação nativa (MapBiomas)",
      level: "amarelo",
      title: "Perda de vegetação nativa no período",
      detail:
        "A vegetação nativa diminuiu. Isso indica mudança de uso da terra, não necessariamente irregularidade.",
      evidence: `Variação de ${fmt(forestChangePct)}% entre ${from} e ${to}.`,
      sourceIds: ["mapbiomas"],
      kind: "fato",
      confidence: "media",
    });
  }

  // R3 — Embargos ambientais
  for (const e of area.embargoes ?? []) {
    alerts.push({
      id: `embargo-${e.year}`,
      rule: "R3 · Embargo ambiental",
      level: e.active ? "vermelho" : "amarelo",
      title: e.active ? "Embargo ambiental ativo" : "Embargo ambiental anterior",
      detail: e.active
        ? "Há embargo vigente sobre parte da área. Negociar o imóvel nessa condição exige análise jurídica."
        : "Houve embargo já encerrado. Vale confirmar o motivo e se as pendências foram sanadas.",
      evidence: `Embargo de ${e.year} sobre ${fmt(e.ha)} ha (${e.active ? "ativo" : "encerrado"}).`,
      sourceIds: ["ibama"],
      kind: "fato",
      confidence: "alta",
    });
  }

  // R4 — CAR: situação cadastral e sobreposições
  const car = area.car;
  if (car) {
    if (car.status === "cancelado" || car.status === "suspenso") {
      alerts.push({
        id: "car-status",
        rule: "R4 · Situação do CAR",
        level: "vermelho",
        title: `CAR ${car.status}`,
        detail:
          "O cadastro não está em situação regular, o que pode impedir a regularização ambiental do imóvel.",
        evidence: `Situação: ${car.status} (código ${car.code}).`,
        sourceIds: ["car"],
        kind: "fato",
        confidence: "alta",
      });
    } else if (car.status === "pendente" || car.status === "nao_encontrado") {
      alerts.push({
        id: "car-status",
        rule: "R4 · Situação do CAR",
        level: "amarelo",
        title: car.status === "pendente" ? "CAR pendente de análise" : "CAR não encontrado",
        detail:
          car.status === "pendente"
            ? "O cadastro foi declarado, mas ainda não foi analisado: as informações são autodeclaradas."
            : "Não localizamos cadastro para a área. Pode ser ausência de CAR ou falha na busca; confirmar com o vendedor.",
        evidence: `Situação: ${car.status} (código ${car.code}).`,
        sourceIds: ["car"],
        kind: "fato",
        confidence: "alta",
      });
    }
    if (car.overlaps.length > 0) {
      alerts.push({
        id: "car-sobreposicao",
        rule: "R4 · Sobreposição no CAR",
        level: "vermelho",
        title: "Sobreposição com área protegida ou outro cadastro",
        detail:
          "A área declarada se sobrepõe a outra delimitação, o que costuma indicar erro ou disputa fundiária.",
        evidence: `Sobreposições: ${car.overlaps.join("; ")}.`,
        sourceIds: ["car"],
        kind: "fato",
        confidence: "alta",
      });
    }

    // R5 — Inconsistência entre área declarada e área medida (indício de fraude documental)
    const diffPct = measuredHa ? (Math.abs(car.declaredHa - measuredHa) / measuredHa) * 100 : 0;
    if (diffPct > THRESHOLDS.areaMismatchPct) {
      alerts.push({
        id: "area-divergente",
        rule: "R5 · Área declarada x área medida",
        level: "amarelo",
        title: "Área declarada diverge da área do polígono",
        detail:
          "A diferença pode ser erro de georreferenciamento, mas também é um padrão usado para subdeclarar ou superdeclarar o imóvel. Exige conferência do memorial descritivo.",
        evidence: `Declarado: ${fmt(car.declaredHa)} ha · Medido no polígono: ${fmt(measuredHa)} ha · diferença de ${fmt(diffPct)}%.`,
        sourceIds: ["car"],
        kind: "fato",
        confidence: "alta",
      });
    }
  }

  // R6 — Cadastro de empregadores
  for (const l of area.laborRecords ?? []) {
    const owner = area.owners?.find((o) => o.id === l.ownerId);
    alerts.push({
      id: `trabalho-${l.ownerId}`,
      rule: "R6 · Legislação trabalhista",
      level: "vermelho",
      title: "Proprietário anterior em cadastro trabalhista",
      detail:
        "Um dos proprietários aparece em cadastro por infração trabalhista grave. Isso afeta due diligence e reputação.",
      evidence: `${owner?.name ?? "Proprietário"} · ${l.year}: ${l.description}`,
      sourceIds: ["mte", "sigef"],
      kind: "fato",
      confidence: "media",
    });
  }

  // R7 — Rotatividade de proprietários (hipótese)
  const owners = area.owners ?? [];
  const transferYears = owners
    .slice(1)
    .map((o) => o.fromYear)
    .sort((a, b) => a - b);
  for (let i = 0; i + THRESHOLDS.ownerTransfers - 1 < transferYears.length; i++) {
    const span = transferYears[i + THRESHOLDS.ownerTransfers - 1]! - transferYears[i]!;
    if (span <= THRESHOLDS.ownerWindowYears) {
      alerts.push({
        id: "rotatividade",
        rule: "R7 · Rotatividade de proprietários",
        level: "amarelo",
        title: "Trocas frequentes de proprietário",
        detail:
          "Muitas transferências em pouco tempo podem ocorrer em regularizações oportunistas ou ocupações irregulares, mas também em negócios legítimos. É um sinal para investigar, não uma conclusão.",
        evidence: `${THRESHOLDS.ownerTransfers} transferências entre ${transferYears[i]} e ${transferYears[i + THRESHOLDS.ownerTransfers - 1]}.`,
        sourceIds: ["sigef"],
        kind: "hipotese",
        confidence: "baixa",
      });
      break;
    }
  }

  // R8 — Uso anterior com possível passivo ou exigência de autorização (hipótese)
  const seen = new Set<string>();
  for (const o of owners) {
    const info = ACTIVITY_INFO[o.activity];
    if (info.category === "neutra" || seen.has(o.activity)) continue;
    seen.add(o.activity);
    const period = `${o.fromYear}–${o.toYear ?? "atual"}`;
    const useNote =
      intendedUse === "nao_informado"
        ? ""
        : ` Uso pretendido informado: ${INTENDED_USE_LABEL[intendedUse]}.`;
    alerts.push({
      id: `uso-${o.activity}`,
      rule: "R8 · Uso anterior da propriedade",
      level: "amarelo",
      title: `Uso anterior: ${info.label}`,
      detail: `${info.concern}${useNote} Recomendação: ${info.recommendation}`,
      evidence: `${o.name} (${period}) · atividade: ${info.label}.`,
      sourceIds: ["sigef"],
      kind: "hipotese",
      confidence: info.confidence,
    });
  }

  // R9 — Convergência: duas fontes independentes apontando para o mesmo problema
  const activeEmbargo = (area.embargoes ?? []).some((e) => e.active);
  if (loss >= THRESHOLDS.forestLossConvergePct && (prodesHa > 0 || activeEmbargo)) {
    alerts.push({
      id: "convergencia",
      rule: "R9 · Convergência de fontes",
      level: "vermelho",
      title: "Fontes independentes apontam para desmatamento",
      detail:
        "A perda de vegetação medida por cobertura do solo coincide com registro de supressão ou embargo. Quando fontes diferentes concordam, a confiança do alerta aumenta.",
      evidence: `Perda de ${fmt(loss)}% da vegetação nativa e ${prodesHa > 0 ? `${fmt(prodesHa)} ha em registros PRODES` : "embargo ativo"}.`,
      sourceIds: ["mapbiomas", activeEmbargo && prodesHa === 0 ? "ibama" : "prodes"],
      kind: "fato",
      confidence: "alta",
    });
  }

  const order = { vermelho: 0, amarelo: 1 } as const;
  alerts.sort((a, b) => order[a.level] - order[b.level]);

  const consulted = consultedSources(area);
  const notConsulted = CORE_SOURCES.filter((s) => !consulted.includes(s));
  const names = (ids: SourceId[]) => ids.map((s) => SOURCES[s].name.split(" (")[0]).join(", ");

  let level: OverallLevel;
  let summary: string;
  if (alerts.some((a) => a.level === "vermelho")) {
    level = "vermelho";
    summary = "Há indícios relevantes que justificam investigação antes de qualquer negociação.";
  } else if (alerts.length > 0) {
    level = "amarelo";
    summary = "Há pontos que merecem atenção ou verificação adicional.";
  } else if (notConsulted.length === 0) {
    level = "normal";
    summary = `Nenhuma irregularidade nas fontes consultadas (${names(consulted.filter((s) => CORE_SOURCES.includes(s)))}). Isso indica ausência de registros, não garantia de regularidade.`;
  } else {
    level = "sem_dados";
    summary = `Dados insuficientes: ${names(notConsulted)} não foram consultadas. A ausência de dados não indica regularidade.`;
  }
  if (notConsulted.length > 0 && level !== "sem_dados") {
    summary += ` Atenção: ${names(notConsulted)} não foram consultadas.`;
  }

  return { level, alerts, consulted, notConsulted, summary };
}

export const LEVEL_LABEL: Record<OverallLevel, string> = {
  vermelho: "Vermelho",
  amarelo: "Amarelo",
  normal: "Normal",
  sem_dados: "Sem dados suficientes",
};
