import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { AREAS, DEFAULT_AREA_ID } from "@/data/areas";
import { SOURCES } from "@/data/sources";
import { ACTIVITY_INFO, INTENDED_USE_LABEL } from "@/lib/activity-risks";
import { evaluateArea, LEVEL_LABEL } from "@/lib/alerts";
import { forestChangePct, mixAt, CLS, YEARS } from "@/lib/simulation";
import { buildCoverGrid, COVER_COLORS, COVER_GRID_SIZE } from "@/lib/cover";
import type { Cls, IntendedUse } from "@/lib/types";
import { analyzeArea } from "@/lib/analyze.functions";
import type { AnalysisResult } from "@/server/ai";
import { getPreparedReport, reportKey } from "@/lib/report-preview";
import { getImagery } from "@/lib/imagery.functions";
import type { ImageryResult, ImagerySource } from "@/server/imagery";
import type { ViewMode } from "@/components/SatMap";

const SatMap = lazy(() => import("@/components/SatMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Território Vivo — Due Diligence e Inteligência Territorial na Amazônia" },
      {
        name: "description",
        content:
          "Cruzamento de dados ambientais, histórico de posse, detecção de riscos e inteligência artificial para verificação de áreas na Amazônia.",
      },
      { property: "og:title", content: "Território Vivo — Inteligência Territorial" },
      {
        property: "og:description",
        content:
          "Cruzamento de dados ambientais, histórico de posse, detecção de fraudes e IA para due diligence na Amazônia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const LABEL: Record<Cls, string> = {
  forest: "Vegetação nativa",
  pasture: "Pastagem",
  crop: "Agricultura",
  urban: "Solo exposto / Urbana",
};
const BG: Record<Cls, string> = {
  forest: "bg-[#1f5f38]",
  pasture: "bg-[#d4b138]",
  crop: "bg-[#d97706]",
  urban: "bg-[#991b1b]",
};
const STROKE: Record<Cls, string> = {
  forest: "stroke-forest",
  pasture: "stroke-pasture",
  crop: "stroke-crop",
  urban: "stroke-urban",
};

function CoverGrid({
  mix,
  area,
  opacity,
}: {
  mix: Record<Cls, number>;
  area: (typeof AREAS)[number];
  opacity: number;
}) {
  const n = COVER_GRID_SIZE;
  const cells = useMemo(() => buildCoverGrid(mix, area.seed), [mix, area.seed]);
  const clipId = useId();

  // Mesmo enquadramento e recorte do modo híbrido do mapa (margem de 5%).
  const polygonPoints = useMemo(() => {
    const lats = area.coords.map(([lat]) => lat);
    const lngs = area.coords.map(([, lng]) => lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const padLat = Math.max((maxLat - minLat) * 0.05, 0.0005);
    const padLng = Math.max((maxLng - minLng) * 0.05, 0.0005);
    const bottom = minLat - padLat;
    const top = maxLat + padLat;
    const left = minLng - padLng;
    const right = maxLng + padLng;
    return area.coords
      .map(
        ([lat, lng]) =>
          `${((lng - left) / (right - left)) * n},${((top - lat) / (top - bottom)) * n}`,
      )
      .join(" ");
  }, [area, n]);

  return (
    <svg
      viewBox={`0 0 ${n} ${n}`}
      className="block aspect-square w-full rounded-md shadow-inner"
      shapeRendering="crispEdges"
      style={{ opacity }}
      role="img"
      aria-label="Miniatura da cobertura simulada da área com o mesmo padrão exibido no mapa"
    >
      <defs>
        <clipPath id={clipId}>
          <polygon points={polygonPoints} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {cells.map((c, i) => (
          <rect
            key={i}
            x={i % n}
            y={Math.floor(i / n)}
            width={1}
            height={1}
            fill={COVER_COLORS[c]}
          />
        ))}
      </g>
    </svg>
  );
}

function History({
  area,
  from,
  to,
  cursor,
}: {
  area: (typeof AREAS)[0];
  from: number;
  to: number;
  cursor: number;
}) {
  const W = 600,
    H = 180;
  const x = (y: number) => ((y - 1985) / 40) * W;
  const yv = (v: number) => H - (v / area.totalHa) * H;
  const prodes = area.prodes ?? [];

  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full">
      <rect
        x={x(from)}
        y={0}
        width={Math.max(1, x(to) - x(from))}
        height={H}
        className="fill-muted"
      />
      {CLS.map((c) => (
        <polyline
          key={c}
          fill="none"
          strokeWidth={2.5}
          className={STROKE[c]}
          points={YEARS.map((y) => `${x(y)},${yv(mixAt(area, y)[c])}`).join(" ")}
        />
      ))}
      {prodes.map((p) => (
        <circle key={p.year} cx={x(p.year)} cy={H - 6} r={5} className="fill-destructive">
          <title>{`PRODES ${p.year}: ${p.ha} ha suprimidos`}</title>
        </circle>
      ))}
      <line
        x1={x(cursor)}
        x2={x(cursor)}
        y1={0}
        y2={H}
        className="stroke-foreground"
        strokeDasharray="3 3"
      />
      {[1985, 1995, 2005, 2015, 2025].map((y) => (
        <text
          key={y}
          x={x(y)}
          y={H + 16}
          textAnchor={y === 2025 ? "end" : y === 1985 ? "start" : "middle"}
          className="fill-muted-foreground text-[11px]"
        >
          {y}
        </text>
      ))}
    </svg>
  );
}

function Index() {
  const [areaId, setAreaId] = useState(DEFAULT_AREA_ID);
  const [from, setFrom] = useState(2018);
  const [to, setTo] = useState(2025);
  const [cursor, setCursor] = useState(2025);
  const [intendedUse, setIntendedUse] = useState<IntendedUse>("industrial_data_center");
  const [activeTab, setActiveTab] = useState<"alertas" | "posse" | "ods" | "ia">("alertas");
  const [mounted, setMounted] = useState(false);

  // Controle de visualização da camada orbital
  const [viewMode, setViewMode] = useState<ViewMode>("satellite");
  const [opacity, setOpacity] = useState(0.5);

  // Imagem de satélite REAL do ano escolhido (null = carregando)
  const [imagerySource, setImagerySource] = useState<ImagerySource>("auto");
  const [imagery, setImagery] = useState<ImageryResult | null>(null);
  const [imageryCache] = useState(() => new Map<string, ImageryResult>());

  // Estado da Análise com IA
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<{ key: string; result: AnalysisResult } | null>(null);
  // Reaproveita somente pareceres generativos bem-sucedidos, pela combinação de parâmetros.
  const [aiCache] = useState(() => new Map<string, AnalysisResult>());

  useEffect(() => setMounted(true), []);

  const area = AREAS.find((a) => a.id === areaId) || AREAS[0]!;
  const [validFrom, validTo] = from <= to ? [from, to] : [to, from];

  const a = mixAt(area, validFrom);
  const b = mixAt(area, validTo);
  // Uma referência estável evita recriar 1600 células em cada movimento da transparência.
  const now = useMemo(() => mixAt(area, cursor), [area, cursor]);
  const currentReportKey = reportKey(area.id, validFrom, validTo, intendedUse);
  // A prévia está sempre disponível, sem esperar a requisição à IA.
  const preliminaryReport = useMemo(
    () => getPreparedReport(area, validFrom, validTo, intendedUse),
    [area, validFrom, validTo, intendedUse],
  );
  const cachedReport = aiCache.get(currentReportKey);
  const aiResult = (aiReport?.key === currentReportKey ? aiReport.result : null) ?? cachedReport;
  const visibleReport = aiResult ?? preliminaryReport;

  const lossPct = forestChangePct(area, validFrom, validTo);
  const evaluation = useMemo(
    () =>
      evaluateArea({
        area,
        from: validFrom,
        to: validTo,
        forestChangePct: lossPct,
        intendedUse,
      }),
    [area, validFrom, validTo, lossPct, intendedUse],
  );

  // Busca a imagem real do ano escolhido. Espera o controle parar de se mexer
  // e guarda os resultados para não repetir a consulta.
  useEffect(() => {
    if (!mounted) return;
    const key = `${areaId}:${cursor}:${imagerySource}`;
    const hit = imageryCache.get(key);
    if (hit) {
      setImagery(hit);
      return;
    }
    setImagery(null);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = (await getImagery({
          data: { areaId, year: cursor, source: imagerySource },
        })) as ImageryResult;
        if (cancelled) return;
        if (res.ok) imageryCache.set(key, res);
        setImagery(res);
      } catch {
        if (!cancelled) {
          setImagery({
            ok: false,
            requestedYear: cursor,
            reason: "Não foi possível consultar as imagens de satélite. Verifique a internet.",
          });
        }
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mounted, areaId, cursor, imagerySource, imageryCache]);

  // Reaproveita resultados de qualidade já obtidos. Ao falhar, mantém a prévia instantânea.
  const handleRunAiAnalysis = async () => {
    const key = currentReportKey;
    setActiveTab("ia");
    const hit = aiCache.get(key);
    if (hit) {
      setAiReport({ key, result: hit });
      return;
    }
    if (aiLoading) return;
    setAiLoading(true);
    try {
      const res = (await analyzeArea({
        data: {
          areaId: area.id,
          from: validFrom,
          to: validTo,
          intendedUse,
        },
      })) as AnalysisResult;
      // Não substitui a prévia por uma resposta de fallback lenta ou incompleta.
      if (res.provider === "regras") {
        setAiReport({
          key,
          result: {
            ...preliminaryReport,
            notice: res.notice ?? preliminaryReport.notice ?? "IA indisponível; exibindo regras.",
          },
        });
      } else {
        aiCache.set(key, res);
        setAiReport({ key, result: res });
      }
    } catch (err) {
      console.error("Erro ao chamar IA:", err);
      setAiReport({
        key,
        result: {
          ...preliminaryReport,
          notice:
            "A IA não respondeu. O parecer preliminar por regras continua disponível para consulta e exportação.",
        },
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportPdf = () => {
    // O navegador oferece "Salvar como PDF" sem depender de serviços ou chaves.
    window.print();
  };

  const statusCls =
    evaluation.level === "vermelho"
      ? "bg-destructive text-destructive-foreground font-semibold"
      : evaluation.level === "amarelo"
        ? "bg-amber-600 text-white font-semibold"
        : evaluation.level === "normal"
          ? "bg-primary text-primary-foreground font-semibold"
          : "bg-muted text-muted-foreground border border-border";

  const prodesIn = (area.prodes ?? []).filter((p) => p.year >= validFrom && p.year <= validTo);
  const prodesHa = prodesIn.reduce((s, p) => s + p.ha, 0);

  const findings = [
    `Vegetação nativa passou de ${a.forest} ha (${validFrom}) para ${b.forest} ha (${validTo}), variação de ${lossPct.toFixed(1)}%.`,
    `Pastagem: ${a.pasture} → ${b.pasture} ha. Agricultura: ${a.crop} → ${b.crop} ha.`,
    prodesIn.length
      ? `${prodesIn.length} registro(s) PRODES no período analisado, totalizando ${prodesHa} ha suprimidos.`
      : area.prodes === undefined
        ? "Base PRODES não consultada para este perímetro."
        : "Nenhum registro de corte raso (PRODES) no período selecionado.",
    b.pasture > a.pasture && b.forest < a.forest
      ? "Transição primária detectada: vegetação nativa convertida em pastagem."
      : "Sem padrão evidente de conversão em grande escala no intervalo.",
  ];

  const nativaPctNow = area.totalHa ? Math.round((now.forest / area.totalHa) * 100) : 0;

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header Preservado e Enriquecido */}
      <header className="flex flex-wrap items-center justify-between border-b bg-primary px-5 py-3 text-primary-foreground shadow-sm">
        <div className="flex items-center gap-3">
          <div className="font-display text-xl font-bold tracking-tight">Território Vivo</div>
          <span className="rounded bg-primary-foreground/15 px-2 py-0.5 text-xs font-medium">
            Due Diligence & Inteligência Territorial
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs opacity-90">
          <span>Bioma Amazônia · Altamira, Pará</span>
          <span className="hidden sm:inline opacity-60">|</span>
          <span className="hidden sm:inline">Alinhado à Agenda 2030 ONU (ODS)</span>
        </div>
      </header>

      <div className="grid flex-1 lg:grid-cols-[320px_1fr]">
        {/* Barra Lateral / Sidebar de Filtros e Resumo */}
        <aside className="space-y-5 border-r bg-card p-5">
          {/* Seletor de Área */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Área a verificar</h2>
              <span className="text-[11px] text-muted-foreground">{AREAS.length} perímetros</span>
            </div>
            <div className="mt-2 space-y-2">
              {AREAS.map((x) => {
                const isSelected = x.id === areaId;
                return (
                  <button
                    key={x.id}
                    onClick={() => setAreaId(x.id)}
                    className={`w-full rounded-md border p-3 text-left text-sm transition ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-2 ring-primary"
                        : "hover:bg-muted/70"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{x.name}</span>
                      {x.embargoes && x.embargoes.length > 0 && (
                        <span className="text-[10px] rounded bg-destructive/15 text-destructive px-1.5 py-0.5 font-medium">
                          Embargo
                        </span>
                      )}
                      {x.positives &&
                        x.positives.length > 0 &&
                        (!x.embargoes || x.embargoes.length === 0) && (
                          <span className="text-[10px] rounded bg-emerald-600/15 text-emerald-700 px-1.5 py-0.5 font-medium">
                            ODS
                          </span>
                        )}
                      {!x.car && (
                        <span className="text-[10px] rounded bg-muted text-muted-foreground px-1.5 py-0.5 font-medium">
                          Sem dados
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {x.where} ·{" "}
                      <strong className="font-medium text-foreground">{x.totalHa} ha</strong>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Geometria em Altamira (PA). Você também pode clicar diretamente sobre o polígono no
              mapa.
            </p>
          </div>

          {/* Período de Comparação */}
          <div>
            <h2 className="text-base font-semibold">Período de comparação</h2>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {[
                ["De", from, setFrom],
                ["Até", to, setTo],
              ].map(([l, v, set]) => (
                <label key={l as string} className="space-y-1">
                  <span className="text-xs text-muted-foreground">{l as string}</span>
                  <select
                    value={v as number}
                    onChange={(e) => (set as (n: number) => void)(+e.target.value)}
                    className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {/* Uso Pretendido na Due Diligence */}
          <div>
            <label className="space-y-1 block">
              <span className="text-base font-semibold">Uso pretendido (Comprador)</span>
              <p className="text-[11px] text-muted-foreground">
                Cruza o histórico da área com os riscos para a sua atividade.
              </p>
              <select
                value={intendedUse}
                onChange={(e) => setIntendedUse(e.target.value as IntendedUse)}
                className="mt-1.5 w-full rounded-md border bg-background px-2.5 py-1.5 text-sm font-medium"
              >
                <option value="industrial_data_center">Industrial / Data Center</option>
                <option value="agropecuaria">Agropecuária Sustentável</option>
                <option value="residencial">Desenvolvimento Residencial</option>
                <option value="nao_informado">Não informado</option>
              </select>
            </label>
          </div>

          {/* Card de Nível de Atenção (Auditável) */}
          <div className="rounded-md border p-4 bg-muted/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Classificação de Risco
              </span>
              <span className="text-[10px] text-muted-foreground">Auditável</span>
            </div>

            <div>
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs uppercase tracking-wider ${statusCls}`}
              >
                {LEVEL_LABEL[evaluation.level]}
              </span>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">{evaluation.summary}</p>

            {/* Fontes consultadas */}
            <div className="pt-2 border-t text-[11px] text-muted-foreground">
              <div className="font-medium text-foreground mb-1">
                Bases cruzadas neste perímetro:
              </div>
              <div className="flex flex-wrap gap-1">
                {evaluation.consulted.map((s) => (
                  <span
                    key={s}
                    className="rounded bg-background border px-1.5 py-0.5 text-[10px]"
                    title={`${SOURCES[s].org} (${SOURCES[s].status === "real" ? "Fonte Real" : "Dado Simulado"})`}
                  >
                    {SOURCES[s].name.split(" ")[0]}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Botão para Acionar IA Integrada */}
          <div>
            <button
              onClick={handleRunAiAnalysis}
              disabled={aiLoading}
              className="w-full rounded-md bg-foreground text-background py-2.5 px-3 text-xs font-semibold hover:opacity-90 transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {aiLoading ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-background border-t-transparent" />
                  Consultando Agente IA (Azure)...
                </>
              ) : (
                <>
                  <span>✦</span>
                  <span>Gerar Análise Integrada com IA</span>
                </>
              )}
            </button>
            <p className="mt-1 text-[10px] text-center text-muted-foreground">
              Azure AI Foundry (GPT) · Explicação e cruzamento com salvaguardas
            </p>
          </div>
        </aside>

        {/* Área Central / Conteúdo Principal */}
        <section className="space-y-5 p-5">
          {/* Linha 1: Mapa Satélite Integrado + Painel de Cobertura Temporal */}
          <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
            {/* Mapa Satélite com Sobreposição Temporal Georreferenciada */}
            <div className="overflow-hidden rounded-md border bg-card flex flex-col">
              <div className="flex flex-wrap items-center justify-between border-b bg-card px-4 py-2.5 gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">{area.name}</span>
                  <span className="rounded bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-medium">
                    Ano: {cursor} ({nativaPctNow}% floresta, simulado)
                  </span>
                </div>

                {/* Modos de visualização do satélite */}
                <div className="flex items-center gap-1 bg-muted p-0.5 rounded border text-[11px]">
                  <button
                    onClick={() => setViewMode("hybrid")}
                    className={`px-2 py-0.5 rounded font-medium transition ${
                      viewMode === "hybrid"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Imagem de satélite real do ano, com a cobertura SIMULADA recortada na área"
                  >
                    🛰️ Imagem + cobertura (simulada)
                  </button>
                  <button
                    onClick={() => setViewMode("thematic")}
                    className={`px-2 py-0.5 rounded font-medium transition ${
                      viewMode === "thematic"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Cobertura SIMULADA no entorno, sobre a imagem real; ajuste a transparência no painel"
                  >
                    🌿 Cobertura (simulada)
                  </button>
                  <button
                    onClick={() => setViewMode("satellite")}
                    className={`px-2 py-0.5 rounded font-medium transition ${
                      viewMode === "satellite"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Imagem de satélite real do ano escolhido, sem camadas por cima"
                  >
                    📷 Imagem do ano
                  </button>
                </div>
              </div>

              <div className="h-[390px] relative">
                {mounted && (
                  <Suspense
                    fallback={
                      <div className="h-full bg-muted flex items-center justify-center text-sm text-muted-foreground">
                        Carregando imagens orbitais...
                      </div>
                    }
                  >
                    <SatMap
                      polygons={AREAS.map((x) => ({ id: x.id, coords: x.coords }))}
                      selected={areaId}
                      onSelect={setAreaId}
                      area={area}
                      mix={now}
                      opacity={opacity}
                      viewMode={viewMode}
                      imagery={imagery}
                      onImageryError={(reason) =>
                        setImagery({ ok: false, requestedYear: cursor, reason })
                      }
                    />
                  </Suspense>
                )}

                {/* Badge flutuante indicativo de sincronização temporal */}
                <div className="absolute top-3 left-3 z-[500] pointer-events-none">
                  <div className="rounded-md bg-background/90 backdrop-blur-sm border px-3 py-1.5 text-xs shadow-md flex items-center gap-2.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        imagery === null
                          ? "bg-amber-500 animate-pulse"
                          : imagery.ok
                            ? "bg-emerald-500"
                            : "bg-red-500"
                      }`}
                    />
                    <span>
                      {imagery === null ? (
                        <>
                          Buscando imagem de <strong>{cursor}</strong>…
                        </>
                      ) : imagery.ok ? (
                        <>{imagery.caption}</>
                      ) : (
                        <>
                          Sem imagem real de <strong>{cursor}</strong>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Origem da imagem exibida e aviso sobre dados simulados */}
              <div className="border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground space-y-1">
                {imagery === null && (
                  <div>Consultando o arquivo de imagens de satélite de {cursor}…</div>
                )}
                {imagery && !imagery.ok && (
                  <div className="text-destructive font-medium">
                    {imagery.reason} O mapa não mostra outra época no lugar.
                  </div>
                )}
                {imagery?.ok && (
                  <ul className="list-disc pl-4 space-y-0.5">
                    {imagery.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
                <div className="text-[11px]">
                  <strong className="text-foreground">Atenção:</strong> a porcentagem de floresta (
                  {nativaPctNow}%) e as classes de cobertura vêm de um modelo simulado, não são
                  medidas nesta imagem.
                </div>
              </div>
            </div>

            {/* Painel de Cobertura que CONTROLA a imagem de satélite */}
            <div className="rounded-md border bg-card p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-baseline justify-between border-b pb-2">
                  <div>
                    <h3 className="text-base font-semibold">Controle Temporal de Cobertura</h3>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Altere o ano para carregar a imagem de satélite daquela época.
                    </div>
                  </div>
                  <span className="text-base font-mono font-bold text-foreground">{cursor}</span>
                </div>

                {/* Atalhos Rápidos de Anos */}
                <div className="mt-3 flex items-center justify-between gap-1">
                  {[1985, 1995, 2005, 2015, 2025].map((y) => (
                    <button
                      key={y}
                      onClick={() => setCursor(y)}
                      className={`flex-1 py-1.5 text-sm font-bold rounded border transition font-mono ${
                        cursor === y
                          ? "bg-primary text-primary-foreground font-bold border-primary shadow-sm"
                          : "bg-muted/40 hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>

                {/* Slider Temporal */}
                <div className="mt-3">
                  <input
                    type="range"
                    min={1985}
                    max={2025}
                    value={cursor}
                    onChange={(e) => setCursor(+e.target.value)}
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-0.5">
                    <span>1985 (Histórico)</span>
                    <span>2005</span>
                    <span>2025 (Atual)</span>
                  </div>
                </div>

                {/* Fonte da imagem: Wayback (alta resolução) ou Landsat (30 m, comparável entre anos) */}
                {cursor >= 2014 && (
                  <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground">Fonte da imagem:</span>
                    <div className="flex items-center gap-1 bg-muted p-0.5 rounded border">
                      {(
                        [
                          ["auto", "Alta resolução (Esri)"],
                          ["landsat", "Landsat 30 m"],
                        ] as [ImagerySource, string][]
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          onClick={() => setImagerySource(value)}
                          className={`px-2 py-0.5 rounded font-medium transition ${
                            imagerySource === value
                              ? "bg-background text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                          title={
                            value === "auto"
                              ? "Mosaico Esri World Imagery Wayback do ano"
                              : "Landsat do ano: menor resolução, mas comparável com 1985–2013"
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Controle de Opacidade do Overlay no Satélite */}
                {viewMode !== "satellite" && (
                  <div className="mt-3 p-2.5 rounded bg-muted/30 border space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-muted-foreground">
                        Transparência da cobertura simulada:
                      </span>
                      <span className="font-mono font-medium">
                        {Math.round((1 - opacity) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round((1 - opacity) * 100)}
                      onChange={(e) => setOpacity(1 - Number(e.target.value) / 100)}
                      aria-label="Transparência da cobertura simulada"
                      className="w-full accent-primary cursor-pointer"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      0% = cobertura sólida · 100% = imagem sem cobertura
                    </p>
                  </div>
                )}

                {/* Lente de Amostragem Espectral (Minigrid demonstrativo) */}
                <div className="mt-3 flex items-center gap-3 p-2 rounded bg-muted/20 border">
                  <div className="w-16 h-16 shrink-0">
                    <CoverGrid mix={now} area={area} opacity={opacity} />
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed">
                    Amostra da cobertura simulada. A miniatura usa as mesmas células, cores e
                    transparência da camada no mapa.
                  </div>
                </div>
              </div>

              {/* Indicadores Detalhados de Hectares por Classe */}
              <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                {CLS.map((c) => {
                  const ha = now[c];
                  const pct = area.totalHa ? Math.round((ha / area.totalHa) * 100) : 0;
                  return (
                    <div key={c} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <i className={`h-2.5 w-2.5 rounded-sm ${BG[c]}`} />
                        {LABEL[c]}
                      </span>
                      <span className="tabular-nums font-medium text-foreground">
                        {ha} ha <span className="text-[10px] text-muted-foreground">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Linha 2: Histórico 1985–2025 + Análise Descritiva */}
          <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
            <div className="rounded-md border bg-card p-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <h3 className="text-base font-semibold">Histórico de Uso da Terra (1985–2025)</h3>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Faixa cinza = período de {validFrom} a {validTo} · Círculos vermelhos = Alertas
                    PRODES
                  </div>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  Total: {area.totalHa} ha
                </span>
              </div>
              <div className="mt-3">
                <History area={area} from={validFrom} to={validTo} cursor={cursor} />
              </div>
            </div>

            <div className="rounded-md border bg-card p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-semibold">
                  Destaques do Período ({validFrom}–{validTo})
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                  {findings.map((f, i) => (
                    <li
                      key={i}
                      className="border-l-2 border-primary/60 pl-2.5 py-0.5 leading-relaxed"
                    >
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 pt-2 border-t text-[11px] text-muted-foreground flex items-center justify-between">
                <span>Variação de floresta nativa:</span>
                <span
                  className={`font-semibold ${lossPct < -5 ? "text-destructive" : "text-foreground"}`}
                >
                  {lossPct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Linha 3: Painel Multidimensional de Due Diligence (Abas Organizadoras) */}
          <div className="rounded-md border bg-card overflow-hidden shadow-sm">
            {/* Cabeçalho das Abas */}
            <div className="flex flex-wrap border-b bg-muted/40 px-3 pt-2 gap-1">
              <button
                onClick={() => setActiveTab("alertas")}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t transition border-b-2 ${
                  activeTab === "alertas"
                    ? "border-primary bg-card text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                🚨 Alertas e Indícios ({evaluation.alerts.length})
              </button>
              <button
                onClick={() => setActiveTab("posse")}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t transition border-b-2 ${
                  activeTab === "posse"
                    ? "border-primary bg-card text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                📜 Histórico de Posse & Atividades
              </button>
              <button
                onClick={() => setActiveTab("ods")}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t transition border-b-2 ${
                  activeTab === "ods"
                    ? "border-primary bg-card text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                🌱 Práticas Positivas & ODS
              </button>
              <button
                onClick={() => setActiveTab("ia")}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t transition border-b-2 ${
                  activeTab === "ia"
                    ? "border-primary bg-card text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                ✦ Parecer Integrado {aiResult ? "(IA gerado)" : "(prévia pronta)"}
              </button>
            </div>

            {/* Conteúdo da Aba 1: Alertas e Riscos */}
            {activeTab === "alertas" && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground border-b pb-2">
                  <span>
                    Detalhamento dos alertas gerados por regras auditáveis cruzando bases
                    governamentais e não governamentais.
                  </span>
                  <span>{evaluation.alerts.length} indício(s) registrado(s)</span>
                </div>

                {evaluation.alerts.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground space-y-2">
                    <div className="text-2xl">✓</div>
                    <div className="font-medium text-foreground">
                      Nenhuma irregularidade encontrada nas fontes consultadas
                    </div>
                    <p className="max-w-md mx-auto text-xs">
                      Não foram identificados registros negativos de desmatamento, embargos ou
                      inconsistências cadastrais para este perímetro no período selecionado.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {evaluation.alerts.map((al) => {
                      const isRed = al.level === "vermelho";
                      return (
                        <div
                          key={al.id}
                          className={`rounded-md border p-3.5 text-xs transition ${
                            isRed
                              ? "border-destructive/30 bg-destructive/5"
                              : "border-amber-500/30 bg-amber-500/5"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  isRed
                                    ? "bg-destructive text-destructive-foreground"
                                    : "bg-amber-600 text-white"
                                }`}
                              >
                                {al.level}
                              </span>
                              <span className="font-bold text-foreground text-base">
                                {al.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                                  al.kind === "fato"
                                    ? "bg-primary/10 border-primary/20 text-primary"
                                    : "bg-muted border-border text-muted-foreground"
                                }`}
                              >
                                {al.kind === "fato" ? "Registro (Fato)" : "Hipótese de Risco"}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                Confiança: {al.confidence}
                              </span>
                            </div>
                          </div>

                          <p className="text-sm text-foreground/90 leading-relaxed mb-2">
                            {al.detail}
                          </p>

                          <div className="flex flex-wrap items-center justify-between pt-2 border-t border-border/50 text-[11px]">
                            <div className="font-mono text-foreground/80">
                              <strong>Evidência:</strong> {al.evidence}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <span>Fontes:</span>
                              {al.sourceIds.map((s) => (
                                <span key={s} className="rounded bg-background px-1 py-0.5 border">
                                  {SOURCES[s].name.split(" ")[0]}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo da Aba 2: Histórico de Posse e Atividades */}
            {activeTab === "posse" && (
              <div className="p-5 space-y-4">
                <div className="text-xs text-muted-foreground border-b pb-2">
                  Histórico dominial e atividades econômicas desenvolvidas no perímetro. Auxilia a
                  prevenir fraudes documentais e passivos ocultos de solo ou água.
                </div>

                {!area.owners || area.owners.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    Cadeia dominial não disponível para este perímetro no conjunto de dados.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {area.owners.map((owner) => {
                      const act = ACTIVITY_INFO[owner.activity];
                      const hasConcern =
                        act.category === "passivo" || act.category === "exploracao";
                      return (
                        <div
                          key={owner.id}
                          className="rounded-md border p-3.5 bg-background text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-base text-foreground">
                                {owner.name}
                              </span>
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {owner.kind === "pessoa_juridica" ? "PJ" : "PF"}
                              </span>
                            </div>
                            <span className="text-xs font-mono font-medium text-foreground">
                              {owner.fromYear} → {owner.toYear ?? "Presente"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">Atividade declarada:</span>
                            <span className="font-medium text-foreground">{act.label}</span>
                            {hasConcern && (
                              <span className="rounded bg-amber-500/15 text-amber-700 text-[10px] px-1.5 py-0.5 font-medium">
                                {act.category === "passivo"
                                  ? "Risco de Passivo em Solo/Água"
                                  : "Exige Licenciamento"}
                              </span>
                            )}
                          </div>

                          {hasConcern && (
                            <div className="rounded bg-muted/40 p-2.5 text-[11px] text-muted-foreground space-y-1">
                              <div>
                                <strong className="text-foreground">Atenção ao contexto:</strong>{" "}
                                {act.concern}
                              </div>
                              <div>
                                <strong className="text-foreground">Recomendação técnica:</strong>{" "}
                                {act.recommendation}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {area.laborRecords && area.laborRecords.length > 0 && (
                      <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs space-y-1">
                        <div className="font-semibold text-destructive flex items-center gap-1.5">
                          <span>⚠</span> Registro Trabalhista Vinculado à Cadeia de Posse
                        </div>
                        {area.laborRecords.map((l, i) => (
                          <div key={i} className="text-muted-foreground">
                            Ano {l.year}: {l.description}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo da Aba 3: Aspectos Positivos & ODS */}
            {activeTab === "ods" && (
              <div className="p-5 space-y-4">
                <div className="text-xs text-muted-foreground border-b pb-2">
                  Reconhecimento de boas práticas socioambientais e conformidade com os Objetivos de
                  Desenvolvimento Sustentável (ODS da ONU · Agenda 2030).
                </div>

                {!area.positives || area.positives.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum programa ou aspecto positivo cadastrado para este perímetro até o
                    momento.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {area.positives.map((pos) => (
                      <div
                        key={pos.id}
                        className="rounded-md border border-emerald-600/30 bg-emerald-600/5 p-3.5 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-800 text-base">
                            Iniciativa Positiva Identificada
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Confiança: {pos.confidence}
                          </span>
                        </div>

                        <p className="text-sm text-foreground/90 leading-relaxed">{pos.text}</p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-emerald-600/20">
                          <span className="text-[11px] text-muted-foreground mr-1">
                            ODS Contempladas:
                          </span>
                          {pos.ods.map((num) => (
                            <span
                              key={num}
                              className="rounded bg-emerald-700 text-white font-bold px-2 py-0.5 text-[10px]"
                            >
                              ODS {num}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo da Aba 4: Análise com IA */}
            {activeTab === "ia" && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 text-xs">
                  <div className="text-muted-foreground">
                    {aiResult && aiResult.provider !== "regras"
                      ? "Parecer contextual aprimorado pela IA, com salvaguardas."
                      : "Parecer preliminar disponível imediatamente, gerado por regras auditáveis."}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-primary/10 text-primary px-2.5 py-1 font-semibold text-xs">
                      {visibleReport.provider === "azure"
                        ? "Azure AI Foundry"
                        : visibleReport.provider === "openai"
                          ? "OpenAI GPT"
                          : "Prévia por regras"}
                    </span>
                    <button
                      onClick={handleExportPdf}
                      className="rounded-md border border-primary px-3 py-1.5 font-semibold text-primary hover:bg-primary/10"
                    >
                      Exportar PDF
                    </button>
                    <button
                      onClick={handleRunAiAnalysis}
                      disabled={aiLoading}
                      className="rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                    >
                      {aiLoading
                        ? "Aprimorando com IA..."
                        : aiCache.has(currentReportKey)
                          ? "IA já gerada"
                          : "Aprimorar com IA"}
                    </button>
                  </div>
                </div>

                {aiLoading && (
                  <p
                    role="status"
                    className="rounded border border-primary/20 bg-primary/5 p-2.5 text-xs text-muted-foreground"
                  >
                    Consultando a IA. Enquanto isso, o parecer preliminar permanece disponível para
                    leitura e PDF.
                  </p>
                )}

                <div className="space-y-4 text-xs">
                  {/* Aviso da origem dos dados ou falha de integração */}
                  {visibleReport.notice && (
                    <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800">
                      {visibleReport.notice}
                    </div>
                  )}

                  {/* Resumo Executivo */}
                  <div className="rounded-md border p-3.5 bg-background space-y-1">
                    <div className="font-bold text-foreground text-base">Resumo da Avaliação</div>
                    <p className="text-sm text-foreground/90 leading-relaxed font-normal">
                      {visibleReport.analysis.summary}
                    </p>
                  </div>

                  {/* Fatos e Hipóteses interpretados */}
                  {visibleReport.analysis.findings.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-bold text-foreground text-sm uppercase tracking-wider">
                        Interpretação e Correlações
                      </div>
                      {visibleReport.analysis.findings.map((f, i) => (
                        <div
                          key={i}
                          className="rounded border p-2.5 bg-background flex items-start gap-2"
                        >
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-bold uppercase shrink-0 mt-0.5 ${
                              f.type === "fato"
                                ? "bg-primary/10 text-primary"
                                : "bg-amber-500/15 text-amber-800"
                            }`}
                          >
                            {f.type}
                          </span>
                          <div className="flex-1 text-sm text-foreground/90 leading-relaxed">
                            {f.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Próximos Passos Recomendados */}
                  {visibleReport.analysis.nextSteps.length > 0 && (
                    <div className="rounded-md border p-3 bg-muted/20 space-y-1.5">
                      <div className="text-sm font-bold text-foreground">
                        Próximos Passos Recomendados
                      </div>
                      <ul className="list-disc pl-4 space-y-1.5 text-sm text-foreground/90 leading-relaxed">
                        {visibleReport.analysis.nextSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Limitações e Transparência */}
                  {visibleReport.analysis.limitations && (
                    <div className="text-xs text-muted-foreground border-t pt-2 leading-relaxed">
                      <strong>Transparência & Salvaguardas:</strong>{" "}
                      {visibleReport.analysis.limitations}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Rodapé Honesto de Fontes */}
          <footer className="pt-2 text-[11px] text-muted-foreground border-t space-y-1">
            <p>
              <strong>Território Vivo (MVP Hackathon ONU):</strong> As imagens de satélite são reais
              e mudam com o ano (Esri World Imagery Wayback a partir de 2014; Landsat/USGS via
              Microsoft Planetary Computer antes disso). As séries temporais de cobertura e os
              registros cadastrais (CAR, PRODES, IBAMA, MTE, SIGEF) são demonstrativos até a conexão
              com as APIs oficiais do SICAR, TerraBrasilis e MapBiomas.
            </p>
          </footer>
        </section>
      </div>
      <section className="report-print-only" aria-label="Relatório para exportação em PDF">
        <header className="report-print-header">
          <h1>Território Vivo</h1>
          <h2>Parecer preliminar de due diligence territorial e ambiental</h2>
          <p>Emitido em {new Date().toLocaleDateString("pt-BR")} · Documento de demonstração</p>
        </header>
        <div className="report-print-meta">
          <p>
            <strong>Área:</strong> {area.name} — {area.where} ({area.totalHa} ha)
          </p>
          <p>
            <strong>Período:</strong> {validFrom}–{validTo} · <strong>Uso:</strong>{" "}
            {INTENDED_USE_LABEL[intendedUse]}
          </p>
          <p>
            <strong>Origem:</strong>{" "}
            {visibleReport.provider === "regras"
              ? "Regras determinísticas (sem IA)"
              : visibleReport.provider === "azure"
                ? "IA Azure AI Foundry"
                : "IA OpenAI"}
          </p>
          <p>
            <strong>Classificação:</strong> {LEVEL_LABEL[evaluation.level]} ·{" "}
            <strong>Variação florestal simulada:</strong> {lossPct.toFixed(1)}%
          </p>
        </div>
        <h3>Resumo da avaliação</h3>
        <p>{visibleReport.analysis.summary}</p>
        <h3>Interpretação, evidências e hipóteses</h3>
        {visibleReport.analysis.findings.length === 0 ? (
          <p>Nenhum apontamento nas fontes fornecidas. Isso não comprova regularidade.</p>
        ) : (
          <ul>
            {visibleReport.analysis.findings.map((f, i) => (
              <li key={i}>
                <strong>{f.type === "fato" ? "Registro" : "Hipótese"}:</strong> {f.text}{" "}
                <small>(Fontes informadas: {f.sourceIds.join(", ") || "não informadas"})</small>
              </li>
            ))}
          </ul>
        )}
        {visibleReport.analysis.positives.length > 0 && (
          <>
            <h3>Pontos positivos declarados</h3>
            <ul>
              {visibleReport.analysis.positives.map((p, i) => (
                <li key={i}>{p.text}</li>
              ))}
            </ul>
          </>
        )}
        <h3>Próximos passos recomendados</h3>
        <ul>
          {visibleReport.analysis.nextSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
        <h3>Limitações e transparência</h3>
        <p>{visibleReport.analysis.limitations}</p>
        <p className="report-print-warning">
          DEMONSTRAÇÃO: os registros cadastrais e a série histórica de cobertura são simulados. O
          parecer não constitui atestado de regularidade, diagnóstico ambiental ou prova documental.
          Verifique fontes oficiais antes de utilizar os resultados para decisões reais.
        </p>
      </section>
    </main>
  );
}
