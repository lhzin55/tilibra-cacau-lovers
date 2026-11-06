import { jsPDF } from "jspdf";
import type { AnalysisResult } from "@/server/ai";

export type ReportPdfInput = {
  areaName: string;
  areaLocation: string;
  areaHa: number;
  from: number;
  to: number;
  intendedUse: string;
  classification: string;
  forestVariation: number;
  report: AnalysisResult;
  generatedAt?: Date;
};

type Color = [number, number, number];

const GREEN: Color = [30, 76, 51];
const DARK: Color = [39, 48, 43];
const MUTED: Color = [94, 108, 100];
const RULE: Color = [208, 224, 212];
const MARGIN = 19;
const PAGE_BOTTOM = 264;
const LINE_HEIGHT = 5.1;

/**
 * As fontes PDF padrão aceitam os acentos latinos, mas não todos os símbolos
 * Unicode das respostas da IA. Normalizamos só os símbolos incompatíveis.
 */
export function safePdfText(value: string): string {
  const normalized = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2192/g, " para ")
    .replace(/\u2248/g, "aproximadamente ")
    .replace(/\u2022/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[\\u200b-\\u200d\\ufeff]/g, "");
  // eslint-disable-next-line no-control-regex
  return normalized.replace(/[^\\x09\\x0a\\x20-\\x7e\\xa0-\\xff]/g, "");
}

/** Cria um PDF real, sem os cabeçalhos e rodapés automáticos do navegador. */
export function createReportPdf(input: ReportPdfInput): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: false,
  });
  doc.setProperties({
    title: "Território Vivo - Relatório",
    subject: "Relatório de análise territorial e ambiental (demonstração)",
    author: "Território Vivo",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - 2 * MARGIN;
  let y = 0;

  const newPage = () => {
    doc.addPage();
    y = 23;
  };

  const ensureRoom = (height: number) => {
    if (y + height > PAGE_BOTTOM) newPage();
  };

  const body = (
    text: string,
    opts: {
      size?: number;
      color?: Color;
      indent?: number;
      after?: number;
      bold?: boolean;
    } = {},
  ) => {
    const size = opts.size ?? 10;
    const indent = opts.indent ?? 0;
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? DARK));
    const lines = doc.splitTextToSize(safePdfText(text), contentWidth - indent) as string[];
    for (const line of lines) {
      ensureRoom(LINE_HEIGHT + 1);
      doc.text(line, MARGIN + indent, y);
      y += LINE_HEIGHT;
    }
    y += opts.after ?? 4;
  };

  const heading = (title: string) => {
    ensureRoom(18);
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...GREEN);
    doc.text(safePdfText(title), MARGIN, y);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.35);
    doc.line(MARGIN, y + 2.5, pageWidth - MARGIN, y + 2.5);
    y += 9;
  };

  const list = (items: string[]) => {
    if (!items.length) {
      body("Nenhum apontamento registrado nas fontes fornecidas. Isso não comprova regularidade.");
      return;
    }
    items.forEach((item, index) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.7);
      const lines = doc.splitTextToSize(safePdfText(item), contentWidth - 8) as string[];
      ensureRoom(Math.min(lines.length * LINE_HEIGHT + 4, 17));
      doc.setTextColor(...GREEN);
      doc.setFont("helvetica", "bold");
      doc.text(String(index + 1) + ".", MARGIN + 1, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...DARK);
      for (const line of lines) {
        ensureRoom(LINE_HEIGHT + 1);
        doc.text(line, MARGIN + 8, y);
        y += LINE_HEIGHT;
      }
      y += 3;
    });
  };

  // Cabeçalho principal: sem a assinatura, que aparece apenas no rodapé final.
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageWidth, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...GREEN);
  doc.text("Território Vivo", MARGIN, 25);
  doc.setFontSize(12);
  doc.text("Relatório de análise territorial e ambiental", MARGIN, 34);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.setFontSize(8.8);
  const issued = (input.generatedAt ?? new Date()).toLocaleDateString("pt-BR");
  doc.text("Emitido em " + issued + "  |  Documento de demonstração", MARGIN, 41);
  doc.setDrawColor(...RULE);
  doc.line(MARGIN, 46, pageWidth - MARGIN, 46);
  y = 54;

  const origin =
    input.report.provider === "azure"
      ? "IA Azure AI Foundry"
      : input.report.provider === "openai"
        ? "IA OpenAI"
        : "Regras determinísticas (sem IA)";

  const metadata = [
    "Área: " + input.areaName + " - " + input.areaLocation + " (" + input.areaHa + " ha)",
    "Período: " + input.from + " a " + input.to + "  |  Uso pretendido: " + input.intendedUse,
    "Origem: " + origin + "  |  Classificação: " + input.classification,
    "Variação florestal simulada: " + input.forestVariation.toFixed(1) + "%",
  ];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.3);
  const metadataLines = metadata.flatMap(
    (line) => doc.splitTextToSize(safePdfText(line), contentWidth - 14) as string[],
  );
  const metadataHeight = 11 + metadataLines.length * LINE_HEIGHT;
  ensureRoom(metadataHeight + 2);
  doc.setFillColor(241, 246, 242);
  doc.setDrawColor(...RULE);
  doc.roundedRect(MARGIN, y, contentWidth, metadataHeight, 2, 2, "FD");
  doc.setTextColor(...DARK);
  let metaY = y + 8;
  metadataLines.forEach((line) => {
    doc.text(line, MARGIN + 7, metaY);
    metaY += LINE_HEIGHT;
  });
  y += metadataHeight + 7;

  heading("Resumo da avaliação");
  body(input.report.analysis.summary);

  heading("Interpretação, evidências e hipóteses");
  list(
    input.report.analysis.findings.map(
      (finding) =>
        (finding.type === "fato" ? "Registro: " : "Hipótese: ") +
        finding.text +
        " (Fontes informadas: " +
        (finding.sourceIds.join(", ") || "não informadas") +
        ")",
    ),
  );

  if (input.report.analysis.positives.length > 0) {
    heading("Pontos positivos declarados");
    list(input.report.analysis.positives.map((item) => item.text));
  }

  heading("Próximos passos recomendados");
  list(input.report.analysis.nextSteps);

  heading("Limitações e transparência");
  body(input.report.analysis.limitations);
  y += 2;
  body(
    "DEMONSTRAÇÃO: os registros cadastrais, a série histórica de cobertura e os dados de posse " +
      "são simulados. Este documento não é atestado de regularidade, diagnóstico ambiental " +
      "ou prova documental. É necessário verificar as bases oficiais antes de decisões reais.",
    { size: 9, color: MUTED, after: 4 },
  );

  // A assinatura solicitada aparece UMA única vez, no rodapé da última página.
  if (y > pageHeight - 33) newPage();
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, pageHeight - 24, pageWidth - MARGIN, pageHeight - 24);
  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Inteligência Territorial na Amazônia", MARGIN, pageHeight - 16);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.setFontSize(9);
  doc.text("Gerado por usuário teste", MARGIN, pageHeight - 10);

  return doc;
}

export function downloadReportPdf(input: ReportPdfInput): void {
  const pdf = createReportPdf(input);
  const slug = input.areaName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  pdf.save("relatorio-" + slug + "-" + input.from + "-" + input.to + ".pdf");
}
