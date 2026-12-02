# RV30 · acompanhamento da identidade visual

## Primeiro checkpoint em 01/12/2026

Objetivo: aplicar as duas imagens originais do RV30 às superfícies do programa. A marca institucional RV continua no login geral, na administração, na navegação e rodapés institucionais e no favicon/PWA.

- Branch: feat/rv30-branding. Worktree: rv30-branding. Base: fc034682ea70009b02b5ac0e1fdb3ac4ed0fff30.
- Concluído: inventário inicial e separação das frentes jurídica e de identidade. Checkout ativo confirmado a partir da base. Nenhum deploy deste trabalho realizado.
- Progresso estimado: 20%. O trabalho de código, teste e revisão visual está pendente.
- Bloqueio: rv30-logos-public.zip, logo-horizontal.webp e logo-quadrada.webp ausentes do projeto, Downloads, Desktop, Documents, OneDrive e anexos pesquisados. Solicitados os originais ao proprietário. Preservar os bytes, a proporção, o fundo preto da horizontal e a transparência da quadrada.
- Testes de branding: aguardando arquivos originais.

## Inventário e decisões

- Institucional: public/logo-rv.png em index.html, login.html, aluno.html e cabeçalhos gerados do painel e do suporte. Favicon e ícones globais permanecem com a marca institucional.
- Programa: o símbolo legado aparece na landing e em og:image de index.html, no resumo comercial de checkout.html e em assets/js/student.js e assets/js/student-dashboard.js. Inspecionar também os cards e a página de curso renderizados por assets/js/student-courses.js. Os cabeçalhos compartilhados devem continuar institucionais mesmo em páginas do programa.
- Publicação estática: scripts/site-files.js usa allowlist explícita fora de assets/. Incluir exatamente public/rv30/logo-horizontal.webp e public/rv30/logo-quadrada.webp após receber o pacote.
- Arquitetura: vincular logo horizontal/quadrada, capa e cor ao identificador do programa na configuração existente, com fallback para programas sem identidade própria. Usar a horizontal nos destaques de produto e a quadrada nos espaços compactos. No checkout, alterar somente a imagem do produto.
- Próxima ação: localizar o ZIP recém-anexado, inspecionar suas entradas, copiar apenas os dois WebP para public/rv30 e comparar SHA-256 antes e depois. Determine as dimensões e o canal alfa antes de aplicar as referências. Depois valide no Chromium, registre as capturas e publique apenas em prévia.

## Arquivo criado

docs/handoff/RV30_BRANDING_PROGRESS.md

## Segundo checkpoint em 01/12/2026

- Preparado o campo de identidade visual na configuração atual de cursos. O RV30 usa a imagem PNG já existente enquanto os WebP originais estão indisponíveis. O catálogo associa a imagem pelo ID do curso, com capa cadastrada ou iniciais para cursos sem logo. A imagem de produto mantém a proporção e a cor mesmo em cards de matrículas encerradas.
- O catálogo e o resumo do RV30 carregam a configuração do programa. O cabeçalho geral continua exibindo a marca RV. O título de Meus cursos passa a identificar a plataforma.
- Verificados npm test, lint, typecheck, build e dry-run do Worker. Chromium aprovou 29 testes de dashboard e fluxo com APIs simuladas. Capturas locais em cinco tamanhos com dados de fixture em output/qa-previews/branding.
- Arquivos alterados nesta etapa: aluno.html, assets/css/cursos.css, assets/js/config.js, assets/js/student-courses.js, assets/js/student-dashboard.js, assets/js/student.js, tests/e2e/student-dashboard.spec.js gatilho da branch em .github/workflows/ci.yml e este registro.
- Progresso estimado: 40%. Pendem os WebP originais, landing, checkout, página de aulas e metadados públicos. As confirmações de matrícula precisam de inspeção no contexto específico do RV30 após a chegada dos arquivos.
- Consulta adicional encontrou zero arquivos com os nomes esperados nas pastas do perfil pesquisadas e no histórico local das refs Git. Próxima ação após recebimento: copiar e verificar os WebP, trocar as referências e testar a aplicação completa em prévia.

## Validação da preparação do catálogo

- Revisão de código em prévia: 72e1736f0675a3a0d64d03ca1637f2a11b3c7d39, sobre os checkpoints 0c7c8d3 e cec92d4.
- Uma revisão visual detectou interseção do indicador de matrícula com a logo. A revisão 72e1736 reserva espaço acima da imagem e acrescenta a verificação geométrica ao teste responsivo.
- Vercel READY para a revisão 72e1736: dpl_2gCdPn1fZn5Ekd45LNXgY2SsSG3n. Prévia protegida: https://rv-treino-30-dias-98fsxtct2-matheus-silvas-projects-feb13148.vercel.app/meus-cursos.
- Chromium na prévia com respostas de API simuladas: logo provisória carregada, capa e iniciais nos cursos sem marca, cabeçalho institucional, imagem sem filtros e com proporção preservada, sem sobreposição e sem rolagem horizontal de 320 a 1920 px. Cinco capturas e montagem inspecionada em output/qa-previews/branding/preview.
- GitHub Actions desta revisão: https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46589013431. Aprovado. Depois do CI, a mesma prévia foi conferida novamente. A landing e o login também exibiram a marca institucional e o favicon original.
- A busca em 95 arquivos ZIP com nomes associados a RV ou identidade visual também não encontrou o pacote ou as duas entradas solicitadas. Nenhum arquivo de imagem foi adicionado. Próxima ação dependente do envio: aplicar os originais na landing, catálogo, checkout, área e aulas do programa, metadados e confirmações de matrícula aplicáveis e cumprir o ciclo de validação.

## Artes recebidas e implementação

Em 01/12/2026, o proprietário forneceu as duas artes em PNG. Os arquivos WebP foram codificados sem perdas, sem recorte ou redimensionamento. A comparação do conteúdo decodificado confirmou igualdade de todos os bytes RGB ou RGBA em cada conversão. A transparência parcial e o contorno da arte quadrada são características da imagem recebida.

| Arquivo publicado | Dimensões | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| public/rv30/logo-horizontal.webp | 1921 × 819, RGB | 445046 | fb32817d01d72f1a606c432762281dadc3475d848ae7bdffba91d0ad811a19cc |
| public/rv30/logo-quadrada.webp | 1254 × 1254, RGBA | 372600 | 4f93cb51ac780312053a08b7133c8222d5ec45ded1ac29d59988783eff36c445 |

- Fontes recebidas: Desafio RV30_ Fitness em Movimento.png, SHA-256 67fa095c6117239da4ff7e1434ea2571a5cbc3209f393e88006961ce7b369306; Logo Fitness RV30_ Desafio 30 Dias (1).png, SHA-256 dfb911f3fe9707acf5c2db634f4c4b11dfc4c6aca3157ee09830aa77902e609f.
- Horizontal no destaque comercial e nas metatags Open Graph e Twitter. Quadrada na apresentação, card público, catálogo do aluno, resumo, identificação do produto no checkout, Aulas e confirmação. Imagens estáticas declaradas na allowlist. Os catálogos consomem a marca configurada por curso e preservam o tratamento dos cursos sem marca.
- Cabeçalhos, rodapé institucional, marca do login, administração, favicon e PWA usam a identidade RV. As regras de preço, gateway, webhook, pagamento e matrícula e os documentos jurídicos permanecem iguais.
- Convites a alunos com matrícula no RV30 e mensagens específicas de cadastro comercial e boas-vindas usam a logo quadrada. Recuperação de conta e os demais convites exibem a marca RV. As verificações de envio usaram uma caixa de saída simulada.
- Uma revisão de layout reposicionou o destaque da landing e preservou a visibilidade do retrato da Rosângela. Comparação de bytes das imagens servidas, carregamento, proporção, ausência de filtros, sobreposição e rolagem horizontal conferidos em Chromium. Cinco telas em nove larguras, com 25 capturas locais em output/qa-previews/branding/local-final.
- Próxima ação deste checkpoint: registrar a aprovação do CI, inspecionar a prévia do commit e registrar o resultado, sem promoção ao domínio comercial.

## Checklist final e evidências

- [x] Dois WebP publicados na allowlist, com pixels, dimensão e transparência conferidos contra os PNG fornecidos.
- [x] Identidade do RV30 aplicada exclusivamente às superfícies do programa. Marca geral do RV preservada.
- [x] npm test, lint, typecheck, build e dry-run do Worker passaram. Playwright local passou 52 testes focados. Quatro modelos de e-mail renderizados em Chromium com dados fictícios, sem envio.
- [x] Branch feat/rv30-branding, commit de código 082d1747cb696d33ec07868a510776fcd3925972 enviado. GitHub Actions aprovado em https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46692551600.
- [x] Prévia protegida READY dpl_2Uj6chDwKdjmq12h55J9UkFKGadf, em https://rv-treino-30-dias-d248kflkz-matheus-silvas-projects-feb13148.vercel.app/.
- [x] Prévia do SHA confirmada e revisada novamente após CI. Cinco telas em nove larguras, conferência da proporção renderizada, ausência de filtro, comparação byte a byte dos WebP servidos e verificação da marca institucional. Capturas em output/qa-previews/branding/preview-final.
- [x] Inventário completo por git diff --name-status 72e1736 082d174. Alterações de marca e apresentação. Preço, lógica do checkout, webhook, documentos jurídicos e recursos institucionais verificados sem diferenças em relação à base.
- [x] Sem promoção de domínio, merge na main, envio de e-mail ou cobrança real. Testes de telas autenticadas, confirmação e e-mails com fixtures.

## Revisão de transparência e encaixe em 01/12/2026

- A pedido do proprietário, as duas artes foram retocadas no ImageGen para retirar o fundo escuro, limpar halos e preservar o desenho e os dizeres "RV30" e "DESAFIO 30 DIAS". As variantes foram comparadas sobre o azul-petróleo no Chromium. O retoque pode alterar detalhes de contorno e antialiasing em relação ao PNG recebido. Os WebP foram exportados sem perdas a partir das versões retocadas.
- Horizontal: public/rv30/logo-horizontal.webp, 1920 × 819, RGBA, 265660 bytes, SHA-256 fc59381492671f08ff5f5b77d3b3429a22541d510cd4d909e72604c3f803907f.
- Quadrada: public/rv30/logo-quadrada.webp, 1254 × 1254, RGBA, 269982 bytes, SHA-256 b2a466551f7efe9e06e46e57d98d3829bb6500888ae4803656b12e822782ae2f.
- Removidas as caixas atrás das logos na landing e no checkout, preservado o contraste com o retrato e ajustadas as escalas nos componentes compactos. A identidade institucional continua na navegação geral, no login e no favicon. A edição ficou restrita à apresentação.
- Validação local em Chromium: cinco telas, nove larguras entre 320 e 1920 px, 25 capturas. Conferidos alpha, proporções, carregamento das duas imagens, ausência das caixas, ausência de rolagem horizontal e sobreposição com o bloco de oferta. Lint, typecheck, build, dry-run do Worker e 52 testes de navegador passaram.

### Prompts das versões selecionadas

Horizontal

> This is flat vector-like logo typography, not a photograph; perform a precise clean color-key cutout of the provided image. The original off-black field is entirely unwanted background, including in the open spaces between the R and V, inside the R and 0 counters, and throughout the inside of the woman's hair/face/body silhouette. There should be zero residual alpha and zero whitespeckling in the flat black negative spaces. Infer the mask from source brightness: all flat pixels near RGB 0–35 are fully transparent, and preserve the coherent original high-contrast white and cyan artwork with smooth antialiasing only along the boundaries. Every opaque element is solid and coherent; no holes in white/cyan glyphs, haze, scratch noise, false specks, gloss, gray edges, or variation in opacity within a glyph. Keep the visual exactly the same, only isolate the actual parts of the mark. Preserve its clear exact words "RV30" and "DESAFIO 30 DIAS".

Quadrada

> Retouch the provided exact logo like a vector logo cleanup. All solid white or turquoise shapes have perfectly clean smooth coherent edges. Trace accurately the inner existing outlines of the white and turquoise arcs, the woman's contour, the original RV30 text and exact subtitle "DESAFIO 30 DIAS". Discard all outer jagged glows, noisy haze, speckling, and all skinny secondary offsets. Use real transparent alpha for all negative space including letter counters and the large empty area inside the arcs. Preserve colors, architecture, and lettering precisely. The result must be crisp commercial-grade, with clean antialiasing only within 1–2 pixels of the boundaries, no pixel dust, no partial-alpha ghost contours, no mottling or glow around the real shapes.

### Evidências da revisão

- Código no commit f534afa26e7f983b57cd215b9464a0f52233d248 da branch feat/rv30-branding. npm test e GitHub Actions aprovados em https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46751698928.
- Prévia protegida READY dpl_dAk69uXsceiwPtHXAWX9oG64iLCb. Após o CI, Chromium verificou cinco telas em nove larguras e o alpha dos WebP servidos. Capturas em output/qa-previews/branding/transparente-preview. As telas com conta e confirmação usaram dados de teste.
- Prévia em https://rv-treino-30-dias-5bfse6dz2-matheus-silvas-projects-feb13148.vercel.app/. Sem promoção para produção.

## Publicação da identidade visual em 01/12/2026

- Após autorização do proprietário, o domínio comercial foi promovido ao deploy Vercel dpl_93FtbhPGrjN6coUGaqiVXD9MA8Ry, SHA f534afa26e7f983b57cd215b9464a0f52233d248. Build de lançamento criado com skip-domain e verificado antes da promoção. GitHub Actions da revisão aprovado em https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46751698928.
- Deploy anterior preservado para rollback, dpl_BzQ8TbW8GVAPaujxbUvCWBjZrZ5C, SHA fc034682ea70009b02b5ac0e1fdb3ac4ed0fff30. A publicação foi estática. Não houve migração, alteração do Worker ou de configuração de pagamentos.
- Depois da promoção, o alias treino.rvfisiologista.com.br resolveu para o novo deploy. Verificados o carregamento real dos dois WebP por comparação de bytes, botão da landing abrindo o checkout ao vivo, preço de R$ 499,00, prazo de 365 dias e proteção da API de conta sem sessão. Nenhuma compra ou envio real foi iniciado.
- Também conferidas cinco superfícies em nove larguras no domínio. As telas com conta e confirmação usaram respostas simuladas. Capturas examinadas em output/qa-previews/branding/publicado.

## Hierarquia do preço do RV30

- Revisão 7586c7501d83d7bfb5ba36f69da5f5c25c6c3c4b. Valor de R$ 16,63 por dia de programa em destaque na página de vendas, catálogo, barra móvel e checkout. Total de R$ 499,00 em pagamento único logo abaixo, com fonte menor. Arte e legenda da campanha seguem a mesma hierarquia.
- GitHub Actions aprovado em https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46778609961. Prévia protegida READY dpl_7HFWNmigPzSBri3CtAxqgRQVuotP. Chromium após CI verificou posição, tamanho e valores em nove larguras para cada tela. Capturas em output/qa-previews/preco-diario/preview.
- Alteração visual preparada em prévia. Preço real, limite de parcelas, gateway e domínio de produção sem alteração nesta etapa.

## Parcelamento do RV30

- Condição solicitada em 01/12/2026. Até 3x sem juros no cartão para o comprador. A partir de 4x, com juros do Mercado Pago por conta do comprador. O provedor informa opções, parcelas e total ao selecionar o cartão.
- O Checkout Pro atual limita preferências a 1x. A implementação permite que novas preferências sigam o limite da conta somente com MP_COMMERCIAL_INSTALLMENT_PLAN=3x-no-interest. O site só anuncia esse plano quando a API comercial o confirma. Homologação mantém 1x. A cobrança-base permanece em R$ 499,00.
- Para ativar, conferir na conta Mercado Pago em Seu negócio → Custos → Checkouts se a condição sem acréscimos vai até 3x, se R$ 499,00 atende eventual valor mínimo e se 4x em diante continuam disponíveis com acréscimo ao comprador. Validar na tela do Checkout Pro com o cartão selecionado, antes de pagar. Preferências antigas podem manter o limite original até expirar.
- A conta autenticada não pôde ser inspecionada pelo Chrome nesta sessão. O plano ainda não foi habilitado no Worker. Carrossel alternativo e legenda em marketing/lancamento-rv30/parcelamento-pendente, para usar após a validação da condição.
- Verificação local com D1 e provedor simulados cobre preferência, 1x como padrão, 3x sem juros anunciado apenas quando habilitado e confirmação com acréscimo no total pago pelo comprador. O navegador verificou a exibição em nove larguras na página de vendas e no checkout. Nenhuma cobrança real.

### Publicação da apresentação do preço

- Frontend publicado no domínio em dpl_EjHXF6cFHYqTD5i3MbYC35uEGEts (b0e7fbf). CI aprovado em https://github.com/wtffmatheus/rv-treino-30-dias/actions/runs/46779723554. Deploy anterior para rollback dpl_93FtbhPGrjN6coUGaqiVXD9MA8Ry.
- Site verificado antes e depois da promoção em 18 combinações de tela e largura. Checkout público abriu com R$ 16,63 por dia de programa e total de R$ 499,00 em pagamento único. API comercial segue ativa. Nenhuma cobrança, migração ou alteração no Worker. A condição 3x permanece oculta até validação e ativação na conta Mercado Pago.
