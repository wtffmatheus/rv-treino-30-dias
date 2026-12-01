# Mercado Pago — decisão e critérios de homologação

Decisão do proprietário em 08/11/2026: usar Mercado Pago. Substitui a escolha
anterior de Asaas e Stone para novas compras. O preço vigente é **R$ 499,00**,
em pagamento único, conforme a [atualização de 21/11](../design/DESIGN_RV30.md).
O acesso dura 365 dias desde a confirmação do pagamento.
Reembolso ou contestação confirmados removem o acesso.

Estado: aplicação **RV Treino 30 Dias** criada no Mercado Pago com Checkout Pro
via Preferences API. A API aceitou e devolveu uma preferência de **R$ 0,01**
criada pelo vendedor de teste. Para concluir uma compra por cartão, foi usado o
mínimo de R$ 0,50. A aprovação foi conferida na API pela referência e pelas contas
vendedora e compradora de teste. As vendas públicas seguem fechadas.
Os adaptadores legados Asaas/Stone e seus testes ficam preservados como histórico;
não atendem a API D1 atual nem comprovam integração com Mercado Pago.

## Cadastro comercial em homologação

A prévia de cadastro usa o Worker e o D1 separados definidos em
`wrangler.registration-preview.jsonc`. A conta comercial surge após a confirmação
por e-mail e a escolha de senha. O cadastro não concede matrícula. Na prévia,
o envio é limitado ao endereço próprio de validação, configurado como segredo.
A ativação do cadastro no domínio oficial depende da configuração de produção e
da integração entre identidade comercial, checkout e entrega.

## Checkout comercial

O Worker cria o pedido de **R$ 499,00** para o aluno autenticado e confirmado
por e-mail. A preferência pertence ao vendedor comercial. O checkout oferece
os meios conciliados na primeira versão, cartão de crédito e saldo, conforme
a disponibilidade consultada no Mercado Pago. O pedido é confirmado pela API
do provedor e pelo vínculo com a preferência persistida. O aviso de aprovação,
a matrícula e o e-mail dependem dessa confirmação.

O ambiente comercial usa `MP_COMMERCIAL_ACCESS_TOKEN`, `MP_COMMERCIAL_SELLER_ID`
e `MP_COMMERCIAL_WEBHOOK_SECRET` em configuração privada. O e-mail de compra
usa `MP_COMMERCIAL_WELCOME_ENABLED` e o Resend. O domínio de retorno vem de
`PUBLIC_REGISTRATION_ORIGIN`. Ativar `PUBLIC_SALES_ENABLED` depende da
homologação do checkout, da migração preservando os acessos e das condições
do catálogo (30 aulas publicadas com mídia e revisão).

Pausar novas vendas conserva o webhook e a conciliação dos pedidos já criados.
O checkout comercial foi implementado com testes locais simulados. A publicação
no domínio oficial depende dos gates da plataforma.

A prévia com `wrangler.registration-preview.jsonc` usa a conta confirmada de
`REGISTRATION_PREVIEW_EMAIL` e o catálogo isolado. O modo privado usa
`MP_COMMERCIAL_PREVIEW_ENABLED=true` somente nesse Worker, com
`PUBLIC_SALES_ENABLED=false`. A compra no Mercado Pago usa o valor comercial
e gera cobrança real se confirmada. O Worker oficial ignora o modo privado.

## Checkout e matrícula em homologação

A prévia usa o Worker e o D1 separados de `wrangler.payments-preview.jsonc`. A
conta de validação autorizada cria um pedido de **R$ 0,50** no RV30 e abre o
Checkout Pro. O retorno do Mercado Pago consulta a API, confere pedido,
preferência, comprador, vendedor, moeda e valor, e grava a matrícula de 365 dias
a partir da aprovação. O webhook usa a mesma conciliação após validar a assinatura.

Pedidos, matrículas e eventos são gravados em um lote atômico. Repetir a
notificação não renova o acesso. Reembolso e contestação revogam somente a
matrícula vinculada ao pedido. O Resend usa uma chave de idempotência por
pedido, com novas tentativas na prévia em caso de falha de envio.

As credenciais do vendedor de teste, os identificadores das contas de teste, o
e-mail da conta de validação, o segredo do webhook e a chave do Resend são
segredos do Worker separado. O comportamento do webhook depende do segredo e
da configuração de notificações do Mercado Pago. A aprovação consultada pelo
retorno é verificável mesmo se a notificação de teste ainda não estiver ativa.

[Configurar notificações do Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications)
e [chaves de idempotência do Resend](https://resend.com/docs/dashboard/emails/idempotency-keys).

## Primeira etapa de teste — cadastro de R$ 0,01

O comando `npm run checkout:mercado-pago:teste` prepara uma preferência do
Checkout Pro para um único item **RV Treino 30 Dias — cadastro de teste**, de
**R$ 0,01**. O valor é fixado no servidor. O comando confere a conta vendedora
brasileira de teste antes de enviar a solicitação e apresenta somente o link
padrão do Checkout Pro (`init_point`), com validade de uma hora. A preferência
pertence à conta vendedora de teste e deve ser aberta com uma conta compradora
de teste. Consulte o [guia do Mercado Pago](https://www.mercadopago.com.br/developers/pt/news/2023/11/16/Questions-on-how-to-test-your-integration--).
Os testes locais usam respostas simuladas.

Em **Suas integrações**, abra ou crie a aplicação do RV30 com o produto
**Checkout Pro**. Use o Access Token da seção **Credenciais de teste** e
o **User ID** do vendedor em **Contas de teste**. Preencha os dois campos
abaixo no arquivo local ignorado pelo Git `.env.mercado-pago-teste.local`.

```dotenv
MERCADO_PAGO_TEST_ACCESS_TOKEN=
MERCADO_PAGO_TEST_SELLER_ID=
```

Execute o comando e use uma conta de comprador de teste no link retornado.
A preferência de R$ 0,01 foi aceita pela API. A aprovação da compra depende
do meio de pagamento escolhido.

Documentação oficial. [Contas de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/test-accounts),
[criação da preferência](https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro-preferences/create-preference/post)
e [compras de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/test-purchases).

Para integrar o checkout e as notificações ao RV30, configurar a credencial
de teste e o segredo de webhooks no ambiente protegido, fora do chat, do Git e
das capturas de tela.
Não instalar outro gateway, contratar serviço ou fazer cobrança para contornar
essa dependência. A configuração comercial não pode reutilizar compradores de teste.

Critérios obrigatórios para a integração:

- Pedido criado no servidor para uma identidade verificada; valor, moeda e
  referência imutáveis, sem aceitar confirmação do navegador ou página de retorno.
- Checkout hospedado no Mercado Pago, com destino validado, vinculado ao pedido
  e idempotência. Nenhum dado de cartão passa por formulário ou log do RV 30.
- Webhook com validação de assinatura e posterior consulta autenticada do recurso
  na API oficial. Conferir aplicação/vendedor, ambiente, referência, moeda e valor.
- Eventos repetidos ou fora de ordem não podem duplicar matrícula, renovar os
  365 dias ou restaurar acesso revogado por contestação. Persistência atômica de
  pedido, matrícula e auditoria; prever reconciliação e retentativas verificáveis.
- Testar aprovação, pendência, recusa, cancelamento, reembolso, contestação,
  assinatura inválida, referência alheia, duplicação e falha de entrega. Os cenários
  reais em teste devem ser separados dos contratos locais com fixtures.
- Entrega automática e recuperação de identidade precisam de canal homologado.
  Não abrir vendas antes de pagamento, identidade, matrícula e mídia funcionarem
  juntos na prévia exata. Cobranças reais exigem autorização específica.

Documentação oficial consultada em 08/11/2026:

- [Webhooks e assinatura](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
- [Consulta de estado do pagamento](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-payments/response-handling/query-results)

A documentação apresenta produtos distintos, inclusive Checkout Pro com Orders.
A implementação deverá seguir o produto efetivamente configurado na aplicação;
não misturar contratos de APIs ou supor que um retorno visual aprova o pagamento.
