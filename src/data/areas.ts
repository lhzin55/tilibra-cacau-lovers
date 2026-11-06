import { polygonAreaHa } from "@/lib/geo";
import type { Area } from "@/lib/types";

// =====================================================================
// DADOS DE DEMONSTRAÇÃO — TODOS FICTÍCIOS.
// Limites, proprietários, empresas, códigos de CAR, embargos e registros são
// inventados para ilustrar os mecanismos. Nada aqui descreve imóveis ou
// pessoas reais. Substituir por fontes reais antes de qualquer uso prático.
// =====================================================================

const box = (lat: number, lng: number, d: number): [number, number][] => [
  [lat + d, lng - d * 1.3],
  [lat + d * 0.8, lng + d * 1.2],
  [lat - d, lng + d],
  [lat - d * 0.9, lng - d * 1.1],
];

function make(a: Omit<Area, "totalHa">): Area {
  // A área vem da geometria, nunca de um número digitado à mão.
  return { ...a, totalHa: Math.round(polygonAreaHa(a.coords)) };
}

export const AREAS: Area[] = [
  make({
    id: "a1",
    name: "Gleba A (demonstração)",
    where: "Altamira (PA) · Transamazônica",
    coords: box(-3.33, -52.55, 0.012),
    f0: 0.96,
    f1: 0.42,
    crop: 0.06,
    urban: 0.01,
    pivot: 2010,
    seed: 3,
    prodes: [
      { year: 2019, ha: 38 },
      { year: 2021, ha: 44 },
      { year: 2024, ha: 31 },
    ],
    car: { status: "ativo", code: "SIM-PA-0001", declaredHa: 620, overlaps: [] },
    embargoes: [{ year: 2021, ha: 38, active: true }],
    owners: [
      {
        id: "a1-o1",
        name: "Agropecuária Fictícia Alfa Ltda",
        kind: "pessoa_juridica",
        fromYear: 2003,
        toYear: 2012,
        activity: "pecuaria_extensiva",
      },
      {
        id: "a1-o2",
        name: "Pessoa física fictícia B",
        kind: "pessoa_fisica",
        fromYear: 2012,
        toYear: 2016,
        activity: "pecuaria_extensiva",
      },
      {
        id: "a1-o3",
        name: "Madeireira Fictícia Beta Ltda",
        kind: "pessoa_juridica",
        fromYear: 2016,
        toYear: 2019,
        activity: "madeireira",
      },
      {
        id: "a1-o4",
        name: "Pessoa física fictícia C",
        kind: "pessoa_fisica",
        fromYear: 2019,
        activity: "pecuaria_extensiva",
      },
    ],
    laborRecords: [
      {
        ownerId: "a1-o3",
        year: 2018,
        description: "Inclusão no cadastro de empregadores (registro fictício)",
      },
    ],
    positives: [],
  }),
  make({
    id: "a2",
    name: "Gleba B (demonstração)",
    where: "Altamira (PA) · margem do Xingu",
    coords: box(-3.42, -52.18, 0.009),
    f0: 0.9,
    f1: 0.82,
    crop: 0.08,
    urban: 0,
    pivot: 2005,
    seed: 11,
    prodes: [],
    car: { status: "ativo", code: "SIM-PA-0002", declaredHa: 430, overlaps: [] },
    embargoes: [],
    owners: [
      {
        id: "a2-o1",
        name: "Fazenda Fictícia Gama Ltda",
        kind: "pessoa_juridica",
        fromYear: 1998,
        activity: "agrofloresta",
      },
    ],
    laborRecords: [],
    positives: [
      {
        id: "a2-p1",
        text: "Sistema agroflorestal de cacau sobre pastagem recuperada, declarado no cadastro (registro fictício).",
        sourceIds: ["car"],
        ods: [15, 12],
        confidence: "media",
      },
      {
        id: "a2-p2",
        text: "Nenhum registro no cadastro de empregadores nos últimos anos (consulta fictícia).",
        sourceIds: ["mte"],
        ods: [8],
        confidence: "media",
      },
    ],
  }),
  make({
    id: "a3",
    name: "Lote C (demonstração)",
    where: "Altamira (PA) · vicinal sul",
    coords: box(-3.55, -52.4, 0.007),
    f0: 0.88,
    f1: 0.74,
    crop: 0.18,
    urban: 0.04,
    pivot: 2017,
    seed: 19,
    prodes: [{ year: 2022, ha: 21 }],
    car: { status: "pendente", code: "SIM-PA-0003", declaredHa: 255, overlaps: [] },
    embargoes: [],
    owners: [
      {
        id: "a3-o1",
        name: "Química Fictícia Delta Ltda",
        kind: "pessoa_juridica",
        fromYear: 2009,
        toYear: 2021,
        activity: "industria_quimica",
      },
      {
        id: "a3-o2",
        name: "Pessoa física fictícia D",
        kind: "pessoa_fisica",
        fromYear: 2021,
        activity: "sem_atividade",
      },
    ],
    laborRecords: [],
    positives: [
      {
        id: "a3-p1",
        text: "Proposta de recomposição de área de preservação permanente registrada no cadastro (registro fictício).",
        sourceIds: ["car"],
        ods: [15, 13],
        confidence: "baixa",
      },
    ],
  }),
  make({
    id: "a4",
    name: "Lote D (demonstração)",
    where: "Altamira (PA) · ramal norte",
    coords: box(-3.2, -52.3, 0.008),
    f0: 0.93,
    f1: 0.86,
    crop: 0.03,
    urban: 0,
    pivot: 2012,
    seed: 27,
    // Propositalmente sem PRODES, CAR, embargos e cadeia dominial: mostra que
    // ausência de dado NÃO é tratada como regularidade.
  }),
];

export const DEFAULT_AREA_ID = AREAS[0]!.id;
