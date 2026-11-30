# Mercado Pago — decisão e critérios de homologação

Decisão do proprietário em 08/11/2026: usar Mercado Pago. Substitui a escolha
anterior de Asaas e Stone para novas compras. Preço aprovado: R$ 399,00;
acesso por 365 dias desde a confirmação do pagamento, com encerramento automático.
Reembolso ou contestação confirmados removem o acesso.

Estado: aplicação **RV Treino 30 Dias** criada no Mercado Pago com Checkout Pro
via Preferences API. A API aceitou e devolveu uma preferência de **R$ 0,01**
criada pelo vendedor de teste. A compra com o comprador de teste, as notificações
e a matrícula automática continuam pendentes. As rotas financeiras do Worker
ativo continuam 503 e as vendas públicas seguem fechadas.
Os adaptadores legados Asaas/Stone e seus testes ficam preservados como histórico;
não atendem a API D1 atual nem comprovam integração com Mercado Pago.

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
