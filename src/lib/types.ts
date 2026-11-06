// Modelo de domínio do Território Vivo.
// Todo dado carrega a fonte (sourceIds) e o status da fonte ("simulated" | "real"),
// para que a interface nunca apresente dado simulado como fato.

export type DataStatus = "simulated" | "real";

export type SourceId = "esri" | "prodes" | "mapbiomas" | "car" | "ibama" | "mte" | "sigef" | "ods";

export type Source = {
  id: SourceId;
  name: string;
  org: string;
  /** "real" = dado efetivamente obtido da fonte; "simulated" = valor fictício de demonstração. */
  status: DataStatus;
  /** Página institucional de referência (não é consultada em tempo real pelo MVP). */
  url: string;
  note: string;
};

export type Cls = "forest" | "pasture" | "crop" | "urban";

export type ActivityKey =
  | "pecuaria_extensiva"
  | "agrofloresta"
  | "madeireira"
  | "industria_quimica"
  | "garimpo"
  | "posto_combustivel"
  | "sem_atividade";

export type IntendedUse =
  "nao_informado" | "agropecuaria" | "industrial_data_center" | "residencial";

export type Owner = {
  id: string;
  /** Nomes são FICTÍCIOS em todo o conjunto de demonstração. */
  name: string;
  kind: "pessoa_juridica" | "pessoa_fisica";
  fromYear: number;
  toYear?: number;
  activity: ActivityKey;
};

export type CarStatus = "ativo" | "pendente" | "suspenso" | "cancelado" | "nao_encontrado";

export type CarRecord = {
  status: CarStatus;
  /** Identificador FICTÍCIO (prefixo SIM-), nunca um número real de CAR. */
  code: string;
  declaredHa: number;
  /** Sobreposições detectadas, ex.: "Terra Indígena (fictícia)". */
  overlaps: string[];
};

export type Embargo = { year: number; ha: number; active: boolean };

export type LaborRecord = { ownerId: string; year: number; description: string };

export type Positive = {
  id: string;
  text: string;
  sourceIds: SourceId[];
  ods: number[];
  confidence: Confidence;
};

export type Confidence = "alta" | "media" | "baixa";

export type Area = {
  id: string;
  name: string;
  where: string;
  /** Área do polígono em hectares (calculada a partir das coordenadas). */
  totalHa: number;
  coords: [number, number][];
  // Parâmetros da série SIMULADA de cobertura (substituir por MapBiomas real).
  f0: number;
  f1: number;
  crop: number;
  urban: number;
  pivot: number;
  seed: number;
  /** undefined = fonte NÃO consultada para esta área. [] = consultada, sem registros. */
  prodes?: { year: number; ha: number }[];
  car?: CarRecord;
  embargoes?: Embargo[];
  owners?: Owner[];
  laborRecords?: LaborRecord[];
  positives?: Positive[];
};

export type AlertLevel = "vermelho" | "amarelo";
export type OverallLevel = AlertLevel | "normal" | "sem_dados";

export type Alert = {
  id: string;
  rule: string;
  level: AlertLevel;
  title: string;
  detail: string;
  /** Números/fatos que sustentam o alerta. */
  evidence: string;
  sourceIds: SourceId[];
  /** "fato" = vem direto de um registro; "hipotese" = inferência que exige verificação. */
  kind: "fato" | "hipotese";
  confidence: Confidence;
};

export type Evaluation = {
  level: OverallLevel;
  alerts: Alert[];
  consulted: SourceId[];
  notConsulted: SourceId[];
  summary: string;
};

export type EvalInput = {
  area: Area;
  from: number;
  to: number;
  /** Variação percentual de vegetação nativa no período (negativa = perda). */
  forestChangePct: number;
  intendedUse: IntendedUse;
};
