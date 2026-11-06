import { z } from "zod";
import { SOURCES } from "@/data/sources";
import { AREAS } from "@/data/areas";
import { evaluateArea } from "@/lib/alerts";
import { forestChangePct, mixAt } from "@/lib/simulation";
import type { Area, Confidence, Evaluation, IntendedUse, SourceId } from "@/lib/types";

// ---------------------------------------------------------------------------
// Camada de IA do Território Vivo (Suporte a Microsoft Azure AI Foundry & OpenAI).
//
// A IA NÃO decide o nível de alerta (isso é do motor de regras determinístico).
// Ela interpreta e relaciona os fatos já levantados: explica os riscos em
// linguagem clara, aponta o que investigar e separa fato de hipótese.
//
// Salvaguardas:
//  - o servidor recalcula os fatos; o cliente nunca envia dados para a IA;
//  - a resposta é validada (zod) e itens que citam fonte inexistente são descartados;
//  - sem chave, sem internet ou com erro do provedor, devolve explicação por
//    regras, claramente identificada (provider = "regras");
//  - as credenciais vivem apenas em variáveis de ambiente do servidor (.env).
// ---------------------------------------------------------------------------

export type AiFacts = ReturnType<typeof buildFacts>;

export function buildFacts(area: Area, from: number, to: number, intendedUse: IntendedUse) {
  const fc = forestChangePct(area, from, to);
  const evaluation = evaluateArea({ area, from, to, forestChangePct: fc, intendedUse });
  const usedSources = new Set<SourceId>([
    ...evaluation.consulted,
    ...evaluation.alerts.flatMap((a) => a.sourceIds),
  ]);
  for (const p of area.positives ?? []) p.sourceIds.forEach((s) => usedSources.add(s));
  return {
    area: { id: area.id, name: area.name, where: area.where, medidaHa: area.totalHa },
    periodo: { de: from, ate: to },
    usoPretendido: intendedUse,
    vegetacaoNativaHa: {
      [from]: mixAt(area, from).forest,
      [to]: mixAt(area, to).forest,
      variacaoPct: Number(fc.toFixed(1)),
    },
    car: area.car ?? null,
    proprietarios: (area.owners ?? []).map((o) => ({
      nome: o.name,
      de: o.fromYear,
      ate: o.toYear ?? "atual",
      atividade: o.activity,
    })),
    avaliacao: {
      nivel: evaluation.level,
      resumo: evaluation.summary,
      fontesConsultadas: evaluation.consulted,
      fontesNaoConsultadas: evaluation.notConsulted,
      alertas: evaluation.alerts.map((a) => ({
        regra: a.rule,
        nivel: a.level,
        titulo: a.title,
        evidencia: a.evidence,
        tipo: a.kind,
        confianca: a.confidence,
        fontes: a.sourceIds,
      })),
    },
    pontosPositivos: (area.positives ?? []).map((p) => ({
      texto: p.text,
      fontes: p.sourceIds,
      ods: p.ods,
    })),
    fontes: [...usedSources].map((id) => ({
      id,
      nome: SOURCES[id].name,
      status: SOURCES[id].status,
    })),
    _evaluation: evaluation,
  };
}

const ItemSchema = z.object({
  text: z.string().min(3),
  type: z.enum(["fato", "hipotese"]),
  sourceIds: z.array(z.string()).default([]),
  confidence: z.enum(["alta", "media", "baixa"]).default("media"),
});

export const AnalysisSchema = z.object({
  summary: z.string().min(3),
  findings: z.array(ItemSchema).default([]),
  positives: z
    .array(z.object({ text: z.string().min(3), sourceIds: z.array(z.string()).default([]) }))
    .default([]),
  nextSteps: z.array(z.string()).default([]),
  limitations: z.string().default(""),
});

export type Analysis = {
  summary: string;
  findings: {
    text: string;
    type: "fato" | "hipotese";
    sourceIds: SourceId[];
    confidence: Confidence;
  }[];
  positives: { text: string; sourceIds: SourceId[] }[];
  nextSteps: string[];
  limitations: string;
};

export type AnalysisResult = {
  provider: "azure" | "openai" | "regras";
  model?: string;
  analysis: Analysis;
  /** Itens descartados por citarem fonte inexistente ou não citarem fonte. */
  dropped: number;
  notice?: string;
  hasSimulatedData: boolean;
};

export function buildMessages(facts: AiFacts) {
  const { _evaluation: _ignored, ...payload } = facts;
  void _ignored;
  const system = [
    "Você é um analista sênior de due diligence territorial e ambiental na Amazônia.",
    "Você recebe FATOS estruturados em JSON. Sua tarefa é interpretar e correlacionar esses dados em português claro e objetivo.",
    "DIRETRIZES FUNDAMENTAIS:",
    "1. Use SOMENTE os dados e fontes fornecidos no JSON. Não invente fatos, nomes, números, órgãos ou leis.",
    "2. Cada item em `findings` e `positives` DEVE citar em `sourceIds` os identificadores que existem na lista `fontes`.",
    '3. Classifique cada finding como "fato" (registro comprovado) ou "hipotese" (inferência que exige vistoria de campo).',
    "4. NUNCA afirme categoricamente que o solo está contaminado ou que o imóvel é ilegal. Aponte indícios e recomende averiguações cabíveis.",
    '5. Fontes com status "simulated" são dados de demonstração: mencione isso em `limitations`.',
    "6. Ausência de registro negativo não é atestado de regularidade.",
    "7. Relacione o histórico anterior do imóvel ao uso pretendido pelo interessado.",
    "8. Responda ESTRITAMENTE em formato JSON compatível com o schema.",
    'Formato esperado: {"summary": string, "findings": [{"text": string, "type": "fato"|"hipotese", "sourceIds": string[], "confidence": "alta"|"media"|"baixa"}], "positives": [{"text": string, "sourceIds": string[]}], "nextSteps": string[], "limitations": string}',
  ].join("\n");
  return [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(payload) },
  ];
}

/** Remove itens sem fonte válida e filtra ids inexistentes. */
export function sanitizeAnalysis(
  raw: z.infer<typeof AnalysisSchema>,
  allowed: Set<string>,
): { analysis: Analysis; dropped: number } {
  let dropped = 0;
  const clean = (ids: string[]) => ids.filter((id): id is SourceId => allowed.has(id));
  const findings: Analysis["findings"] = [];
  for (const f of raw.findings) {
    const ids = clean(f.sourceIds);
    if (ids.length === 0) {
      dropped++;
      continue;
    }
    findings.push({ text: f.text, type: f.type, sourceIds: ids, confidence: f.confidence });
  }
  const positives: Analysis["positives"] = [];
  for (const p of raw.positives) {
    const ids = clean(p.sourceIds);
    if (ids.length === 0) {
      dropped++;
      continue;
    }
    positives.push({ text: p.text, sourceIds: ids });
  }
  return {
    analysis: {
      summary: raw.summary,
      findings,
      positives,
      nextSteps: raw.nextSteps,
      limitations: raw.limitations,
    },
    dropped,
  };
}

const NEXT_STEP: Record<string, string> = {
  prodes: "Conferir se a supressão registrada tinha autorização e se consta no CAR.",
  embargo: "Consultar a situação jurídica do embargo no órgão ambiental.",
  "car-status":
    "Solicitar ao vendedor a comprovação da situação do CAR e acompanhar a análise do cadastro.",
  "car-sobreposicao":
    "Pedir o memorial descritivo e verificar a sobreposição junto ao órgão fundiário.",
  "area-divergente":
    "Conferir matrícula e memorial descritivo para esclarecer a diferença de área.",
  trabalho: "Incluir a verificação trabalhista na due diligence jurídica.",
  rotatividade: "Reconstituir a cadeia dominial completa em cartório.",
  uso: "Solicitar avaliação ambiental preliminar do terreno conforme o uso anterior.",
  convergencia: "Priorizar vistoria de campo, pois fontes independentes concordam.",
  "perda-cobertura": "Comparar imagens de satélite de datas diferentes para entender a mudança.",
};

export function fallbackAnalysis(ev: Evaluation, area: Area, extra?: string): Analysis {
  const steps = new Set<string>();
  for (const a of ev.alerts) {
    const key = Object.keys(NEXT_STEP).find((k) => a.id.startsWith(k));
    if (key) steps.add(NEXT_STEP[key]!);
  }
  if (ev.notConsulted.length)
    steps.add("Consultar as fontes que ainda não foram consultadas antes de concluir.");
  return {
    summary: ev.summary,
    findings: ev.alerts.map((a) => ({
      text: `${a.title}. ${a.evidence}`,
      type: a.kind,
      sourceIds: a.sourceIds,
      confidence: a.confidence,
    })),
    positives: (area.positives ?? []).map((p) => ({ text: p.text, sourceIds: p.sourceIds })),
    nextSteps: [...steps],
    limitations:
      "Explicação gerada por regras determinísticas auditáveis (sem IA generativa)." +
      (extra ? ` ${extra}` : "") +
      " Dados de demonstração são fictícios.",
  };
}

// Limite de uso simples para evitar excessos em apresentações compartilhadas
const hits: number[] = [];
export function allowRequest(now = Date.now(), max = 20, windowMs = 60_000): boolean {
  while (hits.length && now - hits[0]! > windowMs) hits.shift();
  if (hits.length >= max) return false;
  hits.push(now);
  return true;
}
export function _resetRateLimit() {
  hits.length = 0;
}

export type Env = {
  // Azure AI Foundry / Azure OpenAI
  FOUNDRY_PROJECT_ENDPOINT?: string | undefined;
  FOUNDRY_API_KEY?: string | undefined;
  FOUNDRY_AGENT_NAME?: string | undefined;
  FOUNDRY_API_VERSION?: string | undefined;

  AZURE_OPENAI_ENDPOINT?: string | undefined;
  AZURE_OPENAI_KEY?: string | undefined;
  AZURE_OPENAI_API_KEY?: string | undefined;
  AZURE_OPENAI_DEPLOYMENT?: string | undefined;
  AZURE_OPENAI_DEPLOYMENT_NAME?: string | undefined;
  AZURE_OPENAI_API_VERSION?: string | undefined;

  // OpenAI padrão
  OPENAI_API_KEY?: string | undefined;
  OPENAI_MODEL?: string | undefined;
  OPENAI_BASE_URL?: string | undefined;

  // Configurações gerais
  OPENAI_TEMPERATURE?: string | undefined;
  AI_TIMEOUT_MS?: string | undefined;
};

export async function runAnalysis(
  facts: AiFacts,
  area: Area,
  opts: { env: Env; fetchImpl?: typeof fetch },
): Promise<AnalysisResult> {
  const { env } = opts;
  const ev = facts._evaluation;
  const hasSimulatedData = facts.fontes.some((f) => f.status === "simulated");
  const rules = (notice: string): AnalysisResult => ({
    provider: "regras",
    analysis: fallbackAnalysis(ev, area, notice),
    dropped: 0,
    notice,
    hasSimulatedData,
  });

  const rawEndpoint = (env.FOUNDRY_PROJECT_ENDPOINT || env.AZURE_OPENAI_ENDPOINT)?.trim();
  const rawKey = (env.FOUNDRY_API_KEY || env.AZURE_OPENAI_KEY || env.AZURE_OPENAI_API_KEY)?.trim();
  const rawDeployment = (
    env.AZURE_OPENAI_DEPLOYMENT ||
    env.AZURE_OPENAI_DEPLOYMENT_NAME ||
    env.FOUNDRY_AGENT_NAME
  )?.trim();
  const azureApiVersion =
    (env.FOUNDRY_API_VERSION || env.AZURE_OPENAI_API_VERSION)?.trim() || "2024-06-01";

  const standardKey = env.OPENAI_API_KEY?.trim();

  const isAzure = Boolean(rawEndpoint && rawKey);
  const isOpenAI = Boolean(standardKey);

  if (!isAzure && !isOpenAI) {
    return rules(
      "IA generativa desativada: configure FOUNDRY_API_KEY / AZURE_OPENAI_KEY no arquivo .env.",
    );
  }

  if (!allowRequest()) {
    return rules("Muitas análises em pouco tempo. Aguarde um minuto e tente novamente.");
  }

  // Modelos de raciocínio (ex: gpt-5-mini) podem levar até 40s
  const timeoutMs = Number(env.AI_TIMEOUT_MS) > 0 ? Number(env.AI_TIMEOUT_MS) : 55_000;
  const doFetch = opts.fetchImpl ?? fetch;
  const messages = buildMessages(facts);

  let url: string;
  let headers: Record<string, string>;
  let modelOrDeployment: string;
  let providerType: "azure" | "openai";

  if (isAzure) {
    providerType = "azure";
    // Mapeia agente do foundry para gpt-5-mini caso necessário
    modelOrDeployment =
      !rawDeployment || rawDeployment === "agente-classificador" ? "gpt-5-mini" : rawDeployment;

    try {
      const parsedUrl = new URL(rawEndpoint!);
      const origin = parsedUrl.origin;
      if (rawEndpoint!.includes("/chat/completions")) {
        url = rawEndpoint!.includes("api-version=")
          ? rawEndpoint!
          : `${rawEndpoint}?api-version=${azureApiVersion}`;
      } else {
        url = `${origin}/openai/deployments/${modelOrDeployment}/chat/completions?api-version=2024-06-01`;
      }
    } catch {
      url = `${rawEndpoint}/openai/deployments/${modelOrDeployment}/chat/completions?api-version=2024-06-01`;
    }

    headers = {
      "content-type": "application/json",
      "api-key": rawKey!,
    };
  } else {
    providerType = "openai";
    const base = (env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
    modelOrDeployment = env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    url = `${base}/chat/completions`;
    headers = {
      "content-type": "application/json",
      authorization: `Bearer ${standardKey}`,
    };
  }

  const call = async (withJsonMode: boolean) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const body: {
        model?: string;
        messages: typeof messages;
        response_format?: { type: "json_object" };
        temperature?: number;
        max_completion_tokens?: number;
      } = { messages, max_completion_tokens: 3000 };

      if (!isAzure) {
        body.model = modelOrDeployment;
      }
      if (withJsonMode) {
        body.response_format = { type: "json_object" };
      }
      if (env.OPENAI_TEMPERATURE) {
        body.temperature = Number(env.OPENAI_TEMPERATURE);
      }

      return await doFetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await call(true);
    if (res.status === 400) {
      // Tenta novamente sem response_format caso a API rejeite
      res = await call(false);
    }
    if (!res.ok) {
      const why =
        res.status === 401
          ? "chave de API inválida ou sem permissão"
          : res.status === 404
            ? "deployment ou endpoint não encontrado (verifique AZURE_OPENAI_DEPLOYMENT e AZURE_OPENAI_ENDPOINT)"
            : res.status === 429
              ? "limite de cota atingido na conta Azure/OpenAI"
              : `erro HTTP ${res.status}`;
      return rules(
        `Não foi possível consultar o agente IA (${why}). Exibindo relatório por regras auditáveis.`,
      );
    }

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    let content = json.choices?.[0]?.message?.content ?? "";
    content = content
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    const parsed = AnalysisSchema.safeParse(JSON.parse(content));
    if (!parsed.success) {
      return rules(
        "A IA respondeu fora do formato esperado. Exibindo relatório por regras auditáveis.",
      );
    }

    const allowed = new Set<string>(facts.fontes.map((f) => f.id));
    const { analysis, dropped } = sanitizeAnalysis(parsed.data, allowed);
    return {
      provider: providerType,
      model: modelOrDeployment,
      analysis,
      dropped,
      hasSimulatedData,
    };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return rules(
      aborted
        ? "O agente IA demorou além do tempo limite (timeout). Exibindo relatório por regras auditáveis."
        : "Sem conexão com o endpoint da IA. Exibindo relatório por regras auditáveis.",
    );
  }
}

export function findArea(id: string): Area | undefined {
  return AREAS.find((a) => a.id === id);
}
