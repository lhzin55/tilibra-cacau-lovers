import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";

const SatMap = lazy(() => import("@/components/SatMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Território Vivo — Verificação de áreas na Amazônia" },
      { name: "description", content: "Verifique o estado atual e o histórico de uso da terra de uma área no Pará antes de comprar ou contratar." },
      { property: "og:title", content: "Território Vivo — Verificação de áreas" },
      { property: "og:description", content: "Estado atual, histórico 1985–2025 e registros de desmatamento de uma área." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Cls = "forest" | "pasture" | "crop" | "urban";
const CLS: Cls[] = ["forest", "pasture", "crop", "urban"];
const LABEL: Record<Cls, string> = { forest: "Vegetação nativa", pasture: "Pastagem", crop: "Agricultura", urban: "Urbanizada" };
const BG: Record<Cls, string> = { forest: "bg-forest", pasture: "bg-pasture", crop: "bg-crop", urban: "bg-urban" };
const FILL: Record<Cls, string> = { forest: "fill-forest", pasture: "fill-pasture", crop: "fill-crop", urban: "fill-urban" };
const STROKE: Record<Cls, string> = { forest: "stroke-forest", pasture: "stroke-pasture", crop: "stroke-crop", urban: "stroke-urban" };

type Area = {
  id: string;
  name: string;
  where: string;
  totalHa: number;
  coords: [number, number][];
  // forest share at 1985 and 2025, crop share 2025, urban share 2025, year conversion accelerates
  f0: number; f1: number; crop: number; urban: number; pivot: number;
  prodes: { year: number; ha: number }[];
  seed: number;
};

const box = (lat: number, lng: number, d: number): [number, number][] => [
  [lat + d, lng - d * 1.3], [lat + d * 0.8, lng + d * 1.2], [lat - d, lng + d], [lat - d * 0.9, lng - d * 1.1],
];

const AREAS: Area[] = [
  { id: "a1", name: "Gleba Transamazônica km 40", where: "Altamira (PA) · BR-230 oeste", totalHa: 620, coords: box(-3.33, -52.55, 0.012),
    f0: 0.96, f1: 0.42, crop: 0.06, urban: 0.01, pivot: 2010, prodes: [{ year: 2019, ha: 38 }, { year: 2021, ha: 44 }, { year: 2024, ha: 31 }], seed: 3 },
  { id: "a2", name: "Fazenda Rio Xingu", where: "Altamira (PA) · margem do Xingu", totalHa: 340, coords: box(-3.42, -52.18, 0.009),
    f0: 0.9, f1: 0.82, crop: 0.08, urban: 0, pivot: 2005, prodes: [], seed: 11 },
  { id: "a3", name: "Lote Vila Nova", where: "Altamira (PA) · vicinal sul", totalHa: 180, coords: box(-3.55, -52.4, 0.007),
    f0: 0.88, f1: 0.55, crop: 0.18, urban: 0.04, pivot: 2017, prodes: [{ year: 2022, ha: 21 }], seed: 19 },
];

const YEARS = Array.from({ length: 41 }, (_, i) => 1985 + i);

function mixAt(a: Area, y: number): Record<Cls, number> {
  const t = 1 / (1 + Math.exp(-(y - a.pivot) / 4));
  const t0 = 1 / (1 + Math.exp(-(1985 - a.pivot) / 4));
  const t1 = 1 / (1 + Math.exp(-(2025 - a.pivot) / 4));
  const p = (t - t0) / (t1 - t0);
  const forest = a.f0 + (a.f1 - a.f0) * p;
  const crop = a.crop * Math.max(0, (y - 2000) / 25);
  const urban = a.urban * p;
  const pasture = Math.max(0, 1 - forest - crop - urban);
  const r = (v: number) => Math.round(v * a.totalHa);
  return { forest: r(forest), pasture: r(pasture), crop: r(crop), urban: r(urban) };
}

function grid(mix: Record<Cls, number>, seed: number, n = 28) {
  const total = CLS.reduce((s, c) => s + mix[c], 0) || 1;
  const cells = n * n;
  const order = Array.from({ length: cells }, (_, i) => {
    const x = i % n, y = Math.floor(i / n);
    return { i, v: Math.sin(x * 0.4 + seed) + Math.cos(y * 0.33 + seed * 0.7) + Math.sin((x + y) * 0.2 + seed) * 0.8 };
  }).sort((a, b) => a.v - b.v);
  const out: Cls[] = new Array(cells).fill("forest");
  let k = 0;
  (["urban", "crop", "pasture"] as Cls[]).forEach((c) => {
    const count = Math.round((mix[c] / total) * cells);
    for (let j = 0; j < count && k < cells; j++) out[order[k++]!.i] = c;
  });
  return out;
}

function CoverGrid({ mix, seed }: { mix: Record<Cls, number>; seed: number }) {
  const n = 28;
  const cells = useMemo(() => grid(mix, seed, n), [mix, seed]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="block aspect-square w-full rounded-md" shapeRendering="crispEdges">
      {cells.map((c, i) => <rect key={i} x={i % n} y={Math.floor(i / n)} width={1} height={1} className={FILL[c]} />)}
    </svg>
  );
}

function History({ area, from, to, cursor }: { area: Area; from: number; to: number; cursor: number }) {
  const W = 600, H = 180;
  const x = (y: number) => ((y - 1985) / 40) * W;
  const yv = (v: number) => H - (v / area.totalHa) * H;
  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full">
      <rect x={x(from)} y={0} width={x(to) - x(from)} height={H} className="fill-muted" />
      {CLS.map((c) => (
        <polyline key={c} fill="none" strokeWidth={2.5} className={STROKE[c]}
          points={YEARS.map((y) => `${x(y)},${yv(mixAt(area, y)[c])}`).join(" ")} />
      ))}
      {area.prodes.map((p) => <circle key={p.year} cx={x(p.year)} cy={H - 6} r={5} className="fill-destructive" />)}
      <line x1={x(cursor)} x2={x(cursor)} y1={0} y2={H} className="stroke-foreground" strokeDasharray="3 3" />
      {[1985, 1995, 2005, 2015, 2025].map((y) => (
        <text key={y} x={x(y)} y={H + 16} textAnchor={y === 2025 ? "end" : y === 1985 ? "start" : "middle"} className="fill-muted-foreground text-[11px]">{y}</text>
      ))}
    </svg>
  );
}

function Index() {
  const [areaId, setAreaId] = useState(AREAS[0]!.id);
  const [from, setFrom] = useState(2018);
  const [to, setTo] = useState(2025);
  const [cursor, setCursor] = useState(2025);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const area = AREAS.find((a) => a.id === areaId)!;
  const a = mixAt(area, from), b = mixAt(area, to), now = mixAt(area, cursor);
  const prodesIn = area.prodes.filter((p) => p.year >= from && p.year <= to);
  const prodesHa = prodesIn.reduce((s, p) => s + p.ha, 0);
  const lossPct = a.forest ? ((b.forest - a.forest) / a.forest) * 100 : 0;
  const status = lossPct <= -15 || prodesHa > 30 ? "Alto" : lossPct <= -5 || prodesHa > 0 ? "Moderado" : "Baixo";
  const statusCls = status === "Alto" ? "bg-destructive text-destructive-foreground" : status === "Moderado" ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground";

  const findings = [
    `Vegetação nativa passou de ${a.forest} ha (${from}) para ${b.forest} ha (${to}), variação de ${lossPct.toFixed(1)}%.`,
    `Pastagem: ${a.pasture} → ${b.pasture} ha. Agricultura: ${a.crop} → ${b.crop} ha.`,
    prodesIn.length
      ? `${prodesIn.length} registro(s) PRODES/INPE no período, somando ${prodesHa} ha de supressão (${prodesIn.map((p) => p.year).join(", ")}).`
      : "Nenhum registro PRODES/INPE de supressão dentro da área no período.",
    b.pasture > a.pasture && b.forest < a.forest ? "Principal transição observada: vegetação nativa → pastagem." : "Sem conversão relevante de vegetação nativa no período.",
  ];

  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b bg-primary px-5 py-3 text-primary-foreground">
        <div className="font-display text-xl">Território Vivo</div>
        <div className="text-xs opacity-80">Piloto · Altamira, Pará</div>
      </header>

      <div className="grid flex-1 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-6 border-r bg-card p-5">
          <div>
            <h2 className="text-lg">Área a verificar</h2>
            <div className="mt-2 space-y-2">
              {AREAS.map((x) => (
                <button key={x.id} onClick={() => setAreaId(x.id)}
                  className={`w-full rounded-md border p-3 text-left text-sm transition ${x.id === areaId ? "border-primary ring-2 ring-primary" : "hover:bg-muted"}`}>
                  <div className="font-medium">{x.name}</div>
                  <div className="text-xs text-muted-foreground">{x.where} · {x.totalHa} ha</div>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Também é possível clicar no polígono no mapa.</p>
          </div>

          <div>
            <h2 className="text-lg">Período de comparação</h2>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {[["De", from, setFrom], ["Até", to, setTo]].map(([l, v, set]) => (
                <label key={l as string} className="space-y-1">
                  <span className="text-xs text-muted-foreground">{l as string}</span>
                  <select value={v as number} onChange={(e) => (set as (n: number) => void)(+e.target.value)}
                    className="w-full rounded-md border bg-background px-2 py-1.5">
                    {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-md border p-4">
            <div className="text-xs text-muted-foreground">Nível de atenção</div>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-medium ${statusCls}`}>{status}</span>
            <p className="mt-2 text-xs text-muted-foreground">Indicador descritivo. Não declara legalidade.</p>
          </div>
        </aside>

        <section className="space-y-5 p-5">
          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div className="overflow-hidden rounded-md border">
              <div className="border-b bg-card px-4 py-2 text-sm">Imagem de satélite atual · {area.name}</div>
              <div className="h-[380px]">
                {mounted && (
                  <Suspense fallback={<div className="h-full bg-muted" />}>
                    <SatMap polygons={AREAS.map((x) => ({ id: x.id, coords: x.coords }))} selected={areaId} onSelect={setAreaId} />
                  </Suspense>
                )}
              </div>
            </div>

            <div className="rounded-md border bg-card p-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg">Cobertura em {cursor}</h3>
                <span className="text-xs text-muted-foreground">MapBiomas 30 m</span>
              </div>
              <div className="mt-3"><CoverGrid mix={now} seed={area.seed} /></div>
              <input type="range" min={1985} max={2025} value={cursor} onChange={(e) => setCursor(+e.target.value)} className="mt-3 w-full accent-primary" />
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {CLS.map((c) => (
                  <div key={c} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><i className={`h-2.5 w-2.5 rounded-sm ${BG[c]}`} />{LABEL[c]}</span>
                    <span className="tabular-nums">{now[c]} ha</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div className="rounded-md border bg-card p-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg">Histórico 1985–2025</h3>
                <span className="text-xs text-muted-foreground">faixa cinza = período escolhido · ● PRODES</span>
              </div>
              <div className="mt-3"><History area={area} from={from} to={to} cursor={cursor} /></div>
            </div>

            <div className="rounded-md border bg-card p-4">
              <h3 className="text-lg">Análise {from}–{to}</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {findings.map((f) => <li key={f} className="border-l-2 border-accent pl-3">{f}</li>)}
              </ul>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Protótipo: imagem de satélite real (Esri); cobertura, histórico e registros PRODES são simulados até a integração com MapBiomas, Sentinel-2 e INPE/TerraBrasilis.
          </p>
        </section>
      </div>
    </main>
  );
}
