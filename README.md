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

Use “Comparar com a atividade original” para conferir o resultado antes de entregar ao aluno. A revisão pedagógica deve considerar a turma e a finalidade da atividade.

| Perfil | Verificação do professor |
| --- | --- |
| Dislexia | Ler os comandos em voz alta e conferir se a simplificação não explica o conceito pedido na pergunta. |
| TDAH | Executar os passos em sequência e verificar se permanecem os dados de apoio e as dependências entre questões. |
| Autismo | Conferir se a linguagem é literal, se a forma de responder está clara e se não foram acrescentados exemplos com a solução. |

Para cada perfil, comparar um exercício numérico, um texto com inferência e uma questão com alternativas. Registrar diferenças, corrigir ambiguidades e descartar versões que entreguem a resposta ou mudem a habilidade avaliada.

O processamento usa memória. O cache de adaptações é desativado por padrão. Use `AI_CACHE_TTL_MS` para habilitá-lo, com expiração e capacidade configurável em `AI_CACHE_MAX_ENTRIES`. As respostas com conteúdo de atividades usam `Cache-Control: no-store`. Mantenha o registro de corpos das requisições desativado no proxy e na observabilidade da implantação.

A adaptação com IA exige confirmação de ausência de dados pessoais de alunos. O texto revisado pode ser processado pelo provedor principal ou pelo reserva. Consulte os controles e termos dos serviços antes de habilitar as integrações. [Termos do Gemini](https://ai.google.dev/gemini-api/terms) · [Tratamento de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data)

A entrada aceita até 15.000 caracteres. Arquivos de até 4 MB são aceitos para importação, com até 30 páginas para PDF. A leitura de PDF depende de texto selecionável e a interface sinaliza elementos que podem exigir conferência.

Os PDFs incorporam a Liberation Sans, compatível com as métricas da Arial usada na prévia e no Word. A fonte está sob a SIL Open Font License 1.1. [Projeto Liberation Fonts](https://github.com/liberationfonts/liberation-fonts)

## Cloudflare Workers Free

A publicação usa OpenNext e Wrangler, com os arquivos estáticos servidos pela Cloudflare. O build para a Cloudflare faz a importação e a exportação de PDF e Word no navegador para poupar CPU do Worker. A rota de adaptação com IA é executada no Worker. O arquivo `worker.mjs` exporta o Worker e o Durable Object SQLite de cotas definido em `wrangler.jsonc`. Mantenha o vínculo AI_QUOTA e a migração v1 nas implantações.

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

Para habilitar a IA após a publicação, adicione as chaves como segredos do Worker. A segunda chave é opcional.

```sh
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OPENAI_API_KEY
```

A hospedagem segue as cotas do Workers Free. Os provedores de IA têm cotas e cobrança próprias. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/) · [OpenNext na Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)

## Verificação

O [guia de operação](./OPERACAO.md) detalha os comandos de CI, os limites do Lighthouse, os eventos de monitoramento, a ativação opcional do monitor externo e a recuperação de uma implantação.

As fontes Atkinson Hyperlegible e Fraunces são carregadas dos pacotes Fontsource durante a compilação, sem download do Google Fonts. As licenças ficam em `public/fonts`. O logo servido é `public/adapta-logo.webp`, derivado do PNG original.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Após `npm run build:cloudflare`, execute `npm run test:browser` com a porta 8787 livre. A suíte inicia o Wrangler local com orçamento zerado e chave de teste. No Windows usa Edge. Nos demais sistemas instale Chromium com `npx playwright install chromium`.

Para testar a IA real, inicie `npx wrangler dev --local --port 8787` com as chaves em `.dev.vars`. Em outro terminal, execute `npm run test:ai`. O teste envia uma questão fictícia por perfil e pode gerar cobrança. Confira o resultado e as cotas antes de publicar.
