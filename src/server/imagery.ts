// ---------------------------------------------------------------------------
// Imagem de satélite REAL por ano.
//
// O mosaico "World Imagery" da Esri é uma foto única (a mais recente) e não
// aceita ano. Para mostrar como a área estava em cada época usamos:
//
//  - 2014 em diante: Esri World Imagery Wayback (arquivo datado de versões do
//    mosaico, URL pública, sem chave).
//  - 1985 a 2013 (e fallback para qualquer ano): Landsat Collection 2 (USGS)
//    servido pelo Microsoft Planetary Computer, que monta o mosaico sob demanda
//    a partir das cenas menos nubladas do ano, sem chave.
//
// Este módulo roda NO SERVIDOR (evita CORS e impede que o navegador use o
// servidor como proxy aberto). Ele só devolve o endereço dos tiles; as imagens
// são carregadas direto pelo navegador. Nada aqui é simulado.
//
// Importante: este arquivo não importa nada com alias "@/" para poder ser
// executado também por scripts/check-imagery.mjs.
// ---------------------------------------------------------------------------

export type ImagerySource = "auto" | "landsat";

export type ImageryResult =
  | {
      ok: true;
      provider: "wayback" | "landsat";
      requestedYear: number;
      tileUrl: string;
      maxNativeZoom: number;
      attribution: string;
      /** Texto curto para a legenda do mapa. */
      caption: string;
      /** Detalhes verificáveis para o usuário (data da cena, nuvens...). */
      details: string[];
    }
  | { ok: false; requestedYear: number; reason: string };

type FetchLike = typeof fetch;

export const WAYBACK_CONFIG_URL =
  "https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json";
export const WAYBACK_TILE_BASE =
  "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile";
export const PC_API = "https://planetarycomputer.microsoft.com/api";
export const LANDSAT_COLLECTION = "landsat-c2-l2";

export const MIN_YEAR = 1985;
export const MAX_YEAR = 2025;
/** A primeira versão do arquivo Wayback é de 2014-02-20. */
export const WAYBACK_FIRST_YEAR = 2014;

// --- utilidades --------------------------------------------------------------

const TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.value as T;
  const value = await load();
  cache.set(key, { at: now, value });
  return value;
}

export function _clearImageryCache() {
  cache.clear();
}

async function getJson<T>(
  f: FetchLike,
  url: string,
  init?: RequestInit,
  timeoutMs = 20_000,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await f(url, {
      ...init,
      signal: ctrl.signal,
      headers: { accept: "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${new URL(url).host}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Polígono GeoJSON (lng, lat, fechado) a partir de coordenadas [lat, lng]. */
export function toGeoJsonPolygon(coords: [number, number][]) {
  const ring = coords.map(([lat, lng]) => [lng, lat]);
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first]);
  return { type: "Polygon" as const, coordinates: [ring] };
}

// --- Esri Wayback ------------------------------------------------------------

export type WaybackRelease = { num: number; date: string };

export function parseWaybackConfig(cfg: unknown): WaybackRelease[] {
  if (!cfg || typeof cfg !== "object") return [];
  const out: WaybackRelease[] = [];
  for (const [key, value] of Object.entries(cfg as Record<string, { itemTitle?: unknown }>)) {
    if (!/^\d+$/.test(key)) continue;
    const m = /(\d{4}-\d{2}-\d{2})/.exec(String(value?.itemTitle ?? ""));
    if (m) out.push({ num: Number(key), date: m[1]! });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Última versão publicada até o fim do ano pedido (ou null se não houver). */
export function pickWaybackRelease(
  releases: WaybackRelease[],
  year: number,
): WaybackRelease | null {
  const limit = `${year}-12-31`;
  let best: WaybackRelease | null = null;
  for (const r of releases) if (r.date <= limit) best = r;
  return best;
}

async function resolveWayback(year: number, f: FetchLike): Promise<ImageryResult> {
  const cfg = await cached("wayback-config", () => getJson<unknown>(f, WAYBACK_CONFIG_URL));
  const release = pickWaybackRelease(parseWaybackConfig(cfg), year);
  if (!release)
    return {
      ok: false,
      requestedYear: year,
      reason: `O arquivo Esri Wayback não tem versão até ${year}.`,
    };
  return {
    ok: true,
    provider: "wayback",
    requestedYear: year,
    tileUrl: `${WAYBACK_TILE_BASE}/${release.num}/{z}/{y}/{x}`,
    maxNativeZoom: 17,
    attribution:
      "Imagens: Esri World Imagery Wayback (Esri, Maxar, Earthstar Geographics e colaboradores)",
    caption: `Esri Wayback · versão de ${release.date}`,
    details: [
      `Versão ${release.date} do mosaico World Imagery (data de publicação; a captura da imagem pode ser anterior).`,
      "Resolução varia por local (de ~0,3 m a 15 m).",
    ],
  };
}

// --- Landsat via Microsoft Planetary Computer ------------------------------------

type StacItem = {
  properties?: { datetime?: string; platform?: string; "eo:cloud_cover"?: number };
};

export function buildLandsatFilter(
  coords: [number, number][],
  year: number,
  maxCloud: number,
  excludeLandsat7 = false,
) {
  const args: { op: string; args: unknown[] }[] = [
    { op: "s_intersects", args: [{ property: "geometry" }, toGeoJsonPolygon(coords)] },
    {
      op: "anyinteracts",
      args: [
        { property: "datetime" },
        { interval: [`${year}-01-01T00:00:00Z`, `${year}-12-31T23:59:59Z`] },
      ],
    },
    { op: "=", args: [{ property: "collection" }, LANDSAT_COLLECTION] },
    { op: "<", args: [{ property: "eo:cloud_cover" }, maxCloud] },
  ];
  // Landsat 7 passou a ter lacunas sistemáticas após maio de 2003 (SLC-off).
  if (excludeLandsat7) {
    args.push({ op: "<>", args: [{ property: "platform" }, "landsat-7"] });
  }
  return { op: "and", args };
}

const SORT_LEAST_CLOUDY = [{ field: "eo:cloud_cover", direction: "asc" }];
/** Tolerâncias de nuvem tentadas em ordem; a Amazônia é nublada em boa parte do ano. */
export const CLOUD_STEPS = [30, 60, 101];

const PLATFORM_LABEL: Record<string, string> = {
  "landsat-4": "Landsat 4",
  "landsat-5": "Landsat 5",
  "landsat-7": "Landsat 7",
  "landsat-8": "Landsat 8",
  "landsat-9": "Landsat 9",
};

type RenderOption = { name?: string; options?: string };

async function resolveLandsat(
  coords: [number, number][],
  year: number,
  f: FetchLike,
): Promise<ImageryResult> {
  const post = (url: string, body: unknown) =>
    getJson<Record<string, unknown>>(f, url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  let best: StacItem | undefined;
  let cloudLimit = 0;
  let filter: ReturnType<typeof buildLandsatFilter> | undefined;
  let usedLandsat7Fallback = false;
  // Prefere Landsat 5/8/9 após 2003. Só aceita Landsat 7 com suas lacunas
  // se não houver cenas de outras plataformas naquele ano e local.
  const passes = year >= 2003 ? [true, false] : [false];
  for (const excludeLandsat7 of passes) {
    for (const maxCloud of CLOUD_STEPS) {
      const candidate = buildLandsatFilter(coords, year, maxCloud, excludeLandsat7);
      const found = (await post(`${PC_API}/stac/v1/search`, {
        "filter-lang": "cql2-json",
        filter: candidate,
        sortby: SORT_LEAST_CLOUDY,
        limit: 1,
      })) as { features?: StacItem[] };
      if (found.features && found.features.length > 0) {
        best = found.features[0];
        cloudLimit = maxCloud;
        filter = candidate;
        usedLandsat7Fallback = year >= 2003 && !excludeLandsat7;
        break;
      }
    }
    if (best) break;
  }
  if (!best || !filter) {
    return {
      ok: false,
      requestedYear: year,
      reason: `Nenhuma cena Landsat cobre esta área em ${year}.`,
    };
  }

  // Registra a busca para o servidor de mosaico e pega o estilo de cor oficial da coleção.
  const registered = (await post(`${PC_API}/data/v1/mosaic/register`, {
    "filter-lang": "cql2-json",
    filter,
    sortby: SORT_LEAST_CLOUDY,
  })) as { searchid?: string; links?: { rel?: string; href?: string }[] };
  if (!registered.searchid) throw new Error("Resposta de registro do mosaico sem searchid.");

  const info = await cached("pc-landsat-info", () =>
    getJson<{ renderOptions?: RenderOption[] }>(
      f,
      `${PC_API}/data/v1/mosaic/info?collection=${LANDSAT_COLLECTION}`,
    ),
  );
  const renders = info.renderOptions ?? [];
  const render = renders.find((r) => /natural/i.test(r.name ?? "")) ?? renders[0];
  if (!render?.options) throw new Error("A coleção Landsat não publicou opções de renderização.");

  const tilejsonBase =
    registered.links?.find((l) => l.rel === "tilejson")?.href ??
    `${PC_API}/data/v1/mosaic/${registered.searchid}/WebMercatorQuad/tilejson.json`;
  // As opções já vêm codificadas (ex.: "+" em color_formula): concatenamos sem recodificar.
  const tj = await getJson<{ tiles?: string[] }>(
    f,
    `${tilejsonBase}?${render.options}&collection=${LANDSAT_COLLECTION}`,
  );
  const tileUrl = tj.tiles?.[0];
  if (!tileUrl) throw new Error("TileJSON do mosaico sem endereço de tiles.");

  const p = best.properties ?? {};
  const platform = PLATFORM_LABEL[p.platform ?? ""] ?? "Landsat";
  const sceneDate = p.datetime ? p.datetime.slice(0, 10) : undefined;
  const cloud =
    typeof p["eo:cloud_cover"] === "number" ? Math.round(p["eo:cloud_cover"]) : undefined;
  return {
    ok: true,
    provider: "landsat",
    requestedYear: year,
    tileUrl,
    maxNativeZoom: 14,
    attribution: "Imagens: Landsat (USGS/NASA) via Microsoft Planetary Computer",
    caption: `${platform} · ${year}${sceneDate ? ` · cena de ${sceneDate}` : ""}`,
    details: [
      `Mosaico das cenas Landsat de ${year} que cobrem a área, da menos para a mais nublada.`,
      sceneDate
        ? `Cena principal: ${platform}, ${sceneDate}${cloud !== undefined ? `, ${cloud}% de nuvens` : ""}.`
        : "Cena principal sem data informada.",
      cloudLimit > 30
        ? `Sem cenas com menos de 30% de nuvens em ${year}; foram aceitas cenas mais nubladas.`
        : "",
      usedLandsat7Fallback && p.platform === "landsat-7"
        ? "Landsat 7 após 2003: esta é a única fonte encontrada e pode apresentar faixas sem dados (falha do corretor de varredura)."
        : "",
      "Resolução de 30 m por pixel: dá para ver desmatamento, estradas e grandes áreas abertas, mas não construções individuais.",
    ].filter(Boolean),
  };
}

// --- ponto de entrada ---------------------------------------------------------------

export async function resolveImagery(opts: {
  coords: [number, number][];
  year: number;
  source?: ImagerySource;
  fetchImpl?: FetchLike;
}): Promise<ImageryResult> {
  const { coords, year, source = "auto" } = opts;
  const f = opts.fetchImpl ?? fetch;
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    return {
      ok: false,
      requestedYear: year,
      reason: `Ano fora do intervalo ${MIN_YEAR}–${MAX_YEAR}.`,
    };
  }

  const problems: string[] = [];
  const tryStep = async (
    label: string,
    run: () => Promise<ImageryResult>,
  ): Promise<ImageryResult | null> => {
    try {
      const r = await run();
      if (r.ok) return r;
      problems.push(r.reason);
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      problems.push(
        `${label}: ${aborted ? "tempo esgotado" : err instanceof Error ? err.message : "falha desconhecida"}`,
      );
    }
    return null;
  };

  if (source === "auto" && year >= WAYBACK_FIRST_YEAR) {
    const r = await tryStep("Esri Wayback", () => resolveWayback(year, f));
    if (r) return r;
  }
  const r = await tryStep("Landsat", () => resolveLandsat(coords, year, f));
  if (r) return r;

  return {
    ok: false,
    requestedYear: year,
    reason: `Não foi possível obter imagem real de ${year}. ${problems.join(" · ")}. Verifique a conexão com a internet.`,
  };
}
