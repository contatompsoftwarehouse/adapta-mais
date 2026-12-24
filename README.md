# Adapta+

O Adapta+ ajuda professores a preparar atividades para os perfis de dislexia, TDAH e autismo. A atividade é uma sugestão para revisão do professor.

## Desenvolvimento

Use Node.js 24 LTS.

```sh
npm ci
npm run dev
```

Acesse [Adapta+ local](http://localhost:3000). A importação de arquivos, o modo **Só formatar** e a exportação funcionam sem chaves de IA.

Para habilitar IA localmente, copie `.env.example` para `.dev.vars` e configure `GEMINI_API_KEY` e `GEMINI_MODEL`. Os comandos `npm run dev` e `npm start` carregam esse arquivo opcional. Para ativar o provedor reserva, configure `OPENAI_API_KEY` e `OPENAI_FALLBACK_MODEL`. `GEMINI_FALLBACK_MODEL` permite uma última tentativa com outro modelo Gemini. Escolha identificadores disponíveis para as suas contas. `GEMINI_TIMEOUT_MS` limita cada tentativa e `AI_TOTAL_TIMEOUT_MS` limita a operação completa.

## Privacidade e operação

Antes de cada envio à IA, o editor pede confirmação. O navegador e o caso de uso no servidor recusam alguns formatos de e-mail, CPF e telefone. Essa triagem pode deixar passar nomes, laudos e outros dados ou bloquear exemplos fictícios. Remova identificadores antes de importar. No modo de documentos do servidor, o arquivo chega ao servidor antes da triagem do texto. A opção “Só formatar” continua disponível sem IA.

No plano gratuito do Gemini, entradas e respostas podem passar por revisão humana. Consulte os [termos do Gemini](https://ai.google.dev/gemini-api/terms). Cancelar uma adaptação interrompe a espera e preserva o rascunho. Um envio já recebido pelo provedor pode consumir cota.

### Revisão das adaptações

O sistema verifica a ordem dos valores em algarismos, a numeração das questões reconhecidas, os marcadores de importação e indícios de gabarito. Também procura trocas de alternativas que mantiveram a redação. Uma saída rejeitada segue para o próximo modelo disponível. Mudanças válidas de ordem ou notação numérica podem ser rejeitadas. Essas verificações não avaliam equivalência de sentido nem detectam toda solução indevida.

Use a seção “Texto original” para conferir o resultado antes de entregar ao aluno. A revisão pedagógica deve considerar a turma e a finalidade da atividade.

| Perfil | Verificação do professor |
| --- | --- |
| Dislexia | Ler os comandos em voz alta e conferir se a simplificação não explica o conceito pedido na pergunta. |
| TDAH | Executar os passos em sequência e verificar se permanecem os dados de apoio e as dependências entre questões. |
| Autismo | Conferir se a linguagem é literal, se a forma de responder está clara e se não foram acrescentados exemplos com a solução. |

Para cada perfil, comparar um exercício numérico, um texto com inferência e uma questão com alternativas. Registrar diferenças, corrigir ambiguidades e descartar versões que entreguem a resposta ou mudem a habilidade avaliada.

O processamento usa memória. O cache de adaptações é desativado por padrão. Use `AI_CACHE_TTL_MS` para habilitá-lo, com expiração e capacidade configurável em `AI_CACHE_MAX_ENTRIES`. As respostas com conteúdo de atividades usam `Cache-Control: no-store`. Mantenha o registro de corpos das requisições desativado no proxy e na observabilidade da implantação.

A adaptação com IA exige confirmação de ausência de dados pessoais de alunos. O texto revisado pode ser processado pelo provedor principal ou pelo reserva. Consulte os controles e termos dos serviços antes de habilitar as integrações. [Termos do Gemini](https://ai.google.dev/gemini-api/terms) · [Tratamento de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data)

A entrada aceita até 15.000 caracteres. Arquivos de até 4 MB são aceitos para importação, com até 30 páginas para PDF. A leitura de PDF depende de texto selecionável e a interface sinaliza elementos que podem exigir conferência.

A adaptação com IA mostra o original ao lado da sugestão e pede a confirmação da revisão antes de liberar a cópia e o download. A verificação de alternativas e valores cobre questões identificadas pela numeração. Revise também as demais questões, os fatos no texto-base e o objetivo pedagógico.

Se os provedores de IA estiverem indisponíveis, o navegador entrega automaticamente a folha formatada. Ela fica disponível para copiar, exportar e revisar no editor. A revisão guiada permite dividir parágrafos e destacar palavras na dislexia, organizar comandos em passos no TDAH e acrescentar uma orientação de resposta no autismo. Uma nova tentativa com IA mantém a folha disponível enquanto aguarda a resposta.

Os PDFs incorporam a Liberation Sans, compatível com as métricas da Arial usada na prévia e no Word. A fonte está sob a SIL Open Font License 1.1. [Projeto Liberation Fonts](https://github.com/liberationfonts/liberation-fonts)

Atkinson Hyperlegible e Fraunces são distribuídas com suas licenças em `src/app/fonts`. O build e a página carregam as fontes a partir dos arquivos do projeto.

## Cloudflare Workers Free

A publicação usa OpenNext e Wrangler, com os arquivos estáticos servidos pela Cloudflare. O build para a Cloudflare faz a importação e a exportação de PDF e Word no navegador para poupar CPU do Worker. A rota de adaptação com IA é executada no Worker. O arquivo `worker.mjs` exporta o Worker e dois Durable Objects. Mantenha AI_BUDGET (migração ai-budget-v1) para admissão e concorrência e AI_QUOTA (migração v1) para as tentativas externas. Confira o histórico de migrações do ambiente antes de publicar.

### Limites da IA

Cada chamada ao provedor consome uma reserva antes de sair, inclusive em falhas, repetições e troca de modelo. Resultados em cache não consomem reservas. Os limites usam janelas fixas de minuto e dia UTC.

| Variável | Padrão | Função |
| --- | ---: | --- |
| AI_ATTEMPTS_PER_MINUTE | 6 | Tentativas por IP por minuto no Worker |
| AI_ATTEMPTS_PER_DAY | 100 | Tentativas globais por dia. Zero desliga as chamadas |
| AI_DAILY_BUDGET_CENTS | 500 | Orçamento diário estimado em centavos de dólar |
| AI_ATTEMPT_RESERVE_CENTS | 10 | Reserva estimada em centavos de dólar por tentativa |

Os valores iniciais permitem no máximo 50 tentativas por dia. **A reserva é uma estimativa e não garante um teto na fatura.** Antes de publicar, ajuste-a ao maior custo de entrada e saída dos modelos habilitados e configure as restrições de faturamento disponíveis nos provedores. Para preservar a configuração em novos deploys, defina os quatro valores em `vars` no wrangler.jsonc. Mantenha chaves em segredos.

O Worker guarda contadores e identificadores derivados do IP e do minuto. A próxima reserva aceita em outro minuto substitui o conjunto anterior. Em Node local há um único limite compartilhado em memória por processo, reiniciado com o servidor. A marca de 80% gera o log AI_QUOTA_80_PERCENT. Ao esgotar uma cota, a API devolve 429 com Retry-After. Falha no controle distribuído bloqueia a chamada com 503. A opção Só formatar continua disponível.

### Admissão de solicitações

O Worker começa com seis solicitações de IA por minuto por endereço de rede e ponto de presença da Cloudflare, até quatro adaptações simultâneas e até 100 admissões por dia UTC. Ajuste `AI_DAILY_LIMIT`, `AI_CONCURRENCY_LIMIT` e o binding `AI_CLIENT_LIMIT` no Wrangler. Uma adaptação pode fazer até seis tentativas externas se os três modelos estiverem configurados. Dimensione o limite diário com base nisso e configure cotas e alertas nas contas dos provedores. O limite diário e o de concorrência valem para toda a implantação do Worker. Use o Worker com os bindings para a abertura pública. Em um processo Next.js local, os contadores diário e de concorrência vivem em memória.

Cada solicitação aceita conta para o limite de admissões, inclusive quando o resultado está em cache. O controle de tentativas só é aplicado nas chamadas ao provedor. Use `AI_METRICS=false` para desabilitar métricas rotineiras, mantendo os avisos operacionais.

### Prévia e publicação

Use uma conta no plano **Workers Free**. Execute os comandos com Node.js 24 no Linux, macOS ou WSL. Para testar com IA, copie `.env.example` para `.dev.vars` e configure as chaves nele. O build da Cloudflare exige que chaves de IA fiquem fora dos arquivos `.env*` carregados pelo Next.js para evitar incluí-las no pacote.

```sh
npm ci
npm run preview:cloudflare
```

Depois de conferir a prévia, use estes comandos para publicar pela CLI.

```sh
npx wrangler login
npm run deploy:cloudflare
```

Para publicar pelo painel **Workers Builds**, use `npm run build:cloudflare` como comando de build e `npx opennextjs-cloudflare deploy` como comando de deploy. Configure `NODE_VERSION=24` no ambiente de build.

Configure `GEMINI_API_KEY` como segredo de execução do Worker. Remova as chaves de IA das variáveis de build do Workers Builds, pois outros comandos da pipeline podem acessá-las. O script de build as remove do ambiente enviado ao OpenNext. Para usar apenas Gemini, deixe `OPENAI_API_KEY` ausente.

```sh
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OPENAI_API_KEY
```

A hospedagem segue as cotas do Workers Free. Os provedores de IA têm cotas e cobrança próprias. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/) · [OpenNext na Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)

### Antes de divulgar o endereço público

1. Configure `NEXT_PUBLIC_PRIVACY_CONTACT` com um endereço monitorado nas variáveis de **build**. Confira a página Saiba mais, identifique o responsável pelo serviço e confirme as condições de tratamento e retenção no plano de cada provedor habilitado. Mantenha o cache desligado até essa decisão.
2. Faça a primeira implantação em um ambiente de homologação separado. Confira o binding e a migração do Durable Object, registre as chaves como segredos e teste o principal, o reserva, a resposta `429` e o modo Só formatar usando atividades sintéticas.
3. Confira as métricas `adaptation` e `adaptation_fallback` no Worker e crie alertas de erros, latência e uso. A configuração versionada registra eventos sem corpos de requisição, com logs automáticos de invocação e traces desativados.
4. Revise exemplos anonimizados dos três perfis com um educador especializado. Valide a importação e a impressão com os modelos de atividade usados pelas escolas, abra os arquivos no Word e execute o [roteiro de avaliação manual de acessibilidade](#avaliação-manual-com-leitores-de-tela).

## Verificação

O [guia de operação](./OPERACAO.md) detalha os comandos de CI, os limites do Lighthouse, os eventos de monitoramento, a ativação opcional do monitor externo e a recuperação de uma implantação.

O logo servido é `public/adapta-logo.webp`, derivado do PNG original.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run build:cloudflare
npx playwright install chromium
npm run test:e2e
```

Após `npm run build:cloudflare`, execute `npm run test:browser` com a porta 8787 livre. A suíte inicia o Wrangler local com orçamento zerado e chave de teste. No Windows usa Edge. Nos demais sistemas instale Chromium com `npx playwright install chromium`.

Para testar a IA real, inicie `npx wrangler dev --local --port 8787` com as chaves em `.dev.vars`. Em outro terminal, execute `npm run test:ai`. O teste envia uma questão fictícia por perfil e pode gerar cobrança. Confira o resultado e as cotas antes de publicar.

O comando `npm run test:e2e` usa a compilação de produção com os documentos processados no navegador. A adaptação é simulada nesses testes.

### Acessibilidade

Os testes de navegador verificam navegação por teclado, retorno de foco dos modais, avisos de importação, erros do editor, ampliação de texto e funcionamento a 320 px. O axe verifica critérios automatizáveis da WCAG 2.2 AA nas páginas e nos estados principais. Para uma declaração de conformidade, documente também a avaliação manual dos critérios aplicáveis e dos processos completos. [Orientações de avaliação do W3C](https://www.w3.org/WAI/test-evaluate/) · [Metodologia de avaliação WCAG-EM](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/)

#### Avaliação manual com leitores de tela

Use a versão de homologação e repita o roteiro com NVDA e Firefox no Windows, VoiceOver e Safari no macOS e Orca e Firefox no Linux. Inclua VoiceOver e Safari no iOS quando validar a experiência móvel. Use apenas atividades sintéticas, incluindo um PDF ou DOCX que gere avisos de importação. Para testar o fluxo com IA, use um ambiente com as credenciais configuradas e uma resposta de falha controlada para conferir a recuperação.

| Cenário | Comportamento esperado |
| --- | --- |
| Início e Saiba mais | O leitor anuncia o título da página e identifica a navegação principal. “Ir para o conteúdo” leva ao conteúdo principal. Os links do índice movem o foco para a seção correspondente. |
| Modais e etapas | O leitor identifica o título e a finalidade de cada modal. Tab e Shift+Tab percorrem apenas o modal ativo. Esc fecha o modal atual e o foco volta ao controle que o abriu. Ao avançar, o título da etapa recebe foco. |
| Entrada, importação e perfil | A área de texto tem nome e instruções. O limite excedido, a importação concluída e os erros são perceptíveis. “Ver avisos da importação” leva à lista. As setas alteram o perfil e o leitor informa a opção marcada e sua descrição. |
| Consentimento e modo sem IA | É possível ler o aviso e cancelar retornando à etapa anterior. A adaptação fica indisponível até marcar a confirmação. Após falha simulada da IA, o leitor identifica o resultado local e a folha continua disponível. |
| Revisão e exportação | Original, folha, questões e alternativas podem ser percorridos em ordem. Um erro ao salvar identifica o campo e a orientação de correção. Após copiar ou baixar, o leitor comunica o estado sem perder o foco no fluxo. |

Registre a data, a versão do app, o sistema operacional, o navegador, o leitor de tela e suas versões. Para cada caso, guarde os passos executados, o anúncio ou comportamento observado e o resultado **Passou**, **Falhou** ou **Pendente**. Reproduza e reavalie os casos que falharem antes de publicar uma conclusão de conformidade. [Modelo de relatório do W3C](https://www.w3.org/WAI/test-evaluate/report-template/)

#### Registro da checagem local

Em 2 de dezembro de 2026, a checagem usou Orca 46.1 e Chrome 145.0.7632.159 no Ubuntu 24.04.4 LTS, com uma compilação de produção servida localmente, dados sintéticos e falha simulada da IA. O roteiro foi acionado pelo teclado no navegador e os anúncios foram inspecionados no log de fala do Orca.

- **Passou na checagem local.** Foram identificados o link para pular ao conteúdo, os avisos de importação, a seleção do perfil, o aviso de privacidade ao abrir o consentimento, o resultado sem IA, a confirmação de download do Word, o campo inválido no editor e a navegação até Acessibilidade em Saiba mais.
- **Observação.** O Orca repetiu o aviso de recuperação sem IA e a instrução de erro do editor em alguns momentos. Os dois conteúdos foram apresentados.
- **Pendente.** Avaliar leitura contínua, navegação por títulos e listas com os comandos do leitor, revisão completa da folha e compatibilidade nas combinações de homologação. Esta checagem cobre uma amostra da interface e integra a avaliação de conformidade.
