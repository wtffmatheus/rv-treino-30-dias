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
