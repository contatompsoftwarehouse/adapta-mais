# Adapta+

O Adapta+ ajuda professores a preparar atividades para os perfis de dislexia, TDAH e autismo. A atividade é uma sugestão para revisão do professor.

## Desenvolvimento

Use Node.js 24 LTS.

```sh
npm ci
npm run dev
```

Acesse [Adapta+ local](http://localhost:3000). A importação de arquivos, o modo **Só formatar** e a exportação funcionam sem chaves de IA.

Para habilitar IA, copie `.env.example` para `.env.local` e configure `GEMINI_API_KEY` e `GEMINI_MODEL`. Para ativar o provedor reserva, configure `OPENAI_API_KEY` e `OPENAI_FALLBACK_MODEL`. `GEMINI_FALLBACK_MODEL` permite uma última tentativa com outro modelo Gemini. Escolha identificadores disponíveis para as suas contas. `GEMINI_TIMEOUT_MS` limita cada tentativa e `AI_TOTAL_TIMEOUT_MS` limita a operação completa. [Catálogo Gemini](https://aistudio.google.com/docs/models)

## Privacidade e operação

O conteúdo é processado em memória. O cache de adaptações é desativado por padrão. Use `AI_CACHE_TTL_MS` para habilitá-lo, com expiração e capacidade configurável em `AI_CACHE_MAX_ENTRIES`. As respostas com conteúdo usam `Cache-Control: no-store`. Mantenha o registro de corpos das requisições desativado no proxy e na observabilidade da implantação.

A adaptação com IA exige confirmação de ausência de dados pessoais de alunos. O texto revisado pode ser processado pelo provedor principal ou pelo reserva. Consulte os controles e termos dos serviços antes de habilitar as integrações. [Termos do Gemini](https://ai.google.dev/gemini-api/terms) · [Tratamento de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data)

A entrada aceita até 15.000 caracteres. Arquivos de até 4 MB são aceitos para importação, com até 30 páginas para PDF. A leitura de PDF depende de texto selecionável e a interface sinaliza elementos que podem exigir conferência.

A adaptação com IA mostra o original ao lado da sugestão e pede a confirmação da revisão antes de liberar a cópia e o download. A verificação de alternativas e valores cobre questões identificadas pela numeração. Revise também as demais questões, os fatos no texto-base e o objetivo pedagógico.

Se os provedores de IA estiverem indisponíveis, o navegador entrega automaticamente a folha formatada. Ela fica disponível para copiar, exportar e revisar no editor. A revisão guiada permite dividir parágrafos e destacar palavras na dislexia, organizar comandos em passos no TDAH e acrescentar uma orientação de resposta no autismo. Uma nova tentativa com IA mantém a folha disponível enquanto aguarda a resposta.

Os PDFs incorporam a Liberation Sans, compatível com as métricas da Arial usada na prévia e no Word. A fonte está sob a SIL Open Font License 1.1. [Projeto Liberation Fonts](https://github.com/liberationfonts/liberation-fonts)

Atkinson Hyperlegible e Fraunces são distribuídas com suas licenças em `src/app/fonts`. O build e a página carregam as fontes a partir dos arquivos do projeto.

## Cloudflare Workers Free

A publicação usa OpenNext e Wrangler, com os arquivos estáticos servidos pela Cloudflare. A importação e a exportação de documentos acontecem no navegador. Um Durable Object SQLite nativo do Worker persiste apenas o contador do dia e as vagas temporárias de concorrência. A aplicação dispensa armazenamento R2 e banco de dados de atividades.

O Worker começa com seis solicitações de IA por minuto por endereço de rede e ponto de presença da Cloudflare, até quatro adaptações simultâneas e até 100 admissões por dia UTC. Ajuste `AI_DAILY_LIMIT`, `AI_CONCURRENCY_LIMIT` e o binding `AI_CLIENT_LIMIT` no Wrangler. Uma adaptação pode fazer até seis tentativas externas se os três modelos estiverem configurados. Dimensione o limite diário com base nisso e configure cotas e alertas nas contas dos provedores. O limite diário e o de concorrência valem para toda a implantação do Worker. Use o Worker com os bindings para a abertura pública. Em um processo Next.js local, os contadores diário e de concorrência vivem em memória.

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

### Antes de divulgar o endereço público

1. Configure `NEXT_PUBLIC_PRIVACY_CONTACT` com um endereço monitorado nas variáveis de **build**. Confira a página Saiba mais, identifique o responsável pelo serviço e confirme as condições de tratamento e retenção no plano de cada provedor habilitado. Mantenha o cache desligado até essa decisão.
2. Faça a primeira implantação em um ambiente de homologação separado. Confira o binding e a migração do Durable Object, registre as chaves como segredos e teste o principal, o reserva, a resposta `429` e o modo Só formatar usando atividades sintéticas.
3. Confira as métricas `adaptation` e `adaptation_fallback` no Worker e crie alertas de erros, latência e uso. A configuração versionada registra eventos sem corpos de requisição, com logs automáticos de invocação e traces desativados.
4. Revise exemplos anonimizados dos três perfis com um educador especializado. Valide a importação e a impressão com os modelos de atividade usados pelas escolas, abra os arquivos no Word e execute o [roteiro de avaliação manual de acessibilidade](#avaliação-manual-com-leitores-de-tela).

## Verificação

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run build:cloudflare
npx playwright install chromium
npm run test:e2e
```

Os testes de navegador usam a compilação de produção com os documentos processados no navegador. A adaptação é simulada nesses testes.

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
