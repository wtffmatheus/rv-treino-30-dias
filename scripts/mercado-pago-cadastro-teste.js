'use strict'
const { createSandboxPreference } = require('../backend/server/mercado-pago-sandbox')

createSandboxPreference({ env: process.env })
  .then(preference => {
    console.log('Preferência de teste do RV30 criada para R$ 0,01.')
    console.log(preference.checkoutUrl)
    console.log('Referência do teste: ' + preference.reference)
  })
  .catch(error => {
    console.error(error.code ? error.message : 'O teste não pôde ser concluído.')
    process.exitCode = 1
  })
