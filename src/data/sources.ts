import type { Source, SourceId } from "@/lib/types";

// Estado honesto de cada fonte no MVP. Para marcar uma fonte como integrada de
// verdade, troque status para "real" SOMENTE depois de implementar a coleta.
export const SOURCES: Record<SourceId, Source> = {
  esri: {
    id: "esri",
    name: "Imagem de satélite histórica (Esri Wayback e Landsat)",
    org: "Esri World Imagery Wayback · USGS/NASA Landsat via Microsoft Planetary Computer",
    status: "real",
    url: "https://livingatlas.arcgis.com/wayback/",
    note: "Imagem real que muda com o ano: Esri Wayback a partir de 2014; Landsat (30 m) de 1985 a 2013. Requer internet. A data exata de captura varia por local.",
  },
  prodes: {
    id: "prodes",
    name: "PRODES (desmatamento por corte raso)",
    org: "INPE / TerraBrasilis",
    status: "simulated",
    url: "https://terrabrasilis.dpi.inpe.br/",
    note: "Registros fictícios de demonstração. Integração real pendente.",
  },
  mapbiomas: {
    id: "mapbiomas",
    name: "MapBiomas (cobertura e uso da terra)",
    org: "MapBiomas",
    status: "simulated",
    url: "https://brasil.mapbiomas.org/",
    note: "Série gerada por modelo matemático, não é dado do MapBiomas. Integração real pendente.",
  },
  car: {
    id: "car",
    name: "CAR (Cadastro Ambiental Rural)",
    org: "SICAR / Serviço Florestal Brasileiro",
    status: "simulated",
    url: "https://www.car.gov.br/",
    note: "Registros fictícios (códigos SIM-). Integração real pendente.",
  },
  ibama: {
    id: "ibama",
    name: "Embargos ambientais",
    org: "IBAMA",
    status: "simulated",
    url: "https://www.gov.br/ibama/",
    note: "Registros fictícios de demonstração.",
  },
  mte: {
    id: "mte",
    name: "Cadastro de empregadores (trabalho análogo ao de escravo)",
    org: "Ministério do Trabalho e Emprego",
    status: "simulated",
    url: "https://www.gov.br/trabalho-e-emprego/",
    note: "Registros fictícios de demonstração.",
  },
  sigef: {
    id: "sigef",
    name: "Cadeia dominial e uso anterior",
    org: "SIGEF/INCRA e cartórios",
    status: "simulated",
    url: "https://sigef.incra.gov.br/",
    note: "Proprietários e atividades fictícios. Exigiria acesso a matrículas e convênios.",
  },
  ods: {
    id: "ods",
    name: "Objetivos de Desenvolvimento Sustentável",
    org: "ONU · Agenda 2030",
    status: "real",
    url: "https://brasil.un.org/pt-br/sdgs",
    note: "Referência dos objetivos. O vínculo de cada iniciativa com uma ODS é feito pela equipe.",
  },
};

/** Fontes que precisam ter sido consultadas para uma área poder ser considerada "normal". */
export const CORE_SOURCES: SourceId[] = ["prodes", "mapbiomas", "car", "ibama"];
