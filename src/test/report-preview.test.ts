import { describe, expect, it } from "vitest";
import { AREAS } from "@/data/areas";
import { getPreparedReport, reportKey } from "@/lib/report-preview";

describe("parecer preliminar sem IA", () => {
  it("gera pareceres imediatos para todas as quatro areas de demonstracao", () => {
    for (const area of AREAS) {
      const report = getPreparedReport(area, 2018, 2025, "industrial_data_center");
      expect(report.provider).toBe("regras");
      expect(report.analysis.summary.length).toBeGreaterThan(3);
      expect(report.hasSimulatedData).toBe(true);
      expect(report.analysis.limitations).toMatch(/fictícios/);
      expect(report.analysis.nextSteps.length).toBeGreaterThan(0);
    }
  });

  it("gera um parecer sem depender de rede para outros intervalos e usos", () => {
    const report = getPreparedReport(AREAS[0]!, 1995, 2010, "agropecuaria");
    expect(report.analysis.summary).toBeTruthy();
    expect(report.provider).toBe("regras");
  });

  it("usa a mesma chave para anos invertidos e separa areas e usos", () => {
    expect(reportKey("a1", 2018, 2025, "agropecuaria")).toBe(
      reportKey("a1", 2025, 2018, "agropecuaria"),
    );
    expect(reportKey("a1", 2018, 2025, "agropecuaria")).not.toBe(
      reportKey("a2", 2018, 2025, "agropecuaria"),
    );
    expect(reportKey("a1", 2018, 2025, "agropecuaria")).not.toBe(
      reportKey("a1", 2018, 2025, "residencial"),
    );
  });
});
