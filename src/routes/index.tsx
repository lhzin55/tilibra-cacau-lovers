import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Território Vivo — Inteligência ambiental em Altamira (PA)" },
      { name: "description", content: "Protótipo: como empresas como Tilibra e Cacau Lovers avaliam um território na Amazônia antes de comprar ou contratar fornecedores." },
      { property: "og:title", content: "Território Vivo — Inteligência ambiental" },
      { property: "og:description", content: "Comparação 2018–2025 com MapBiomas, Sentinel-2 e PRODES para due diligence territorial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Cls = "forest" | "pasture" | "crop" | "urban";
type Case = {
  id: string;
  company: string;
  sector: string;
  question: string;
  area: string;
  totalHa: number;
  y2018: Record<Cls, number>;
  y2025: Record<Cls, number>;
  prodesHa: number;
  prodesPolys: number;
  seed: number;
  risk: "Baixo" | "Moderado" | "Alto";
  analysis: string[];
  next: string[];
};

const CASES: Case[] = [
  {
    id: "tilibra",
    company: "Tilibra",
    sector: "Papelaria · cadeia de papel e celulose",
    question: "A área de um possível fornecedor de madeira/celulose teve conversão de floresta nativa nos últimos 7 anos?",
    area: "Gleba candidata — Altamira (PA), ~6 km²",
    totalHa: 600,
    y2018: { forest: 470, pasture: 95, crop: 25, urban: 10 },
    y2025: { forest: 330, pasture: 205, crop: 52, urban: 13 },
    prodesHa: 112,
    prodesPolys: 4,
    seed: 7,
    risk: "Alto",
    analysis: [
      "A vegetação nativa caiu de 470 ha para 330 ha (−30%), com a principal transição sendo floresta → pastagem.",
      "4 polígonos do PRODES intersectam a área, somando 112 ha de supressão registrada entre 2019 e 2024.",
      "Para uma cadeia de papel com compromisso de origem certificada (ex.: FSC), a área não atende ao critério de 'livre de conversão' no período.",
    ],
    next: ["Solicitar CAR e licenças ao fornecedor", "Excluir da lista até verificação de campo", "Priorizar plantios em áreas já abertas antes de 2008"],
  },
  {
    id: "cacau",
    company: "Cacau Lovers",
    sector: "Chocolate · compra direta de cacau",
    question: "As propriedades de cacau em Altamira que queremos contratar avançaram sobre floresta ou recuperaram áreas degradadas?",
    area: "Propriedade de cacau — Altamira (PA), ~3 km²",
    totalHa: 300,
    y2018: { forest: 150, pasture: 120, crop: 25, urban: 5 },
    y2025: { forest: 158, pasture: 62, crop: 75, urban: 5 },
    prodesHa: 6,
    prodesPolys: 1,
    seed: 23,
    risk: "Baixo",
    analysis: [
      "A vegetação nativa ficou estável (150 → 158 ha), e a pastagem caiu de 120 para 62 ha.",
      "O cacau (agricultura/agrofloresta) cresceu de 25 para 75 ha, majoritariamente sobre antigas pastagens — padrão típico de sistemas agroflorestais.",
      "Apenas 1 polígono PRODES (6 ha) toca a borda da área; recomenda-se confirmar se está dentro ou fora do limite da propriedade.",
    ],
    next: ["Validar o polígono PRODES de borda", "Usar o caso como evidência de cacau livre de desmatamento", "Monitorar anualmente com MapBiomas"],
  },
];

const LABEL: Record<Cls, string> = { forest: "Vegetação nativa", pasture: "Pastagem", crop: "Agricultura / cacau", urban: "Área urbanizada" };
const CLS: Cls[] = ["forest", "pasture", "crop", "urban"];
const BG: Record<Cls, string> = { forest: "bg-forest", pasture: "bg-pasture", crop: "bg-crop", urban: "bg-urban" };
const FILL: Record<Cls, string> = { forest: "fill-forest", pasture: "fill-pasture", crop: "fill-crop", urban: "fill-urban" };

// Deterministic pseudo land-cover grid that matches the class proportions
function grid(mix: Record<Cls, number>, seed: number, n = 24) {
  const total = CLS.reduce((a, c) => a + mix[c], 0);
  const cells = n * n;
  const scores = Array.from({ length: cells }, (_, i) => {
    const x = i % n, y = Math.floor(i / n);
    const v = Math.sin(x * 0.45 + seed) + Math.cos(y * 0.38 + seed * 0.7) + Math.sin((x + y) * 0.21 + seed) * 0.8;
    return { i, v };
  }).sort((a, b) => b.v - a.v);
  const out: Cls[] = new Array(cells);
  let k = 0;
  CLS.forEach((c) => {
    const count = Math.round((mix[c] / total) * cells);
    for (let j = 0; j < count && k < cells; j++) out[scores[k++]!.i] = c;
  });
  while (k < cells) out[scores[k++]!.i] = "forest";
  return out;
}

function MapGrid({ mix, seed, year }: { mix: Record<Cls, number>; seed: number; year: number }) {
  const n = 24;
  const cells = useMemo(() => grid(mix, seed, n), [mix, seed]);
  return (
    <figure className="overflow-hidden rounded-md border bg-card">
      <svg viewBox={`0 0 ${n} ${n}`} className="block aspect-square w-full" shapeRendering="crispEdges">
        {cells.map((c, i) => (
          <rect key={i} x={i % n} y={Math.floor(i / n)} width={1} height={1} className={FILL[c]} />
        ))}
      </svg>
      <figcaption className="flex justify-between px-3 py-2 text-xs text-muted-foreground">
        <span className="font-display text-base text-foreground">{year}</span>
        <span>MapBiomas Col. 11 · 30 m (simulado)</span>
      </figcaption>
    </figure>
  );
}

function Index() {
  const [id, setId] = useState(CASES[0]!.id);
  const c = CASES.find((x) => x.id === id)!;
  const max = Math.max(...CLS.flatMap((k) => [c.y2018[k], c.y2025[k]]));
  const riskCls = c.risk === "Alto" ? "bg-destructive text-destructive-foreground" : c.risk === "Moderado" ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground";

  return (
    <main className="min-h-screen">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <p className="text-xs uppercase tracking-[0.2em] opacity-80">Protótipo · Piloto Altamira, Pará</p>
          <h1 className="mt-3 max-w-3xl text-4xl md:text-5xl">Território Vivo</h1>
          <p className="mt-3 max-w-2xl opacity-90">
            Antes de comprar uma área ou fechar com um fornecedor, veja como o território mudou entre 2018 e 2025 — com satélite, mapas de cobertura e registros oficiais.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <p className="mb-3 text-sm text-muted-foreground">Escolha um exemplo de empresa:</p>
        <div className="grid gap-3 md:grid-cols-2">
          {CASES.map((x) => (
            <button
              key={x.id}
              onClick={() => setId(x.id)}
              className={`rounded-md border p-5 text-left transition ${x.id === id ? "border-primary bg-card ring-2 ring-primary" : "bg-card/50 hover:bg-card"}`}
            >
              <div className="font-display text-2xl">{x.company}</div>
              <div className="text-sm text-muted-foreground">{x.sector}</div>
              <p className="mt-3 text-sm">“{x.question}”</p>
            </button>
          ))}
        </div>

        <section className="mt-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl">{c.company}: {c.area}</h2>
            <p className="text-sm text-muted-foreground">{c.totalHa} ha analisados · período 2018–2025</p>
          </div>
          <span className={`rounded-full px-4 py-1.5 text-sm font-medium ${riskCls}`}>Atenção socioambiental: {c.risk}</span>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr_1.1fr]">
          <MapGrid mix={c.y2018} seed={c.seed} year={2018} />
          <MapGrid mix={c.y2025} seed={c.seed} year={2025} />
          <div className="rounded-md border bg-card p-5">
            <h3 className="text-xl">Cobertura da terra (ha)</h3>
            <div className="mt-4 space-y-4">
              {CLS.map((k) => {
                const d = c.y2025[k] - c.y2018[k];
                return (
                  <div key={k}>
                    <div className="flex justify-between text-sm">
                      <span className="flex items-center gap-2"><i className={`inline-block h-3 w-3 rounded-sm ${BG[k]}`} />{LABEL[k]}</span>
                      <span className={d < 0 ? "text-destructive" : "text-muted-foreground"}>{d > 0 ? "+" : ""}{d} ha</span>
                    </div>
                    <div className="mt-1 space-y-1">
                      <div className={`h-2 rounded-sm opacity-50 ${BG[k]}`} style={{ width: `${(c.y2018[k] / max) * 100}%` }} />
                      <div className={`h-2 rounded-sm ${BG[k]}`} style={{ width: `${(c.y2025[k] / max) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Barra clara = 2018 · barra cheia = 2025</p>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4">
              <div><div className="font-display text-3xl">{c.prodesPolys}</div><div className="text-xs text-muted-foreground">polígonos PRODES</div></div>
              <div><div className="font-display text-3xl">{c.prodesHa} ha</div><div className="text-xs text-muted-foreground">supressão registrada</div></div>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-md border bg-card p-6">
            <h3 className="text-xl">Análise inteligente</h3>
            <ul className="mt-3 space-y-3">
              {c.analysis.map((a) => <li key={a} className="border-l-2 border-accent pl-3">{a}</li>)}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Esta análise descreve mudanças de cobertura. Não declara legalidade ou ilegalidade.
            </p>
          </div>
          <div className="rounded-md border bg-secondary p-6">
            <h3 className="text-xl">Próximos passos sugeridos</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
              {c.next.map((n) => <li key={n}>{n}</li>)}
            </ol>
          </div>
        </section>

        <footer className="mt-10 border-t pt-6 text-xs text-muted-foreground">
          Fontes previstas: MapBiomas Coleção 11 · Sentinel-2 (COPERNICUS/S2_SR_HARMONIZED) · INPE/TerraBrasilis PRODES · MapBiomas Alerta.
          Valores e mapas deste protótipo são fictícios e ilustrativos; os casos de Tilibra e Cacau Lovers são exemplos hipotéticos.
        </footer>
      </div>
    </main>
  );
}
