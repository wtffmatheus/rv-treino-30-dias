'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ctx = { window: {} }
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/cardio.js'), 'utf8'), ctx)
const { calculate, compare } = ctx.window.RVCardio
const sedentary = calculate({ age: 30, resting: 86, maxMeasured: 187, level: 'sedentario' })
assert.equal(sedentary.lower, 137)
assert.equal(sedentary.upper, 137)
const trained = calculate({ age: 28, resting: 62, maxMeasured: 194, level: 'treinado3' })
assert.equal(trained.lower, 141)
assert.equal(trained.upper, 141)
const estimated = calculate({ age: 40, resting: 70, maxMeasured: '', level: 'sedentario' })
assert.equal(estimated.max, 180)
assert.equal(estimated.measured, false)
assert.equal(estimated.lower, 125)
assert.equal(estimated.upper, 125)
assert.equal(compare(124, estimated), 'abaixo')
assert.equal(compare(125, estimated), 'dentro')
assert.equal(compare(147, estimated), 'acima')
for (const [level, lo, hi] of [
  ['orientado40', 103.8, 103.8], ['sedentario', 113.5, 113.5],
  ['treinado3', 123.2, 123.2], ['orientado70', 132.9, 132.9],
  ['treinado5', 137.8, 137.8], ['treinado7', 142.6, 142.6], ['atleta', 128.1, 147.5]
]) {
  const result = calculate({ age: 58, resting: 65, level })
  assert.equal(result.lowerExact, lo)
  assert.equal(result.upperExact, hi)
  assert.equal(compare(result.lower, result), 'dentro')
  assert.equal(compare(result.upper + 1, result), 'acima')
}
assert.equal(compare(148, estimated), 'acima')
for (const bad of [
 { age: '', resting: 65, level: 'sedentario' },
 { age: 12, resting: 65, level: 'sedentario' },
 { age: 40, resting: 0, level: 'treinado3' },
 { age: 40, resting: 90, maxMeasured: 95, level: 'treinado3' },
 { age: 40, resting: 65, maxMeasured: 'abc', level: 'atleta' },
 { age: 40, resting: 65, level: 'cardiopata' }
]) assert.throws(() => calculate(bad))
assert.throws(() => compare('', estimated))
assert.throws(() => compare(260, estimated))
console.log('Cardio: exemplos de Karvonen, validacao e comparacao OK.')
