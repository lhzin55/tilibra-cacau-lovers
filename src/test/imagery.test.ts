import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  _clearImageryCache,
  CLOUD_STEPS,
  LANDSAT_COLLECTION,
  PC_API,
  WAYBACK_CONFIG_URL,
  WAYBACK_TILE_BASE,
  buildLandsatFilter,
  parseWaybackConfig,
  pickWaybackRelease,
  resolveImagery,
  toGeoJsonPolygon,
} from "@/server/imagery";

const coords: [number, number][] = [
  [-3.31, -52.57],
  [-3.32, -52.53],
  [-3.34, -52.54],
  [-3.34, -52.56],
];

const waybackCfg = {
  "10": { itemTitle: "World Imagery (Wayback 2014-02-20)" },
  "20": { itemTitle: "World Imagery (Wayback 2019-03-14)" },
  "30": { itemTitle: "World Imagery (Wayback 2019-11-05)" },
  "40": { itemTitle: "World Imagery (Wayback 2025-06-01)" },
  invalido: { itemTitle: "World Imagery (Wayback 2030-01-01)" },
  "50": { itemTitle: "sem data no título" },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** fetch falso que simula Wayback + Planetary Computer. */
function fakeNetwork(
  opts: {
    waybackDown?: boolean;
    features?: Record<number, unknown[]>;
    featuresNoLandsat7?: Record<number, unknown[]>;
  } = {},
) {
  type Body = { filter: { args: { op: string; args: unknown[] }[] }; [k: string]: unknown };
  const calls: { url: string; body?: Body | undefined }[] = [];
  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body: Body | undefined = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, body });
    if (url === WAYBACK_CONFIG_URL)
      return opts.waybackDown ? new Response("x", { status: 503 }) : json(waybackCfg);
    if (url === `${PC_API}/stac/v1/search`) {
      const maxCloud = body!.filter.args.find((a) => a.op === "<")!.args[1] as number;
      const excludesLandsat7 = body!.filter.args.some(
        (a) => a.op === "<>" && a.args[1] === "landsat-7",
      );
      const feats =
        excludesLandsat7 && opts.featuresNoLandsat7 !== undefined
          ? (opts.featuresNoLandsat7[maxCloud] ?? [])
          : (opts.features?.[maxCloud] ?? []);
      return json({ features: feats });
    }
    if (url === `${PC_API}/data/v1/mosaic/register`)
      return json({
        searchid: "abc123",
        links: [
          {
            rel: "tilejson",
            href: `${PC_API}/data/v1/mosaic/abc123/WebMercatorQuad/tilejson.json`,
          },
        ],
      });
    if (url.startsWith(`${PC_API}/data/v1/mosaic/info`))
      return json({
        renderOptions: [
          { name: "Infrared", options: "assets=nir08" },
          {
            name: "Natural color",
            options: "assets=red&assets=green&assets=blue&nodata=0&color_formula=gamma+RGB+2.7",
          },
        ],
      });
    if (url.includes("/tilejson.json"))
      return json({
        tiles: [`${PC_API}/data/v1/mosaic/tiles/abc123/WebMercatorQuad/{z}/{x}/{y}@1x?assets=red`],
      });
    return new Response("not found", { status: 404 });
  });
  return { impl: impl as unknown as typeof fetch, calls, raw: impl };
}

const scene = (cloud: number, date = "1993-07-12T13:20:00Z") => ({
  properties: { datetime: date, platform: "landsat-5", "eo:cloud_cover": cloud },
});

beforeEach(() => _clearImageryCache());

describe("Wayback", () => {
  it("interpreta a configuração ignorando chaves não numéricas e títulos sem data", () => {
    const r = parseWaybackConfig(waybackCfg);
    expect(r.map((x) => x.num)).toEqual([10, 20, 30, 40]);
  });
  it("escolhe a última versão publicada até o fim do ano pedido", () => {
    const r = parseWaybackConfig(waybackCfg);
    expect(pickWaybackRelease(r, 2014)?.num).toBe(10);
    expect(pickWaybackRelease(r, 2019)?.num).toBe(30);
    expect(pickWaybackRelease(r, 2022)?.num).toBe(30);
    expect(pickWaybackRelease(r, 2025)?.num).toBe(40);
    expect(pickWaybackRelease(r, 2013)).toBeNull();
  });
  it("2019 usa Wayback com URL de tile no formato z/y/x", async () => {
    const net = fakeNetwork();
    const r = await resolveImagery({ coords, year: 2019, fetchImpl: net.impl });
    expect(r.ok && r.provider).toBe("wayback");
    expect(r.ok && r.tileUrl).toBe(`${WAYBACK_TILE_BASE}/30/{z}/{y}/{x}`);
    expect(r.ok && r.caption).toMatch(/2019-11-05/);
    expect(net.calls.some((c) => c.url.includes("planetarycomputer"))).toBe(false);
  });
});

describe("Landsat (Planetary Computer)", () => {
  it("1993 vai direto para Landsat e monta o tile a partir do estilo oficial 'Natural color'", async () => {
    const net = fakeNetwork({ features: { 30: [scene(12)] } });
    const r = await resolveImagery({ coords, year: 1993, fetchImpl: net.impl });
    expect(r.ok && r.provider).toBe("landsat");
    expect(r.ok && r.tileUrl).toContain("{z}/{x}/{y}");
    expect(r.ok && r.caption).toBe("Landsat 5 · 1993 · cena de 1993-07-12");
    expect(r.ok && r.details.join(" ")).toMatch(/12% de nuvens/);
    // não consulta o Wayback para anos anteriores a 2014
    expect(net.calls.some((c) => c.url === WAYBACK_CONFIG_URL)).toBe(false);
    // o tilejson recebeu as opções de cor sem recodificar o "+"
    const tj = net.calls.find((c) => c.url.includes("/tilejson.json"))!;
    expect(tj.url).toContain("color_formula=gamma+RGB+2.7");
    expect(tj.url).toContain(`collection=${LANDSAT_COLLECTION}`);
    expect(tj.url).not.toContain("infrared");
  });

  it("em 2010 prioriza Landsat 5 sem as lacunas do Landsat 7", async () => {
    const net = fakeNetwork({
      featuresNoLandsat7: { 30: [scene(14, "2010-07-12T00:00:00Z")] },
      features: {
        30: [{ properties: { platform: "landsat-7", datetime: "2010-07-25T00:00:00Z" } }],
      },
    });
    const r = await resolveImagery({ coords, year: 2010, fetchImpl: net.impl });
    expect(r.ok && r.caption).toMatch(/Landsat 5/);
    const search = net.calls.find((c) => c.url.endsWith("/stac/v1/search"))!;
    expect(JSON.stringify(search.body!.filter)).toContain('"op":"<>"');
    const register = net.calls.find((c) => c.url.endsWith("/data/v1/mosaic/register"))!;
    expect(JSON.stringify(register.body!.filter)).toContain('"landsat-7"');
  });

  it("em 2012 admite Landsat 7 somente como fallback, com aviso sobre faixas", async () => {
    const net = fakeNetwork({
      featuresNoLandsat7: {},
      features: {
        30: [
          {
            properties: {
              platform: "landsat-7",
              datetime: "2012-07-25T00:00:00Z",
              "eo:cloud_cover": 8,
            },
          },
        ],
      },
    });
    const r = await resolveImagery({ coords, year: 2012, fetchImpl: net.impl });
    expect(r.ok && r.caption).toMatch(/Landsat 7/);
    expect(r.ok && r.details.join(" ")).toMatch(/faixas sem dados/);
    expect(net.calls.filter((c) => c.url.endsWith("/stac/v1/search"))).toHaveLength(
      CLOUD_STEPS.length + 1,
    );
  });

  it("filtra por ano, coleção, interseção e nuvens, em GeoJSON lng/lat fechado", async () => {
    const net = fakeNetwork({ features: { 30: [scene(5)] } });
    await resolveImagery({ coords, year: 1993, fetchImpl: net.impl });
    const search = net.calls.find((c) => c.url.endsWith("/stac/v1/search"))!;
    expect(search.body!["filter-lang"]).toBe("cql2-json");
    expect(search.body!["sortby"]).toEqual([{ field: "eo:cloud_cover", direction: "asc" }]);
    const f = JSON.stringify(search.body!.filter);
    expect(f).toContain("1993-01-01T00:00:00Z");
    expect(f).toContain("1993-12-31T23:59:59Z");
    expect(f).toContain(LANDSAT_COLLECTION);
    const poly = toGeoJsonPolygon(coords);
    expect(poly.coordinates[0]![0]).toEqual([-52.57, -3.31]); // lng, lat
    expect(poly.coordinates[0]!.at(-1)).toEqual(poly.coordinates[0]![0]); // fechado
  });

  it("relaxa a tolerância de nuvens e avisa o usuário quando precisa aceitar cenas mais nubladas", async () => {
    const net = fakeNetwork({ features: { 60: [scene(48)] } });
    const r = await resolveImagery({ coords, year: 1990, fetchImpl: net.impl });
    expect(r.ok && r.details.join(" ")).toMatch(/Sem cenas com menos de 30%/);
    const clouds = net.calls
      .filter((c) => c.url.endsWith("/stac/v1/search"))
      .map((c) => c.body!.filter.args.find((a) => a.op === "<")!.args[1]);
    expect(clouds).toEqual([30, 60]);
  });

  it("sem nenhuma cena no ano devolve erro claro (não inventa imagem)", async () => {
    const net = fakeNetwork({ features: {} });
    const r = await resolveImagery({ coords, year: 1986, fetchImpl: net.impl });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/Nenhuma cena Landsat/);
    expect(net.calls.filter((c) => c.url.endsWith("/stac/v1/search"))).toHaveLength(
      CLOUD_STEPS.length,
    );
  });

  it("a opção 'landsat' ignora o Wayback mesmo em anos recentes", async () => {
    const net = fakeNetwork({ features: { 30: [scene(8, "2022-08-01T00:00:00Z")] } });
    const r = await resolveImagery({ coords, year: 2022, source: "landsat", fetchImpl: net.impl });
    expect(r.ok && r.provider).toBe("landsat");
    expect(net.calls.some((c) => c.url === WAYBACK_CONFIG_URL)).toBe(false);
  });
});

describe("fallback e erros", () => {
  it("se o Wayback cair em ano recente, usa Landsat", async () => {
    const net = fakeNetwork({
      waybackDown: true,
      features: { 30: [scene(10, "2020-06-01T00:00:00Z")] },
    });
    const r = await resolveImagery({ coords, year: 2020, fetchImpl: net.impl });
    expect(r.ok && r.provider).toBe("landsat");
  });
  it("sem internet: erro explicativo, sem exceção", async () => {
    const down = vi
      .fn()
      .mockRejectedValue(new TypeError("fetch failed")) as unknown as typeof fetch;
    const r = await resolveImagery({ coords, year: 2020, fetchImpl: down });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/Verifique a conexão/);
  });
  it("rejeita ano fora de 1985–2025 sem chamar a rede", async () => {
    const net = fakeNetwork();
    for (const year of [1984, 2026, 1993.5]) {
      const r = await resolveImagery({ coords, year, fetchImpl: net.impl });
      expect(r.ok).toBe(false);
    }
    expect(net.raw).not.toHaveBeenCalled();
  });
  it("buildLandsatFilter inclui o limite de nuvens pedido", () => {
    const f = JSON.stringify(buildLandsatFilter(coords, 2000, 60));
    expect(f).toContain('"op":"<"');
    expect(f).toContain("60");
  });
  it("reaproveita o cache da configuração do Wayback entre chamadas", async () => {
    const net = fakeNetwork();
    await resolveImagery({ coords, year: 2019, fetchImpl: net.impl });
    await resolveImagery({ coords, year: 2021, fetchImpl: net.impl });
    expect(net.calls.filter((c) => c.url === WAYBACK_CONFIG_URL)).toHaveLength(1);
  });
});
