# Adapta+

O Adapta+ ajuda professores a preparar atividades para os perfis de dislexia, TDAH e autismo. A atividade é uma sugestão para revisão do professor.

## Desenvolvimento

Use Node.js 24 LTS.

```sh
npm ci
npm run dev
```

Acesse [Adapta+ local](http://localhost:3000). A importação de arquivos, o modo **Só formatar** e a exportação funcionam sem chaves de IA.

Para habilitar IA, copie `.env.example` para `.env.local` e configure `GEMINI_API_KEY` e `GEMINI_MODEL`. Para ativar o provedor reserva, configure `OPENAI_API_KEY` e `OPENAI_FALLBACK_MODEL`. `GEMINI_FALLBACK_MODEL` permite uma última tentativa com outro modelo Gemini. Escolha identificadores disponíveis para as suas contas. `GEMINI_TIMEOUT_MS` limita cada tentativa e `AI_TOTAL_TIMEOUT_MS` limita a operação completa.

## Privacidade e operação

O processamento usa memória. O cache de adaptações é desativado por padrão. Use `AI_CACHE_TTL_MS` para habilitá-lo, com expiração e capacidade configurável em `AI_CACHE_MAX_ENTRIES`. As respostas com conteúdo de atividades usam `Cache-Control: no-store`. Mantenha o registro de corpos das requisições desativado no proxy e na observabilidade da implantação.

A adaptação com IA exige confirmação de ausência de dados pessoais de alunos. O texto revisado pode ser processado pelo provedor principal ou pelo reserva. Consulte os controles e termos dos serviços antes de habilitar as integrações. [Termos do Gemini](https://ai.google.dev/gemini-api/terms) · [Tratamento de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data)

A entrada aceita até 15.000 caracteres. Arquivos de até 4 MB são aceitos para importação, com até 30 páginas para PDF. A leitura de PDF depende de texto selecionável e a interface sinaliza elementos que podem exigir conferência.

Os PDFs incorporam a Liberation Sans, compatível com as métricas da Arial usada na prévia e no Word. A fonte está sob a SIL Open Font License 1.1. [Projeto Liberation Fonts](https://github.com/liberationfonts/liberation-fonts)

## Cloudflare Workers Free

A publicação usa OpenNext e Wrangler, com os arquivos estáticos servidos pela Cloudflare. O build para a Cloudflare faz a importação e a exportação de PDF e Word no navegador para poupar CPU do Worker. A rota de adaptação com IA é executada no Worker. A configuração dispensa banco de dados e armazenamento R2.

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

```sh
npm run lint
npm run typecheck
npm test
npm run build
```
