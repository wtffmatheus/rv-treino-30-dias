# Integração jurídica com o checkout

Links permanentes para as políticas devem aparecer antes da compra, próximos do botão de pagamento. Apresentar o sumário, prazo de acesso e reembolso e manter os documentos disponíveis para consulta depois da compra.

## Componentes para integração

O registro das versões e hashes está em assets/js/legal-documents.js. O formulário está em assets/js/legal-acceptance.js. As funções de validação e persistência estão em backend/platform/legal-acceptance.mjs e o esquema aditivo está em backend/platform/legal-schema.sql. O checkout e o gateway permanecem com seus fluxos atuais.

## Sequência

1. Obter revisão e dados oficiais, registrar a vigência e arquivar uma cópia integral de cada versão antes de habilitar aceite.
2. Exibir caixas independentes, desmarcadas, para Termos e Reembolso e para ciência de Saúde. O registro da leitura do aviso de privacidade serve à transparência. Coletar marketing e eventual consentimento específico para saúde separadamente, quando cabíveis.
3. Validar no servidor a versão, o hash, a manifestação e a sessão. Gravar a evidência no mesmo lote D1 do pedido, de forma idempotente. Guardar usuário, documento, versão, hash, escolha e horário do servidor.
4. Justificar necessidade, base legal, prazo e proteção antes de persistir IP ou agente de navegador. A coleta é desativada por padrão e depende de LEGAL_CAPTURE_REQUEST_METADATA=true e de uma requisição recebida. Horário do cliente é complementar.
5. Testar recusa, repetição, troca de versão, acesso ao contrato e conciliação. Usar minutas apenas nas fixtures. Integrar somente após autorização.
6. Registrar as solicitações de cancelamento e confirmar o recebimento imediatamente pelo mesmo meio. Encaminhar o estorno ao Mercado Pago quando devido. A revogação do acesso segue a confirmação do reembolso ou contestação pelo provedor. O componente jurídico não executa operações financeiras.
