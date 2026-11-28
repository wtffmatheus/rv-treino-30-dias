# RV30 — estado atual

Atualizado em 28/11/2026 (branch `feat/rv30-auth-cursos-20261122`). Este é o documento de referência do projeto. Relatórios datados ficam em [`archive/`](archive/) e não descrevem o estado atual.

## Publicação de convites em 28/11/2026

| Peça | Versão ativa | Reversão |
| --- | --- | --- |
| Vercel | `dpl_HJ37neVo36HVR6SeeKeqkfwScvqP`, commit `4ea9de5` | `dpl_GXoyHF9bUGtajoyvuptyzCa71maD` |
| Worker `rv30-platform-staging` | `a39c1470-95a2-40d2-aa73-ae4af729f8d9` | `d2a8be1b-415b-44ba-80b3-7651a4a59799` |
| D1 | Backup privado anterior à promoção em `output/backups/`. A publicação dispensou migração. | Versão anterior do Worker |

O cadastro administrativo envia o link de ativação por padrão. Para uma conta que ainda aguarda ativação, **Enviar convite por e-mail** está na lista **Alunos**, junto de **Abrir ficha**, e também em **Acesso seguro** na ficha. O Resend envia **Boas-vindas ao RV Treino 30 Dias** pelo subdomínio `avisos.rvfisiologista.com.br`, com os cursos liberados e o botão **Criar minha senha**. O painel mostra a confirmação de envio ou a mensagem de falha. Cada link enviado por e-mail vale 72 horas e é de uso único.

O [GitHub Actions](https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46183497011) aprovou o commit. O preview `dpl_7kZLpSgT1qsmn3tWcMcnrEE9WUDD` e o candidato de produção READY passaram pelas verificações de interface em Chromium com APIs de teste. Em D1 local, o Resend aceitou os disparos automático e manual e os dois links permitiram ativação uma vez. O Worker de homologação repetiu os dois envios com D1 isolado e registrou as operações na auditoria.

Em produção, Chromium verificou login, cadastro com envio automático, envio pela ficha de um cadastro existente, histórico e logout em contas de validação. O provedor aceitou os envios. As capturas revisadas ficam em `output/qa-previews/convites/`. A chegada na caixa de entrada ainda depende de confirmação.

## Publicação de 23/11/2026

| Peça | Versão em produção | Reversão |
| --- | --- | --- |
| Vercel (domínio oficial) | `dpl_GXoyHF9bUGtajoyvuptyzCa71maD`, commit `7d3f316` | `dpl_bqTFxd1UbixZkBmJRkRyRPnv47oo` |
| Worker `rv30-platform-staging` | `d2a8be1b-415b-44ba-80b3-7651a4a59799` | `f0965bc6-2609-4b22-8c57-fb25f230eadc` |
| Worker `rv30-revisao` | `7dbf7329-adc8-4fc4-bdb7-c0988166c3fe` | `4929a95e-a79d-4fbe-bcb9-963c6bbdfc9c` |
| D1 | `catalog-schema.sql` aplicado (aditivo) | backup local `output/backups/rv30-platform-staging-20261122-2108.private.sql` (925 linhas, SHA-256 ao lado) |

Verificado em produção: domínio servindo o novo build; 15 verificações sem sessão (autenticação, autorização, vídeos privados, origem, convite inválido, cadastro e vendas fechados, recuperação fechada); páginas públicas e login em 5 larguras sem erro nem overflow. Fluxos com conta administrativa real (criar aluno, cursos, matrículas, reprodução autenticada) foram testados localmente com o mesmo código e ainda precisam ser repetidos no domínio pelo responsável.

## Infraestrutura em uso

| Peça | O que é | Fonte |
| --- | --- | --- |
| Domínio oficial | `treino.rvfisiologista.com.br`, servido pelo projeto Vercel `rv-treino-30-dias` | Vercel |
| API do domínio | `/api/*` é reescrito para o Worker `rv30-platform-staging` | `vercel.json` |
| Identidade, matrículas e progresso | D1 `rv30-platform-staging` (`83d1c103…`) | `wrangler.platform.jsonc` |
| Vídeos | R2 privado `rv30-videos-private`, entregue só com sessão e matrícula a cada requisição | `backend/review/handler.mjs` |
| Revisão privada do responsável | Worker `rv30-revisao` (Cloudflare Access) | `wrangler.review.jsonc` |
| Bancos antigos, fora do domínio | D1 `rv30-qa-access` (conta `aluno@rv.com.br`) e `rv30-premium-preview` | sem uso pelo login oficial |

O Worker se chama “staging” por razões históricas, mas é a fonte de identidade do domínio oficial. Trocar o destino de `/api` sem migrar os usuários repetiria a falha descrita abaixo.

## Senhas que “paravam de funcionar” — causa comprovada

Em 07/11 o `/api` do domínio apontou sucessivamente para três Workers com bancos diferentes: `rv30-qa-access` → `rv30-premium-preview` → `rv30-platform-staging` (commits `384ee32`, `69e4daf`, `8b9993e`). A conta `aluno@rv.com.br` existe somente em `rv30-qa-access`, e a página privada `/conta-teste` continuava gravando a senha dela nesse banco. O login oficial consulta outro banco, onde essa conta não existe, e responde “E-mail ou senha inválidos”. Em 22/11 houve 7 tentativas com esse e-mail no D1 oficial.

Verificado e descartado: seeds, migrações ou inicialização redefinindo senhas (não há código que faça isso fora de operações auditadas); troca de `AUTH_PASSWORD_PEPPER` (logins com hashes antigos continuaram válidos após as alterações de segredos de 10/11); `credential_version` mudando indevidamente (só muda em senha definida, recuperação aceita, bloqueio e papel, sempre auditados, e não altera o hash); `trim` na senha (somente o e-mail é normalizado); login de demonstração (só existe em `localhost`).

Correções: a rota antiga `/api/qa/set-password` da revisão privada responde 410 e explica qual conta usar; os textos das páginas privadas indicam o banco real; matrículas e perfil não tocam credenciais (coberto por teste); recuperação self-service por código.

## Funcionalidades

| Área | Situação |
| --- | --- |
| Login, logout, sessões | Funcionando no domínio |
| “Esqueceu sua senha?” com código de 6 dígitos | Implementado e testado localmente. Recuperação pública desativada. |
| Cadastro de alunos com escolha de cursos e convite por e-mail | Validado em produção com Resend. Envio automático ao cadastrar e envio pela ficha dos alunos que aguardam ativação. |
| Catálogo multi-curso, aulas, matrículas por curso | Implementado (migração aditiva `backend/platform/catalog-schema.sql`) |
| Meus cursos e página `/curso/:id` | Implementado |
| Vendas e pagamentos | Desativados até integração homologada |

### Recuperação por código — regras do servidor

Código de 6 dígitos com `crypto.getRandomValues` e amostragem por rejeição; armazenado só como HMAC-SHA256 com o pepper; validade de 10 minutos; uso único com consumo condicional (corrida concorrente coberta por teste); máximo de 5 tentativas contadas antes da comparação; reenvio após 60 s; limites de 20 pedidos por IP e 5 por e-mail a cada 15 minutos; resposta idêntica para e-mail inexistente; se o provedor falhar, o código é descartado e nenhuma senha muda; senha nova de 12 a 128 caracteres; sessões antigas encerradas só após a troca.

### Configuração do e-mail transacional

O Worker usa o segredo `RESEND_API_KEY` com o remetente `nao-responda@avisos.rvfisiologista.com.br`. `EMAIL_INVITATIONS_ENABLED` ativa o envio administrativo. `EMAIL_DELIVERY_ENABLED` controla a recuperação pública e está em `"false"`, por isso `/api/config` informa `recoveryMode: administrative_invite`.

O evento `invitation_email_sent` no D1 confirma que o provedor aceitou o convite. O status de entrega ao servidor do destinatário fica no painel do Resend. O Cloudflare Email Sending foi configurado para o subdomínio e o teste em 28/11 retornou `10208`, restrição do plano gratuito a destinos verificados.

## Banco de dados

`catalog-schema.sql` só cria tabelas (`courses`, `course_enrollments`, `course_lessons`, `course_progress`, `recovery_codes`) e insere a linha do curso `rv30` se não existir. O RV30 continua em `enrollments`, `lesson_records` e `qa_progress`. Aplicar com backup prévio (`wrangler d1 export`) e antes de publicar o Worker.

## Comandos

`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e` (use `BASE_URL` com servidor próprio quando houver outra sessão na porta 8081), `npx playwright test --config playwright.real.config.js`, `npm run check:platform`, `npm run check:review`.

QA visual local: `PORT=8147 RV_STUDIO_QA=1 RV_LOCAL_OUTBOX=1 node scripts/qa-platform-repro-server.js` e depois `node scripts/qa-auth-courses-shots.js all` ou `QA_OUT_DIR=… QA_PLATFORM_URL=http://127.0.0.1:8147 QA_DEMO_URL=… node scripts/qa-redesign-completo.js` (11 larguras). Cada execução grava em pasta própria em `output/`, sem apagar as anteriores.

## Documentação

| Pasta | Conteúdo |
| --- | --- |
| [`architecture/`](architecture/) | Arquitetura, plano da plataforma integral, contrato da API, segurança |
| [`design/`](design/) | Sistema visual azul-petróleo e checkpoints do redesign; `referencias/` guarda o briefing |
| [`testing/`](testing/) | Validação e contas de teste |
| [`deployment/`](deployment/) | Checklists de produção e publicação |
| [`media/`](media/) | Vídeos privados, upload e reprodução |
| [`payments/`](payments/) | Provedores de pagamento (todos desativados) |
| [`archive/`](archive/) | Relatórios datados e o README anterior |
