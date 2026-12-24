# Adapta+ | Auditoria de prontidão para produção

24 de dezembro de 2026 · Windows · Node 25.1.0 · Next.js 16.4.6

## Revalidação das prioridades médias

O comando de verificação local passou com Next.js e fontes locais. Foram aprovados lint, TypeScript, 80 testes de unidade e integração, compilação Cloudflare e simulação de implantação (1.360,02 KiB compactados). O teste de disponibilidade passou no Next.js local e na prévia do Worker. A auditoria de dependências de produção retornou zero alertas conhecidos. Os 11 alertas moderados de desenvolvimento permanecem.

| Lighthouse móvel local | Desempenho inicial | Desempenho final | Acessibilidade final | SEO final | LCP final | CLS final |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Início | 99 | 93 | 100 | 100 | 1,0 s | 0 |
| Saiba mais | 98 | 100 | 100 | 100 | 0,9 s | 0 |

Uma execução por página antes e depois da troca do PNG por WebP no Edge local. O logo passou de 293.358 para 30.198 bytes. O tempo total de bloqueio final da página inicial foi de 320 ms. As medições variam com a carga da máquina e não representam usuários reais. A variação de nota não demonstra uma mudança sustentada de desempenho.

Os dois fluxos de GitHub Actions foram validados como YAML localmente. A instalação limpa foi simulada com npm ci --dry-run. A execução hospedada em Linux com Node 24 ainda não foi observada. O monitor externo depende da variável ADAPTA_URL. Os testes simularam alerta e recuperação de uma regressão, sem alterar o ambiente remoto. Consulte [Operação](./OPERACAO.md).

## Revalidação das prioridades altas

Os 75 testes unitários e de integração e os 19 cenários do Playwright passaram. A suíte de navegador executou o Worker local com a cota zerada e simulou respostas externas. Nenhum teste desta etapa precisou enviar atividades a um provedor de IA.

| Área | Evidência |
| --- | --- |
| Acessibilidade | O axe verificou início, editor, perfis, revisão, confirmação, erro, resultado e Saiba mais. Nenhuma violação detectada pelas regras selecionadas. Teclado, foco, seleção de perfil e Escape passaram no Edge. |
| Responsividade | Desktop, tablet de 768 px, celular de 390 px e tela de 320 px. A tela de 320 px executou o fluxo de acessibilidade. As outras três também cobriram documentos e recuperação. |
| Privacidade | Consentimento renovado, link de privacidade em outra aba, triagem local e no servidor, limpeza do resultado e formatação sem IA. |
| Falhas | Simulação de erro 502, nova tentativa, cancelamento, bloqueio 429 e recuperação com o texto original. |
| Conteúdo | Testes dos três perfis verificaram instruções, destaques, preservação das alternativas e troca de modelo diante de valores alterados. O README inclui critérios para revisão docente. |

Continuam pendentes a leitura com NVDA ou VoiceOver, o zoom real de 200%, aparelhos físicos, avaliação de professores e revisão jurídica da implantação. As regras automáticas não identificam todos os dados pessoais ou alterações de sentido. O filtro numérico pode recusar reformulações legítimas.

## Revalidação após as correções críticas

- O build Cloudflare e a simulação de implantação passaram no Windows com o Worker de 1.359 KiB compactado. A busca pelo valor literal da chave Gemini local em 1.483 arquivos de .open-next não encontrou correspondências.
- Lint, TypeScript e 59 testes passaram. Quatro verificações do Playwright passaram no Worker local, com Edge em desktop e emulação móvel. Foram verificados o bloqueio 429, a desativação das rotas de documentos e a reimportação de PDF e DOCX após “Só formatar”, sem requisições POST no fluxo de documentos.
- O primeiro teste real retornou 502. Na repetição com diagnóstico, o Gemini adaptou uma questão fictícia para dislexia, TDAH e autismo. Duas tentativas atingiram o tempo limite e o modelo de reserva concluiu as adaptações. A verificação conferiu uma pergunta, os números 12 e 5 e a ausência da resposta numérica 17 no texto avaliado. A conta local não tinha chave OpenAI.
- O Worker usa cotas compartilhadas. A configuração inicial permite seis tentativas por IP por minuto e até 50 tentativas diárias com a reserva estimada. Confirmar orçamento e custos reais nos provedores antes de publicar. Ver README para configuração.
- Após atualizar as ferramentas, o npm reportou 11 alertas moderados de desenvolvimento, nenhum alto ou crítico. A simulação de correção automática encontrou conflito de versões entre Next e OpenNext.

Não houve publicação nem consulta ao painel da Cloudflare. Permanecem a validação no ambiente remoto, a revisão pedagógica e os testes com arquivos complexos e dispositivos físicos.

## Auditoria inicial antes das correções

O escopo inicial foi o repositório local, incluindo a alteração preexistente em `open-next.config.ts`.

### Evidências iniciais

| Verificação | Resultado |
| --- | --- |
| npm test | 53 testes passaram em 13 arquivos |
| npm run lint | Passou |
| npm run typecheck | Passou isoladamente. Em paralelo com o build, falhou com TS6053 durante a recriação de .next/types |
| npm run build | Passou com rede. Sem acesso ao Google Fonts falhou ao baixar Atkinson Hyperlegible e Fraunces em src/app/layout.tsx |
| npm audit --omit=dev | Nenhum alerta conhecido retornado para a árvore de produção |
| HTTP local após o build | GET /, /saiba-mais e /api/health retornaram 200. POST /api/adapt com JSON vazio retornou 400 e no-store |
| npm run build:cloudflare | Interrompido pela proteção de scripts/cloudflare-build.mjs, linha 22 |

### Pendências identificadas na primeira avaliação

1. **Reproduzir a implantação em ambiente limpo.** Há uma chave de IA preenchida no .env local, ignorado pelo Git. O script recusa esse arquivo por precaução. Isso não comprova vazamento nem falha no ambiente remoto. Em Linux ou WSL com Node 24, executar npm ci e npm run preview:cloudflare sem chaves nos arquivos .env*. Usar .dev.vars na prévia e segredos do Worker em produção. Aceite — build concluído, páginas disponíveis e adaptação sintética concluída no Worker.
2. **Controlar o consumo de IA.** src/app/api/adapt/route.ts valida tamanho e confirmação, mas não encontrei cotas por cliente ou globais no código ou em wrangler.jsonc. Conferir regras externas. Se ausentes, aplicar limites antes de acionar os provedores e definir teto de gasto. Aceite — em homologação, o excesso recebe 429 sem chamar IA e há alerta de consumo.
3. **Validar documentos no navegador.** tests/integration/document-flow.test.ts chama as rotas do servidor. A Cloudflare usa src/client/document-browser.ts e desativa essas rotas de documentos. Testar PDF e DOCX em desktop e celular, com acentos, listas, tabelas e arquivos nos limites. Aceite — importar, revisar, usar “Só formatar”, baixar e reabrir ambos os formatos sem perda de enunciados ou cortes. Confirmar que esse fluxo não envia arquivos ao servidor.
4. **Homologar IA e privacidade.** Conferir modelos e permissões em src/infrastructure/config/env.ts com a conta de implantação. Usar atividades fictícias para os três perfis. Simular falha do principal e indisponibilidade total. Aceite — confirmação obrigatória, reserva conforme configuração, mensagem de erro recuperável e texto preservado. Verificar ausência de conteúdo nos logs e revisar com professores se objetivos, números e perguntas foram mantidos sem revelar respostas.

### Qualidade e operação na primeira avaliação

- **Acessibilidade** — testar teclado, foco ao fechar modais, leitor de tela, zoom de 200% e tela estreita. Registrar os resultados por etapa, incluindo erros, prévia e download. A revisão local não mediu acessibilidade.
- **Monitoramento** — src/app/api/health/route.ts retorna um estado fixo. Manter a verificação de disponibilidade e acompanhar separadamente latência, falhas, uso da reserva e consumo sem registrar atividades. Testar alerta e reversão para uma versão anterior.
- **Automação** — não encontrei workflow de CI no repositório. Em cada alteração, executar instalação limpa, lint, testes, typecheck e build em sequência com Node 24. Incluir o build Cloudflare e testes de navegador. Garantir acesso às fontes durante a compilação ou hospedá-las localmente.

O resultado do npm audit cobre dependências de produção conhecidas pelo registro. A auditoria não certifica segurança, conformidade legal ou eficácia pedagógica.
