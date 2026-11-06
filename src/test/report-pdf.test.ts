import { describe, expect, it } from "vitest";
import { createReportPdf, safePdfText } from "@/lib/report-pdf";
import type { ReportPdfInput } from "@/lib/report-pdf";
import { AREAS } from "@/data/areas";
import { getPreparedReport } from "@/lib/report-preview";

const sample = (): ReportPdfInput => {
  const area = AREAS[0]!;
  return {
    areaName: area.name,
    areaLocation: area.where,
    areaHa: area.totalHa,
    from: 2018,
    to: 2025,
    intendedUse: "Industrial / data center",
    classification: "Amarelo",
    forestVariation: -11.2,
    report: getPreparedReport(area, 2018, 2025, "industrial_data_center"),
    generatedAt: new Date("2026-11-06T12:00:00-03:00"),
  };
};

describe("exportação de relatório em PDF", () => {
  it("gera um arquivo PDF válido com prévia por regras, sem usar o navegador", () => {
    const doc = createReportPdf(sample());
    expect(doc.output().slice(0, 8)).toMatch(/^%PDF-/);
    expect(doc.internal.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(doc.output().length).toBeGreaterThan(1500);
  });

  it("pagina pareceres longos e preserva conteúdo em novas páginas", () => {
    const input = sample();
    input.report = {
      ...input.report,
      analysis: {
        ...input.report.analysis,
        findings: Array.from({ length: 60 }, (_, i) => ({
          text: `Achado ${i}: conferir documentação e evidências do imóvel antes de concluir.`,
          type: "hipotese" as const,
          sourceIds: ["car" as const],
          confidence: "media" as const,
        })),
      },
    };
    const doc = createReportPdf(input);
    expect(doc.internal.getNumberOfPages()).toBeGreaterThan(1);
  });

  it("normaliza símbolos que não existem nas fontes padrão do PDF", () => {
    expect(safePdfText("2018–2025 → revisão • pesquisa")).toBe(
      "2018-2025  para  revisão - pesquisa",
    );
  });
});
