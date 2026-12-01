# Documentação jurídica do RV30

## Estado e inventário

Minutas v0.9.0 para revisão jurídica. A produção usa Mercado Pago, R$ 499,00 em parcela única, programa de 30 dias e acesso de 365 dias desde a aprovação. O checkout publicado ainda exibe a documentação antiga. A autorização para produzir as minutas não promove estas páginas ao domínio oficial.

| Documento | Rota pública na prévia |
| --- | --- |
| Termos de Uso | /termos, com alias /termos-de-uso |
| Política de Privacidade | /privacidade, com alias /politica-de-privacidade |
| Cancelamento e Reembolso | /politica-de-reembolso |
| Ciência sobre Atividade Física e Saúde | /termo-de-saude |
| Cookies e preferências | /politica-de-cookies |

As páginas registram versão, data e histórico. O catálogo contém identificador e hash SHA-256 de cada artigo. Antes de mudar uma versão vigente, preserve a cópia integral e gere um novo hash com o script de documentos.

## Fontes e aplicação

- O CDC orienta transparência, oferta, arrependimento, cláusulas abusivas e foro do consumidor. A minuta prevê sete dias corridos, reembolso integral quando devido e preservação das demais hipóteses legais. [CDC, arts. 6º, 30, 35, 49, 51 e 101](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm)
- O fornecedor precisa informar identificação e meios de contato, mostrar as condições antes da contratação e confirmar a solicitação de arrependimento imediatamente. Confirmar os dados e o procedimento de atendimento. [Decreto 7.962/2013, arts. 2º, 4º e 5º](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm)
- Confirmar bases legais, minimização, tratamento de dados sensíveis, direitos, retenção, segurança, incidentes e transferências. [LGPD, arts. 6º, 7º, 11, 14 a 19, 33, 46 e 48](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- Verificar a incidência do registro de acesso a aplicações e os controles do provedor. O contador derivado de IP usado para limitar tentativas não comprova atendimento ao art. 15. [Marco Civil, arts. 5º, VIII, 10 e 15](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm)
- Revisar boa-fé, contratação e atribuições profissionais com base na atividade efetivamente prestada e nas credenciais comprovadas. [Código Civil, arts. 104, 107, 421 e 422](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm) · [Lei 9.696/1998](https://www.planalto.gov.br/ccivil_03/leis/l9696.htm)
- As opções de atribuição começam desligadas. Confirmar o procedimento de incidentes e o mecanismo de transferência, quando aplicável. [Guia de Cookies da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf) · [Resolução ANPD 19/2024](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024) · [Resolução ANPD 15/2024](https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html)

## Inventário de dados e fornecedores

| Dados | Uso verificado |
| --- | --- |
| Nome, e-mail, telefone opcional cadastrado pela equipe, senha protegida, tokens e sessão | Workers, D1 e Resend. Cadastro, autenticação, convites, recuperação e confirmação |
| Chaves derivadas de IP e eventos de conta | Limite de tentativas e auditoria. Rotina de limpeza de identidade com janela de 90 dias. Confirmar logs dos provedores |
| Pedido, e-mail, valor, referência e status | D1 e Mercado Pago. Dados de cartão e CPF fornecidos no ambiente do intermediador seguem o tratamento dele |
| Matrícula, progresso, reprodução e mensagens | D1. Vídeo protegido no R2. Rotinas com janelas de 90 dias para eventos detalhados e 400 dias para totais diários |
| Idade e frequência cardíaca | Cálculo no navegador. Peso, medidas, avaliações físicas e fotos de evolução não têm coleta estruturada identificada nos fluxos auditados |
| Preferências e campanhas | Cookie de login necessário. Atribuição facultativa por aba. Texto livre de suporte pode conter dados sensíveis enviados voluntariamente |

Vercel hospeda a interface. Cloudflare executa Worker, D1 e R2. Resend envia mensagens transacionais. Mercado Pago recebe pagamentos. Asaas e Supabase aparecem em caminhos legados fora do fluxo comercial ativo auditado.

## Riscos e revisão prévia à publicação

| Nível | Achado e pendência |
| --- | --- |
| Crítico | Produção com dados incompletos do fornecedor. Confirmar identificação legal, endereço, contato, responsável pelo tratamento e registro profissional aplicável |
| Alto | Checkout ativo sem links visíveis para os documentos. O aceite versionado está preparado para integração. Conferir exibição, vigência e retenção da prova |
| Alto | Canal externo de reembolso e privacidade pendente. Definir confirmação imediata, atendimento de pessoas sem acesso e responsáveis pelos estornos |
| Alto | Exclusão de contas comerciais e retenção pós-encerramento precisam de procedimento. Validar registros que devem permanecer |
| Médio | Confirmar transferências, retenção de logs e resposta a incidentes. Rever proteção de menores e dados de saúde em mensagens |
| Baixo | Substituir avisos provisórios da produção após aprovação dos novos documentos |

A revisão pelo código identificou sessões protegidas, autorização de vídeos privados e papéis administrativos. A gestão operacional dos fornecedores, incidentes e exclusão comercial depende de confirmação. Revisar as minutas com advogado habilitado e os avisos de saúde com a responsável profissional. [Integração com checkout e evidências](INTEGRACAO_CHECKOUT.md).
