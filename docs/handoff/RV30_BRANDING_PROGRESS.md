# RV30 · acompanhamento da identidade visual

## Estado em 01/12/2026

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
