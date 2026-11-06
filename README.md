# Território Vivo 🌳🔍

> **Due Diligence e Inteligência Territorial na Amazônia**  
> Verificação preditiva e contextual de histórico ambiental, dominial e riscos antes de comprar, financiar ou contratar imóveis rurais.  
> _Projeto desenvolvido para o Hackathon ONU · Alinhado à Agenda 2030 (ODS)._

---

## 📌 Visão Geral (Overview)

O **Território Vivo** é uma plataforma que cruza múltiplas fontes governamentais e não governamentais para responder uma pergunta crítica: **o que realmente aconteceu nesta propriedade antes da negociação?**

Diferente de sistemas que apenas mostram se há uma queimada recente, o Território Vivo avalia o **contexto histórico e dominial completo**, identificando:

- Supressão de vegetação nativa acumulada (PRODES/INPE) e evolução de cobertura (1985–2025).
- Histórico de proprietários e atividades econômicas anteriores (ex.: indústria química que pode deixar passivo oculto no solo).
- Embargos ambientais vigentes ou passados (IBAMA).
- Inconsistências cadastrais no CAR (divergência entre área medida no polígono e área autodeclarada).
- Presença de proprietários em cadastros trabalhistas (MTE).
- Reconhecimento de boas práticas socioambientais e alinhamento às **ODS (Objetivos de Desenvolvimento Sustentável da ONU)**.
- **Parecer contextual gerado por Inteligência Artificial (Microsoft Azure OpenAI / GPT)** com salvaguardas anti-alucinação e diferenciação entre fatos e hipóteses.

---

## 🚀 Como Executar Localmente (Standalone, sem dependência externa)

O projeto é 100% independente, não exige login e roda em qualquer máquina com **Node.js >= 20.12**.

### 1. Clonar o repositório

```bash
git clone https://github.com/lhzin55/tilibra-cacau-lovers.git
cd tilibra-cacau-lovers
```

### 2. Instalar dependências

```bash
npm install
```

### 3. Configurar variáveis de ambiente (Opcional para IA)

Copie o arquivo de exemplo:

```bash
cp .env.example .env   # No Windows: copy .env.example .env
```

Preencha suas credenciais do **Microsoft Azure OpenAI**:

```env
AZURE_OPENAI_ENDPOINT="https://seu-recurso.openai.azure.com/"
AZURE_OPENAI_KEY="sua-chave-azure"
AZURE_OPENAI_DEPLOYMENT="nome-do-deployment-ou-agente"
AZURE_OPENAI_API_VERSION="2024-06-01"
```

_(Nota: Se nenhuma chave for configurada, o sistema funciona normalmente utilizando o **motor de regras determinísticas auditáveis** como fallback)._

### 4. Executar em modo desenvolvimento

```bash
npm run dev
```

Acesse no navegador: **`http://localhost:3000`** (ou a porta indicada no terminal).

### 5. Compilar e rodar versão de produção (Node Server)

```bash
npm run build
npm start
```

---

## 🛰️ Imagens de Satélite por Ano (reais)

O controle de ano do mapa carrega **imagem de satélite real daquela época**, não uma simulação:

| Anos      | Fonte                                                                                                 | Resolução                      |
| --------- | ----------------------------------------------------------------------------------------------------- | ------------------------------ |
| 2014–2025 | Esri World Imagery Wayback (arquivo datado do mosaico)                                                | varia por local (0,3 m a 15 m) |
| 1985–2013 | Landsat 4/5/7/8 (USGS/NASA) via Microsoft Planetary Computer, mosaico das cenas menos nubladas do ano | 30 m                           |

- Nos anos a partir de 2014 há um seletor **Alta resolução (Esri) / Landsat 30 m**; o Landsat permite comparar 1993 e 2025 com o mesmo tipo de sensor.
- A legenda do mapa mostra a fonte e a data da cena. Se não houver imagem para o ano (ou faltar internet), o mapa **avisa** e não mostra outra época no lugar.
- A Amazônia é nublada: alguns anos terão nuvens na cena. Isso é a realidade do arquivo, não um erro.
- A **porcentagem de floresta e as classes de cobertura continuam simuladas** (rotuladas assim na tela) até a integração com o MapBiomas.
- Requer internet. Em uma rede Wi-Fi isolada (sem saída para a internet) o mapa não carrega; para demonstração offline, deixe a página aberta com o ano desejado já carregado ou use um hotspot com internet.

**Verificar na sua máquina** (Node 22+): `npm run check:imagery` baixa um tile real da área em 1985, 1993, 2005, 2013, 2014, 2019 e 2025 e mostra ✓ ou ✗ por ano. Para testar anos específicos: `npm run check:imagery -- 1990,2000`.

### Parecer imediato e exportação em PDF

- A aba **Parecer Integrado** já abre com uma prévia por regras (sem IA), preparada para as quatro áreas do cenário padrão e recalculada imediatamente para outros períodos e usos.
- **Aprimorar com IA** consulta o provedor somente quando solicitado; a prévia continua visível durante a espera e em falhas da IA.
- Pareceres da IA obtidos com sucesso são reutilizados durante a sessão para a mesma área, período e uso, evitando requisições repetidas.
- **Exportar PDF** baixa diretamente um arquivo PDF A4 formatado com resumo, achados, recomendações e limitações, sem os cabeçalhos automáticos do navegador. A assinatura **Inteligência Territorial na Amazônia · Gerado por usuário teste** aparece somente no rodapé da última página.
- O relatório conserva os avisos sobre dados fictícios e não substitui verificações oficiais.

## 🏗️ Arquitetura e Tecnologias

- **Frontend & Fullstack Framework:** [TanStack Start](https://tanstack.com/start) + [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Estilização:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Mapas & Geoprocessamento:** [Leaflet](https://leafletjs.com/) sobre imagens orbitais de alta resolução (Esri World Imagery) + cálculo de área por Shoelace (`polygonAreaHa`).
- **Motor de Alertas Auditável:** 9 regras determinísticas (R1 a R9) classificando em _Normal_, _Amarelo_, _Vermelho_ e _Sem Dados Suficientes_ (ausência de dados nunca é tratada como regularidade).
- **Inteligência Artificial:** [Microsoft Azure OpenAI](https://azure.microsoft.com/products/ai-services/openai-service) (GPT) executado estritamente via Server Function (`analyzeArea`), garantindo que nenhuma chave de API ou dado sensível transite para o cliente.
- **Testes Automatizados:** [Vitest](https://vitest.dev/) com cobertura de cálculos geométricos, regras de alerta e resiliência de IA.

---

## 🎯 Diferenciais em Relação a Outras Soluções

| Aspecto                     | Abordagem Tradicional                                 | Território Vivo                                                                                                                       |
| :-------------------------- | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **Foco da Análise**         | Apenas detecção de foco de queimada ou alerta pontual | **Contexto histórico completo:** posse anterior, CAR, embargos e passivos ocultos                                                     |
| **Inteligência Artificial** | Elemento decorativo ou chatbot genérico               | **Agente de due diligence:** cruza fatos consolidados, aponta o que investigar e separa fatos de hipóteses                            |
| **Critério de Alerta**      | Ausência de alerta é considerada "área limpa"         | **Honestidade de dados:** se uma fonte não foi consultada, o status é "Sem dados suficientes", prevenindo falsa sensação de segurança |
| **Equilíbrio de Avaliação** | Apenas lista penalidades e denúncias                  | **Reconhece aspectos positivos e projetos alinhados às ODS da ONU**                                                                   |
| **Prevenção de Fraudes**    | Aceita memorial autodeclarado do CAR                  | **Compara área declarada x polígono medido** e audita rotatividade atípica de proprietários                                           |

---

## 🌍 Alinhamento com a Agenda 2030 (ONU)

- **ODS 15 (Vida Terrestre):** Proteção dos biomas contra degradação e restauração de áreas de floresta nativa.
- **ODS 12 (Consumo e Produção Responsáveis):** Rastreabilidade para cadeias de suprimentos sustentáveis e due diligence imobiliária.
- **ODS 8 (Trabalho Decente):** Verificação cruzada contra listas de trabalho análogo ao escravo na cadeia dominial.
- **ODS 13 (Ação contra a Mudança Global do Clima):** Redução da dívida de carbono através do combate preventivo ao desmatamento ilegal.

---

## 🔮 Visão de Longo Prazo (3 a 5 anos)

1. **Redução da Dívida de Carbono:** Impedir que investidores comprem áreas com passivo ambiental oculto, cortando o fluxo financeiro que incentiva a grilagem e a degradação florestal.
2. **Integração com Sensores IoT de Campo:** Roadmap pronto para recepção de telemetria de microcontroladores (ESP32/Arduino) monitorando microclima e qualidade de solo in loco.
3. **Expansão Multibioma:** Extensão da arquitetura, hoje validada na Amazônia (Altamira/PA), para o Cerrado, Caatinga e Mata Atlântica.

---

## 🧪 Testes

Para executar a bateria de testes automatizados:

```bash
npm test
```

---

_English summary available: This project provides territorial due diligence for the Amazon biome, cross-referencing satellite data, CAR registration, ownership history, and labor records using Azure OpenAI and deterministic audit rules._
