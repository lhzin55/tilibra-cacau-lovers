import type { ActivityKey, Confidence } from "./types";

export type ActivityInfo = {
  label: string;
  /** "passivo" = pode deixar passivo ambiental no solo/água; "exploracao" = exige checar autorizações. */
  category: "passivo" | "exploracao" | "neutra";
  confidence: Confidence;
  concern: string;
  recommendation: string;
};

// Base de conhecimento por tipo de atividade anterior. É REGRA FIXA e auditável:
// descreve o que merece investigação, nunca afirma que há contaminação.
export const ACTIVITY_INFO: Record<ActivityKey, ActivityInfo> = {
  industria_quimica: {
    label: "Indústria química",
    category: "passivo",
    confidence: "media",
    concern:
      "Esse tipo de atividade pode deixar passivo ambiental no solo e na água subterrânea. Este sistema não tem evidência de contaminação: é um ponto a investigar.",
    recommendation:
      "Solicitar avaliação ambiental preliminar do terreno (histórico e amostragem de solo) antes de destinar a outro uso.",
  },
  garimpo: {
    label: "Garimpo",
    category: "passivo",
    confidence: "media",
    concern:
      "Garimpo pode estar associado a degradação de solo e a metais pesados (ex.: mercúrio) em cursos d'água. Sem evidência direta neste sistema.",
    recommendation:
      "Verificar licenças e solicitar avaliação ambiental com análise de solo e água.",
  },
  posto_combustivel: {
    label: "Posto de combustível",
    category: "passivo",
    confidence: "baixa",
    concern:
      "Postos podem gerar passivos por hidrocarbonetos no solo. Sem evidência direta neste sistema.",
    recommendation: "Consultar o órgão ambiental sobre licenciamento e eventual remediação.",
  },
  madeireira: {
    label: "Exploração madeireira",
    category: "exploracao",
    confidence: "baixa",
    concern:
      "A atividade madeireira exige autorizações de exploração e manejo. O sistema não confirma se elas existiam.",
    recommendation: "Pedir ao vendedor os documentos de autorização de exploração do período.",
  },
  pecuaria_extensiva: {
    label: "Pecuária extensiva",
    category: "neutra",
    confidence: "baixa",
    concern: "Uso comum na região; relevante principalmente se houve conversão de floresta.",
    recommendation: "Conferir APP e reserva legal no CAR.",
  },
  agrofloresta: {
    label: "Sistema agroflorestal",
    category: "neutra",
    confidence: "baixa",
    concern: "Sem risco específico associado por esta regra.",
    recommendation: "—",
  },
  sem_atividade: {
    label: "Sem atividade registrada",
    category: "neutra",
    confidence: "baixa",
    concern: "Sem risco específico associado por esta regra.",
    recommendation: "—",
  },
};

export const INTENDED_USE_LABEL = {
  nao_informado: "Não informado",
  agropecuaria: "Agropecuária",
  industrial_data_center: "Industrial / data center",
  residencial: "Residencial",
} as const;
