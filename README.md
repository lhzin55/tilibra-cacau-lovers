# Forest Trace AI 🌳🔎

**Idiomas:** 🇧🇷 **Português (Brasil)** | [🇺🇸 English](README.en.md)

**Inteligência Territorial na Amazônia**  
Plataforma de apoio à auditoria ambiental e territorial, à due diligence de imóveis rurais e à prevenção de riscos socioambientais.

> **Status: MVP demonstrativo em desenvolvimento.** As imagens históricas de satélite são reais, mas os perímetros, a evolução da cobertura, os registros cadastrais, a cadeia de posse e vários alertas são **simulados**. O sistema **ainda não certifica conformidade legal** nem consulta automaticamente todos os órgãos oficiais.

## 1. O problema

Empresas brasileiras e multinacionais compram, financiam ou operam propriedades rurais, projetos agropecuários, áreas de mineração e concessões florestais. Antes e depois de uma negociação, precisam examinar documentos extensos e verificar obrigações ambientais e territoriais, muitas vezes dispersas entre instituições e sistemas diferentes.

Embora já existam órgãos oficiais e bases públicas importantes — como **SICAR/CAR, INPE/PRODES, MapBiomas, IBAMA e INCRA/SIGEF** — reunir as informações, interpretar o histórico de uma propriedade e confrontar as declarações com evidências pode exigir grande esforço técnico e jurídico.

A oportunidade do Forest Trace AI é **facilitar esse cruzamento e tornar os riscos visíveis antes de uma decisão**. O objetivo futuro é automatizar verificações autorizadas, com rastreabilidade das fontes, sem substituir os órgãos competentes.

## 2. Nossa solução

O **Forest Trace AI** foi concebido como uma plataforma para **verificação de conformidade ambiental e territorial antes da compra, venda, financiamento ou exploração de uma área**, com possibilidade futura de monitoramento contínuo após a operação.

Em sua visão completa, o usuário cadastra o perímetro da propriedade, anexa ou informa documentos relevantes e recebe alertas, evidências históricas e um relatório explicável. **No MVP atual**, o usuário seleciona **quatro áreas fictícias de demonstração** em Altamira (PA); o cadastro livre de imóveis, a validação documental em tempo real e o monitoramento automatizado ainda fazem parte do roadmap.

### Como seria uma auditoria completa

Imagine uma empresa interessada em adquirir uma fazenda de **5.000 hectares no Pará**:

| Etapa | Verificação pretendida | Possível inconsistência |
| --- | --- | --- |
| **1. Validação territorial** | Comparar perímetro, matrícula, memorial descritivo e referências fundiárias | Sobreposição de imóveis ou divergência de hectares |
| **2. Análise ambiental** | Comparar imagens de satélite e séries oficiais de cobertura | Indícios de supressão ou mudança no uso da terra |
| **3. Reserva Legal e APP** | Localizar áreas protegidas e confrontá-las com a ocupação | Uso incompatível com restrições aplicáveis |
| **4. Regularidade documental** | Verificar CAR, autorizações e licenças pertinentes à atividade | Registro inconsistente ou documento ausente |
| **5. Restrições ambientais** | Consultar embargos e outras áreas com proteção legal | Interseção com área embargada ou protegida |
| **6. Acompanhamento** | Repetir verificações após a aquisição | Novos alertas, mudanças na cobertura ou pendências |

**Importante:** essa tabela descreve o **fluxo planejado para a plataforma completa**, não seis integrações oficiais já disponíveis.

## 3. Contexto legal — exemplos ilustrativos

### Reserva Legal na Amazônia Legal

O **Código Florestal (Lei nº 12.651/2012, art. 12)** prevê, **como regra geral**, Reserva Legal de **80% para imóveis situados em área de florestas na Amazônia Legal**. A lei estabelece percentuais distintos para outras formações vegetais, além de hipóteses específicas, disposições de transição e exceções legais.

**Exemplo didático:** uma propriedade hipotética de **1.000 hectares** situada integralmente em área de floresta na Amazônia Legal pode ter, como referência geral:

- **800 hectares** destinados à Reserva Legal (80%);
- **200 hectares** restantes (20%), que **não são automaticamente liberados** para qualquer uso: ainda se aplicam regras de APP, outras restrições ambientais, cadastro, autorizações e a situação jurídica do imóvel.

**Reserva Legal não é sinônimo de toda vegetação existente**, e nem uma imagem de satélite, isoladamente, comprova a situação jurídica da área. A apuração depende da tipologia vegetal, do histórico, de eventuais regimes especiais, dos limites do imóvel e da documentação aplicável.

Fonte: [Lei nº 12.651/2012 — Código Florestal, texto atualizado (Câmara dos Deputados)](https://www2.camara.leg.br/legin/fed/lei/2012/lei-12651-25-maio-2012-613076-normaatualizada-pl.html).

### Licenciamento Ambiental

A **Lei nº 15.190/2025 (Lei Geral do Licenciamento Ambiental)** estabelece normas gerais para o licenciamento de atividades e empreendimentos abrangidos pela legislação ambiental. **A exigência, a modalidade, os procedimentos e o órgão competente dependem da atividade, de seu impacto e das normas aplicáveis**; o Forest Trace AI não emite nem substitui licenças ou autorizações.

Fonte: [Lei nº 15.190/2025 — Portal da Câmara dos Deputados](https://www2.camara.leg.br/legin/fed/lei/2025/lei-15190-8-agosto-2025-797833-norma-pl.html).

> **Atenção jurídica:** esses exemplos são informativos, não constituem parecer jurídico. Antes de concluir que há infração, é necessário conferir a legislação vigente, as exceções, a competência do órgão e os documentos oficiais do caso.

## 4. O que o protótipo já faz

| Funcionalidade | Situação atual |
| --- | --- |
| Seleção de quatro perímetros em Altamira (PA) | ✅ **Funcional — áreas fictícias** |
| Mapa interativo com alternância por ano | ✅ **Funcional** |
| Imagens históricas Esri Wayback e Landsat | ✅ **Consulta a serviços reais**, sujeita à disponibilidade e qualidade da cena |
| Visualização de cobertura e evolução da vegetação | ✅ **Funcional com dados simulados** |
| Comparação de anos e destaques do período | ✅ **Funcional com séries simuladas** |
| Alertas de risco por regras determinísticas | ✅ **Funcional com registros demonstrativos** |
| Histórico fictício de posse e atividades | ✅ **Funcional para demonstração** |
| Parecer preliminar instantâneo por regras | ✅ **Funcional, não depende de IA externa** |
| Interpretação complementar com IA Azure/OpenAI | ✅ **Opcional**, depende de chave, endpoint e disponibilidade do provedor |
| Reutilização de pareceres da IA durante a sessão | ✅ **Funcional** |
| Download de relatório em PDF A4 | ✅ **Funcional**, com limitações e procedência indicadas |
| Importar perímetro real e documentos da empresa | 🔜 **Planejado** |
| Consultar CAR/PRODES/IBAMA/SIGEF oficialmente em tempo real | 🔜 **Integrações pendentes** |
| Auditar Reserva Legal/APP e licenças com dados oficiais | 🔜 **Planejado; requer validação técnica e jurídica** |
| Monitoramento contínuo e notificações pós-compra | 🔜 **Planejado** |

### Fontes e transparência

| Base / referência | Uso no MVP | Natureza dos dados |
| --- | --- | --- |
| **Esri World Imagery Wayback** | Versões históricas do mosaico a partir de 2014 | **Imagens reais**; data de publicação da versão não equivale necessariamente à captura |
| **Landsat / USGS / NASA via Microsoft Planetary Computer** | Imagens históricas de 1985 a 2013 e opção/fallback em outros anos | **Imagens reais** de 30 m; podem apresentar nuvens e lacunas |
| **MapBiomas (cobertura e uso)** | Modelo de evolução temporal usado nas telas e relatórios | **Simulado**; ainda não há integração aos dados reais do MapBiomas |
| **PRODES / INPE** | Alertas exemplificativos de supressão | **Simulado** |
| **CAR / SICAR** | Situação cadastral e possíveis divergências | **Simulado**; identificadores de demonstração |
| **IBAMA** | Embargos exemplificativos | **Simulado** |
| **INCRA / SIGEF / histórico de posse** | Titularidade e atividades anteriores | **Simulado**; nomes e registros fictícios |
| **MTE** | Indícios trabalhistas exemplificativos | **Simulado** |
| **ODS / ONU** | Referência para classificar boas práticas | Objetivos reais; associação de iniciativas é demonstrativa |

**Nunca interprete um alerta simulado como infração real.** Nem a ausência de alerta é garantia de regularidade. As fontes oficiais e documentos vigentes devem ser consultados antes de decidir sobre uma propriedade.

## 5. Demonstração do protótipo

1. Escolha uma das **quatro áreas de demonstração** no painel esquerdo.
2. Selecione o ano no **Controle Temporal de Cobertura** e compare imagens históricas.
3. Alterne entre imagem do ano, cobertura simulada e visualização híbrida; ajuste a transparência.
4. Defina o **período de comparação** e o **uso pretendido**.
5. Examine **Alertas e Indícios**, **Histórico de Posse & Atividades** e **Práticas Positivas & ODS**.
6. Abra a aba **Relatório**: a prévia por regras está disponível imediatamente.
7. Opcionalmente, clique em **Aprimorar com IA**; se o provedor falhar, a prévia permanece disponível.
8. Clique em **Exportar PDF** para baixar um documento A4 com resumo, achados, recomendações e limitações.

O PDF identifica a origem da análise e mantém o aviso de demonstração. Na última página, aparece o rodapé **“Inteligência Territorial na Amazônia” — “Gerado por usuário teste”**.

## 6. Arquitetura técnica

**Stack principal:** React 19, TypeScript, TanStack Start, Vite, Tailwind CSS v4, Leaflet, Vitest e jsPDF.

- **Frontend:** painéis, áreas, histórico, visualização do mapa, comparações e relatório.
- **Serviços de imagem:** módulo servidor que resolve cenas Esri Wayback ou Landsat e fornece URLs de tiles ao mapa.
- **Motor de análise:** regras determinísticas de alertas com evidências, fontes, grau de confiança e distinção entre fatos declarados e hipóteses.
- **Dados de demonstração:** perímetros, modelos de cobertura, registros e proprietários fictícios.
- **IA opcional:** função no servidor que envia fatos estruturados ao provedor configurado, valida a resposta e utiliza regras como fallback.
- **Exportação:** biblioteca jsPDF gera o documento localmente no navegador a partir do relatório exibido.

Os limiares de alerta são **heurísticas do MVP**, não critérios jurídicos de conformidade. O sistema **não possui autenticação de usuários nem controle de acesso organizacional** nesta versão.

### Estrutura principal

~~~text
src/
  components/SatMap.tsx       # mapa Leaflet e sobreposições
  data/                       # áreas e catálogo de fontes
  lib/                        # regras, simulações, relatório, PDF e funções servidoras
  routes/index.tsx            # interface principal
  server/                     # integração de imagens e processamento de IA
  test/                       # testes automatizados
scripts/check-imagery.mjs     # diagnóstico de tiles reais
~~~

## 7. Como executar no Windows

**Requisitos:** Node.js **22 LTS recomendado** (o projeto declara suporte a Node >= 20.12), npm, Git e conexão com a internet para consultar as imagens reais.

### Baixar o projeto pela primeira vez

~~~cmd
git clone https://github.com/lhzin55/forest-trace-ai.git
cd forest-trace-ai
npm ci
npm run dev
~~~

Abra **http://localhost:3000** (ou a porta informada pelo Vite).

### Atualizar uma instalação existente

Entre na pasta correta do projeto, confira se há alterações locais e execute:

~~~cmd
git status
git pull --ff-only origin main
npm ci
npm run dev
~~~

> Se o `git pull` informar que arquivos locais seriam sobrescritos, **não apague nem force o comando**: salve ou revise suas alterações antes de continuar.

### Habilitar a IA (opcional)

O sistema funciona **sem chave de IA**, gerando pareceres preliminares por regras. Para usar IA externa, crie o arquivo de ambiente com base em `.env.example`.

No Prompt de Comando do Windows:

~~~cmd
copy .env.example .env
~~~

Exemplo de configurações para Azure OpenAI:

~~~env
AZURE_OPENAI_ENDPOINT=https://seu-recurso.openai.azure.com/
AZURE_OPENAI_KEY=sua-chave-privada
AZURE_OPENAI_DEPLOYMENT=seu-deployment
~~~

**Nunca publique credenciais no GitHub.** As chaves são usadas no servidor. Para modelos OpenAI, consulte as variáveis previstas em `src/server/ai.ts` e `.env.example`.

## 8. Testes e verificações

~~~cmd
npm run typecheck
npm run lint
npm run test
npm run build
npm run check:imagery -- 2010,2022
~~~

A validação de imagens exige internet e disponibilidade dos fornecedores. **Testes automatizados passando não significam que todas as integrações oficiais e análises jurídicas já estejam prontas.** As verificações do GitHub Actions são configuradas em `.github/workflows/verificar-projeto.yml`.

## 9. Roadmap

**Fase 1 — MVP demonstrável:** mapas históricos, áreas fictícias, alertas por regras, fallback de IA, comparação temporal e exportação de PDF. **Implementado.**

**Fase 2 — Base confiável e auditoria real:** cadastro de perímetros próprios, integração oficial e autorizada de bases como CAR, PRODES/MapBiomas, embargos e cadastro territorial, ingestão de documentos, trilha de proveniência, controles de acesso e testes de qualidade de dados. **Planejado.**

**Fase 3 — Verificações jurídicas assistidas:** cruzamento espacial de Reserva Legal/APP, checagem documental e de licenças aplicáveis, análise auditável com especialistas e distinção entre ausência de dado, indício e irregularidade comprovada. **Planejado.**

**Fase 4 — Monitoramento pós-aquisição:** reavaliações periódicas, notificações sobre mudanças, acompanhamento de condicionantes e relatórios comparativos. **Planejado.**

## 10. Diferenciais pretendidos

1. **Prevenção antes da compra:** apontar indícios e pedir documentos antes de um investimento ou contrato.
2. **Monitoramento depois da compra:** acompanhar riscos e mudanças ao longo do tempo, quando as integrações estiverem disponíveis.
3. **Relatórios rastreáveis:** explicar o que foi observado, com quais fontes, em qual período e com que limitações.
4. **IA responsável:** apoiar o trabalho de analistas sem substituir evidências, órgãos ambientais ou especialistas.
5. **Valorização de boas práticas:** tornar mais visíveis ações de restauração e gestão socioambiental.

A visão é incentivar **transparência, conformidade e responsabilidade**, reduzir oportunidades para infrações ambientais e contribuir para o desenvolvimento sustentável.

### Relação com a Agenda 2030

- **ODS 15 — Vida terrestre:** conservar e recuperar ecossistemas e combater a degradação.
- **ODS 13 — Ação climática:** apoiar a prevenção de perdas florestais e seus impactos.
- **ODS 12 — Consumo e produção responsáveis:** melhorar transparência e diligência em cadeias produtivas.
- **ODS 8 — Trabalho decente e crescimento econômico:** considerar riscos socioambientais e trabalhistas nas verificações.

---

### Aviso importante

**Forest Trace AI é, nesta etapa, um protótipo educacional/demonstrativo.** Perímetros, proprietários, códigos e resultados ambientais exibidos em parte das telas são **fictícios**. A plataforma não emite parecer jurídico ou ambiental oficial, não substitui vistoria, licenciamento ou auditoria por profissional habilitado e não deve ser usada isoladamente para decidir a compra, a venda ou a exploração de imóveis.

**Repositório GitHub:** https://github.com/lhzin55/forest-trace-ai
