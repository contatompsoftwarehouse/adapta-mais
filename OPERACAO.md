# Operação do Adapta+

## Antes de publicar

Use Node 24 e uma cópia limpa do repositório. Mantenha chaves em segredos do Worker e use apenas dados fictícios nos testes. O fluxo Qualidade do GitHub Actions tem permissão de leitura e não publica versões.

1. Execute `npm ci`, depois `npm run check`. O segundo comando executa lint, checagem de tipos, Vitest e build Next.js em sequência. Não execute dois builds ou uma checagem de tipos junto com um build.
2. Instale o navegador com `npx playwright install --with-deps chromium` no Linux. No Windows o padrão é Edge. Para o Lighthouse, `CHROME_PATH` permite indicar outro executável.
3. Execute `npm run performance` após o build padrão. O servidor temporário escuta apenas em loopback. Os relatórios móveis ficam em `reports/inicio.json` e `reports/saiba-mais.json`. Limiares iniciais por página de 80 para desempenho e 90 para acessibilidade. Compare várias execuções na mesma máquina antes de atribuir uma variação à aplicação.
4. Execute `npm run build:cloudflare`, `npx wrangler deploy --dry-run` e `npm run test:browser`. A suíte usa uma prévia local e desativa o consumo de IA. Uma implantação real é uma operação separada.
5. Antes de um deploy autorizado, registre o commit, a versão ativa exibida por `npx wrangler deployments list`, a configuração das cotas e as migrações. Nunca registre valores de chaves. Confirme a compatibilidade do vínculo AI_QUOTA.

## Disponibilidade e privacidade

Após uma publicação, execute `npm run smoke -- https://seu-dominio` com a origem canônica. O teste recusa redirecionamentos e limita cada chamada a 15 segundos. Confere o JSON de saúde, as duas páginas, a rejeição de um pedido vazio e os cabeçalhos de cache das APIs. A resposta 400 nesse cenário é esperada. Nenhum texto de atividade é enviado. O teste não valida a disponibilidade de um modelo real.

Para ativar a verificação externa, defina a variável de repositório `ADAPTA_URL` com a origem HTTPS pública no GitHub Actions. O fluxo Disponibilidade pode ser executado manualmente ou a cada seis horas na branch padrão. Sem a variável, o job é ignorado. Confira as notificações de falhas do Actions e as cotas gratuitas da conta antes de ativar. Não há integração de mensagens ou escalonamento automático.

Em Workers Logs, filtre por evento. O arquivo wrangler.jsonc habilita logs da aplicação e desliga os registros automáticos de invocação. Mantenha desativada a captura de corpos e cabeçalhos no proxy.

| Evento | Interpretação e resposta |
| --- | --- |
| ai.request | Acompanhe status HTTP e durationMs. Valores a partir de 30 segundos e respostas 429 geram aviso. Erros 5xx geram registro de erro. Compare com o horário do último deploy. |
| ai.attempt | Confira outcome, duração, número da tentativa no modelo e fallback. Se falhas ou tempos esgotados se repetirem, confira o serviço e a configuração do modelo. Uma adaptação pode gerar várias tentativas. |
| ai.usage | Use o último valor de attempts e reservedCents do dia UTC. São contadores acumulados de reservas estimadas. Somar as linhas duplicaria o consumo. |
| AI_QUOTA_80_PERCENT | Confira a cota do provedor e o tráfego antes de aumentar um limite. O evento é um aviso no log. |
| AI_QUOTA_UNAVAILABLE | Verifique o vínculo e as migrações do Durable Object. A API bloqueia a IA com 503 e o professor pode usar Só formatar. |

Os eventos de aplicação acima não incluem texto, respostas de IA, arquivos, chaves, IPs ou identificadores de alunos. O registro de eventos depende das cotas e da retenção da plataforma. Não publique relatórios com dados reais.

## Recuperação

1. Confirme a falha com o comando smoke e consulte os eventos. Se o problema estiver restrito ao provedor, preserve o acesso a Só formatar. Em incidente de consumo, configure `AI_ATTEMPTS_PER_DAY=0` no Worker por meio de uma alteração autorizada e verifique a resposta 429 com conteúdo fictício.
2. Para regressão da aplicação, consulte `npx wrangler deployments list` e `npx wrangler versions list`. Identifique a última versão saudável por ID e commit. Confira compatibilidade de segredos, recursos, configuração e migrações antes de prosseguir.
3. Com autorização para alterar produção, execute `npx wrangler rollback ID_DA_VERSAO` e confira a confirmação interativa. A reversão não restaura o estado dos contadores. Mudanças no ciclo de vida do Durable Object podem impedir a reversão. Nesse caso, prepare uma versão corretiva compatível com a migração ativa. Não apague o objeto nem o histórico de migrações.
4. Repita o smoke, abra o editor, formate uma questão fictícia e reabra um PDF e um DOCX. Verifique novos 5xx e a duração das chamadas. Registre horário, versão, impacto e resultado. Corrija a branch de publicação antes do próximo deploy.

O teste `tests/integration/recovery.test.ts` simula regressão e recuperação da API com saúde verde. Para ensaiar a reversão real, utilize duas versões compatíveis em um Worker de homologação isolado, com cota zerada e sem credenciais de produção.

Consulte os guias da Cloudflare sobre [reversão de versões](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/) e [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
