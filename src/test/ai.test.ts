import { beforeEach, describe, expect, it, vi } from "vitest";
import { AREAS } from "@/data/areas";
import { _resetRateLimit, allowRequest, buildFacts, buildMessages, runAnalysis } from "@/server/ai";

const area = AREAS.find((a) => a.id === "a3")!;
const facts = () => buildFacts(area, 2018, 2025, "industrial_data_center");
const KEY = "sk-teste-chave-secreta-123";

const okResponse = (content: unknown, status = 200) =>
  new Response(
    JSON.stringify({
      choices: [
        { message: { content: typeof content === "string" ? content : JSON.stringify(content) } },
      ],
    }),
    { status },
  );

const goodAnswer = {
  summary: "Lote com histórico de uso químico e CAR pendente.",
  findings: [
    {
      text: "Uso anterior por indústria química merece avaliação do solo.",
      type: "hipotese",
      sourceIds: ["sigef"],
      confidence: "media",
    },
    {
      text: "CAR ainda pendente de análise.",
      type: "fato",
      sourceIds: ["car"],
      confidence: "alta",
    },
    {
      text: "Contaminação confirmada no terreno.",
      type: "fato",
      sourceIds: ["fonte-inventada"],
      confidence: "alta",
    },
    { text: "Item sem nenhuma fonte.", type: "fato", sourceIds: [], confidence: "alta" },
  ],
  positives: [{ text: "Proposta de recomposição de APP.", sourceIds: ["car"] }],
  nextSteps: ["Solicitar avaliação ambiental preliminar."],
  limitations: "Dados simulados de demonstração.",
};

beforeEach(() => _resetRateLimit());

describe("runAnalysis", () => {
  it("sem chave: usa regras e explica como ativar a IA (sem chamar a rede)", async () => {
    const fetchImpl = vi.fn();
    const r = await runAnalysis(facts(), area, { env: {}, fetchImpl });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(r.provider).toBe("regras");
    expect(r.notice).toMatch(/AZURE_OPENAI_KEY/);
    expect(r.analysis.findings.length).toBeGreaterThan(0);
    expect(r.hasSimulatedData).toBe(true);
  });

  it("com chave OpenAI: chama a API, valida e descarta itens com fontes inexistentes", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(okResponse(goodAnswer));
    const r = await runAnalysis(facts(), area, {
      env: { OPENAI_API_KEY: KEY, OPENAI_MODEL: "modelo-x" },
      fetchImpl,
    });
    expect(r.provider).toBe("openai");
    expect(r.model).toBe("modelo-x");
    expect(r.dropped).toBe(2);
    expect(r.analysis.findings.map((f) => f.sourceIds[0])).toEqual(["sigef", "car"]);
    expect(r.analysis.findings.some((f) => /Contaminação confirmada/.test(f.text))).toBe(false);
  });

  it("com chave Microsoft Azure: envia header api-key e endpoint correto do deployment", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(okResponse(goodAnswer));
    const azureKey = "azure-secret-key-456";
    const r = await runAnalysis(facts(), area, {
      env: {
        AZURE_OPENAI_ENDPOINT: "https://meu-recurso.openai.azure.com",
        AZURE_OPENAI_KEY: azureKey,
        AZURE_OPENAI_DEPLOYMENT: "meu-gpt4o",
      },
      fetchImpl,
    });
    expect(r.provider).toBe("azure");
    expect(r.model).toBe("meu-gpt4o");
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toContain(
      "https://meu-recurso.openai.azure.com/openai/deployments/meu-gpt4o/chat/completions",
    );
    expect((init.headers as Record<string, string>)["api-key"]).toBe(azureKey);
    expect(init.body).not.toContain(azureKey);
  });

  it("a mensagem enviada contém os fatos e as regras anti-invenção, sem o objeto interno de avaliação", () => {
    const msgs = buildMessages(facts());
    expect(msgs[0]!.content).toMatch(/NUNCA afirme/);
    expect(msgs[0]!.content).toMatch(/Não invente/);
    expect(msgs[1]!.content).toContain("industria_quimica");
    expect(msgs[1]!.content).toContain("industrial_data_center");
    expect(msgs[1]!.content).not.toContain("_evaluation");
  });

  it.each([
    [401, /chave de API inválida/],
    [404, /deployment ou endpoint não encontrado/],
    [429, /limite de cota/],
    [500, /erro HTTP 500/],
  ])("HTTP %i cai para regras com aviso claro", async (status, msg) => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status }));
    const r = await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    expect(r.provider).toBe("regras");
    expect(r.notice).toMatch(msg);
    expect(JSON.stringify(r)).not.toContain(KEY);
  });

  it("HTTP 400 tenta de novo sem response_format", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 400 }))
      .mockResolvedValueOnce(okResponse(goodAnswer));
    const r = await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    expect(r.provider).toBe("openai");
    expect(JSON.parse(fetchImpl.mock.calls[0]![1].body).response_format).toBeDefined();
    expect(JSON.parse(fetchImpl.mock.calls[1]![1].body).response_format).toBeUndefined();
  });

  it("aceita JSON dentro de cerca de código markdown", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(okResponse("```json\n" + JSON.stringify(goodAnswer) + "\n```"));
    const r = await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    expect(r.provider).toBe("openai");
  });

  it("erro de rede cai para regras determinísticas", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    const r = await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    expect(r.provider).toBe("regras");
    expect(r.notice).toMatch(/Sem conexão/);
  });

  it("limite de uso: depois de 20 chamadas no minuto, protege sem chamar a API", async () => {
    const fetchImpl = vi.fn().mockImplementation(async () => okResponse(goodAnswer));
    for (let i = 0; i < 20; i++)
      await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    const r = await runAnalysis(facts(), area, { env: { OPENAI_API_KEY: KEY }, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(20);
    expect(r.provider).toBe("regras");
    expect(r.notice).toMatch(/Aguarde/);
  });
});

describe("allowRequest", () => {
  it("libera de novo quando a janela expira", () => {
    _resetRateLimit();
    for (let i = 0; i < 20; i++) expect(allowRequest(1_000, 20, 60_000)).toBe(true);
    expect(allowRequest(1_000, 20, 60_000)).toBe(false);
    expect(allowRequest(62_000, 20, 60_000)).toBe(true);
  });
});
