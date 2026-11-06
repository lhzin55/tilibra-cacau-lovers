import { describe, expect, it } from "vitest";
import { AREAS } from "@/data/areas";
import { evaluateArea, THRESHOLDS } from "@/lib/alerts";
import { forestChangePct } from "@/lib/simulation";
import type { Area, IntendedUse } from "@/lib/types";

const get = (id: string) => AREAS.find((a) => a.id === id)!;
function run(area: Area, from = 2018, to = 2025, intendedUse: IntendedUse = "nao_informado") {
  return evaluateArea({
    area,
    from,
    to,
    forestChangePct: forestChangePct(area, from, to),
    intendedUse,
  });
}
const ids = (area: Area, ...args: [number?, number?, IntendedUse?]) =>
  run(area, ...args).alerts.map((a) => a.id);

describe("áreas de demonstração cobrem os quatro estados", () => {
  it("Gleba A é vermelha, com PRODES, embargo e cadastro trabalhista", () => {
    const ev = run(get("a1"));
    expect(ev.level).toBe("vermelho");
    expect(ev.alerts.map((a) => a.id)).toEqual(
      expect.arrayContaining(["prodes", "embargo-2021", "trabalho-a1-o3"]),
    );
  });

  it("Gleba B é normal: nenhuma regra dispara e todas as fontes essenciais foram consultadas", () => {
    const ev = run(get("a2"));
    expect(ev.level).toBe("normal");
    expect(ev.alerts).toHaveLength(0);
    expect(ev.notConsulted).toHaveLength(0);
  });

  it("Lote C é amarelo (CAR pendente + uso anterior químico), sem vermelho", () => {
    const ev = run(get("a3"));
    expect(ev.level).toBe("amarelo");
    expect(ev.alerts.every((a) => a.level === "amarelo")).toBe(true);
  });

  it("Lote D é 'sem dados': ausência de registro NÃO vira 'normal'", () => {
    const ev = run(get("a4"));
    expect(ev.level).toBe("sem_dados");
    expect(ev.notConsulted).toEqual(expect.arrayContaining(["prodes", "car", "ibama"]));
    expect(ev.summary).toMatch(/não indica regularidade/);
  });
});

describe("regras", () => {
  it("R1: PRODES fora do período escolhido não gera alerta", () => {
    expect(ids(get("a1"), 2025, 2025)).not.toContain("prodes");
  });

  it("R1: supressão abaixo dos limiares é amarela; acima é vermelha", () => {
    const base = get("a3"); // 21 ha em 257 ha
    expect(run(base).alerts.find((a) => a.id === "prodes")?.level).toBe("amarelo");
    const big: Area = { ...base, prodes: [{ year: 2022, ha: THRESHOLDS.prodesRedHa }] };
    expect(run(big).alerts.find((a) => a.id === "prodes")?.level).toBe("vermelho");
  });

  it("R4: CAR cancelado é vermelho; CAR pendente é amarelo", () => {
    const a = get("a2");
    const cancelado: Area = { ...a, car: { ...a.car!, status: "cancelado" } };
    expect(run(cancelado).alerts.find((x) => x.id === "car-status")?.level).toBe("vermelho");
    const pendente: Area = { ...a, car: { ...a.car!, status: "pendente" } };
    expect(run(pendente).alerts.find((x) => x.id === "car-status")?.level).toBe("amarelo");
  });

  it("R4: sobreposição no CAR é vermelha", () => {
    const a = get("a2");
    const ov: Area = { ...a, car: { ...a.car!, overlaps: ["Terra Indígena (fictícia)"] } };
    expect(run(ov).alerts.find((x) => x.id === "car-sobreposicao")?.level).toBe("vermelho");
  });

  it("R5: detecta área declarada divergente da medida e não dispara quando coincide", () => {
    expect(ids(get("a1"))).toContain("area-divergente");
    expect(ids(get("a2"))).not.toContain("area-divergente");
  });

  it("R7/R8: hipóteses nunca geram vermelho sozinhas", () => {
    const a = get("a3");
    // Isola as hipóteses: sem PRODES, CAR ativo e sem perda de cobertura.
    const apenasHipoteses: Area = { ...a, prodes: [], car: { ...a.car!, status: "ativo" } };
    const ev = evaluateArea({
      area: apenasHipoteses,
      from: 2018,
      to: 2025,
      forestChangePct: 0,
      intendedUse: "nao_informado",
    });
    expect(ev.alerts.length).toBeGreaterThan(0);
    expect(ev.alerts.every((x) => x.kind === "hipotese")).toBe(true);
    expect(ev.level).toBe("amarelo");
  });

  it("R8: histórico químico gera hipótese com recomendação e cita o uso pretendido", () => {
    const alerta = run(get("a3"), 2018, 2025, "industrial_data_center").alerts.find(
      (x) => x.id === "uso-industria_quimica",
    )!;
    expect(alerta.kind).toBe("hipotese");
    expect(alerta.detail).toMatch(/Industrial \/ data center/);
    expect(alerta.detail).toMatch(/não tem evidência de contaminação/);
  });

  it("R9: convergência de perda de vegetação com PRODES vira vermelho", () => {
    const a = get("a3");
    const ev = evaluateArea({
      area: a,
      from: 2018,
      to: 2025,
      forestChangePct: -20,
      intendedUse: "nao_informado",
    });
    expect(ev.alerts.find((x) => x.id === "convergencia")?.level).toBe("vermelho");
    expect(ev.level).toBe("vermelho");
  });
});

describe("transparência", () => {
  it("todo alerta traz fonte, evidência e tipo", () => {
    for (const area of AREAS) {
      for (const al of run(area).alerts) {
        expect(al.sourceIds.length).toBeGreaterThan(0);
        expect(al.evidence.length).toBeGreaterThan(5);
        expect(["fato", "hipotese"]).toContain(al.kind);
      }
    }
  });

  it("ordena vermelhos antes de amarelos", () => {
    const levels = run(get("a1")).alerts.map((a) => a.level);
    const firstYellow = levels.indexOf("amarelo");
    expect(levels.slice(firstYellow).every((l) => l === "amarelo")).toBe(true);
  });
});
