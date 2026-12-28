import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkCopy } from '../src/checks.ts'
import { exportCopy } from '../src/campaign.ts'
import { channels, sample } from '../src/model.ts'
import { greeting } from '../src/campaign.ts'

test('seasonal greetings work in each language and text exports include all channels', async () => {
  for (const [language, pattern] of [
    ['English', /Diwali/],
    ['Hindi', /दीवाली/],
    ['Telugu', /దీపావళి/],
  ]) {
    const product = { ...sample.product, language, occasion: 'Diwali' }
    const content = sample.content
    assert.match(greeting(product), pattern)
    const file = exportCopy({ ...sample, product, content })
    for (const k of channels) assert(file.includes(content[k]))
  }
})
test('checks explain unsupported facts, duplicate hashtags, missing invitation and price errors', () => {
  const text = '100% certified. Only ₹500! #serum #Serum'
  const issues = checkCopy(text, sample.product, 'Instagram')
  assert.equal(issues.length, 4)
  assert(issues.every((c) => !c.pass))
  assert.match(issues[0].label, /100%/)
  assert.match(issues[0].label, /certified/)
  assert.equal(issues[1].fix.text, '100% certified. Only ₹799! #serum #Serum')
  assert.match(issues[2].fix.text, /order/)
  assert.equal(issues[3].fix.text, '100% certified. Only ₹500! #serum')
})
test('check prices numerically, do not patch multiple prices or unpriced products', () => {
  const p = { ...sample.product, price: '1499.50' }
  const checks = (text) => checkCopy(text, p, 'Description')
  assert(checks('₹1,499.50').every((c) => c.pass))
  assert.equal(checks('₹1499 and ₹1200')[1].fix, undefined)
  assert.equal(checkCopy('₹300', { ...p, price: '' }, 'Description')[1].fix, undefined)
})
test('review flags unsupported skincare claims in older captions and allows the stated offer', () => {
  const p = {
    ...sample.product,
    product: 'Moisturizer',
    price: '799',
    features: 'Nourished and clear skin and 40% discount',
  }
  const result = checkCopy('Cloudy complexion, dry patches and stronger barriers.', p, 'Instagram')
  for (const phrase of ['cloudy complexion', 'dry patches', 'barriers'])
    assert(result[0].label.includes(phrase))
  assert(checkCopy('Soléa Moisturizer. ₹799 · 40% off', p, 'Instagram')[0].pass)
})
