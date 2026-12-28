import { fakeProvider } from './provider.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const port = '4198'
const provider = process.env.LIVE_AI ? null : await fakeProvider()
const server = spawn(
  'python',
  provider
    ? ['../backend/tests/browser_server.py', String(provider.address().port)]
    : ['../backend/app.py'],
  {
    env: {
      ...process.env,
      DB_PATH: ':memory:',
      PORT: port,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
)
server.stderr.on('data', (data) => {
  if (!data.toString().startsWith('127.')) console.error(data.toString())
})
let browser
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server failed to start')
    }),
  ])
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.goto('http://127.0.0.1:' + port, { waitUntil: 'networkidle' })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: false })
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click()
  const dialog = page.locator('dialog')
  const caption = page.locator('.copybody .caption')
  for (const width of [320, 390, 600, 768, 900, 1024, 1152, 1280, 1440]) {
    await page.setViewportSize({ width, height: width === 1280 ? 768 : 900 })
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Overflow at ' + width,
    )
  }
  await click('Preview Description')
  assert.match(await page.locator('.example-body').innerText(), /Vitamin/)
  await click('See how it works')
  await click('Next')
  await click('Next')
  await dialog.getByRole('button', { name: 'Open studio' }).click()
  await page.waitForURL('**/studio')
  for (const width of [320, 390, 768, 900, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Studio overflow at ' + width,
    )
  }
  await page.getByRole('tab', { name: 'Instagram' }).focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.getByRole('tab', { name: 'Facebook' }).getAttribute('aria-selected'), 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(
    await page.locator('.tabs .sliding-line').evaluate((el) => getComputedStyle(el).transitionDuration),
    '0s',
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.equal(
    await page.locator('.tabs .sliding-line').evaluate((el) => getComputedStyle(el).transitionDuration),
    '0s',
  )
  const stage = page.locator('.studio-view canvas')
  await page.waitForFunction(() => document.querySelector('.studio-view canvas')?.width > 300)
  await field('Mockup shape').selectOption('Jar')
  await click('Sage')
  await click('Zoom in')
  await stage.press('ArrowRight')
  await click('Enlarge view')
  await click('Exit enlarged view')
  await click('Reset view')
  const exportModel = async (name) => {
    const download = page.waitForEvent('download')
    await click(name)
    return readFile(await (await download).path())
  }
  const png = await exportModel('Save PNG image')
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
  const glb = await exportModel('Export 3D model')
  assert.equal(glb.subarray(0, 4).toString(), 'glTF')
  assert.equal(glb.readUInt32LE(4), 2)
  const model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
  assert(model.nodes.some((node) => node.name === 'Jar'))
  assert(model.images.length > 0)
  await click('Photo')
  assert.equal(await page.locator('.stage-photo').getAttribute('src'), '/solea-serum.jpg')
  await click('3D mockup')
  await field('Mockup shape').selectOption('Dropper')
  await tab('Instagram')
  await click('Copy hashtags')
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /#SoleaSkin/)
  console.log('Studio controls, photo, PNG, GLB and hashtag copy passed')
  const exportFile = page.waitForEvent('download')
  await click('Download all content')
  assert.equal((await exportFile).suggestedFilename(), 'MarketMitra-content.txt')
  await click('Check copy')
  await field('Edit text').fill('Only ₹599 #Solea #solea')
  await click('Use ₹799')
  await click('Remove repeats')
  await click('Add invitation')
  await dialog.getByText('4 of 4 checks passed').waitFor()
  await click('Save changes')
  await dialog.waitFor({ state: 'hidden' })
  assert.match(await caption.innerText(), /₹799/)
  await tab('Facebook')
  await tab('LinkedIn')
  await tab('Description')
  await click('Copy description')
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Keywords/)
  await tab('Instagram')
  await click('7-day plan')
  assert.equal(await dialog.locator('details').count(), 7)
  await field('Start date').fill('2027-01-03')
  const calendar = page.waitForEvent('download')
  await click('Export calendar')

  const file = await readFile(await (await calendar).path(), 'utf8')
  assert.match(file, /DTSTART;VALUE=DATE:20270103/)
  assert.equal((file.match(/BEGIN:VEVENT/g) || []).length, 7)
  const download = page.waitForEvent('download')
  await click('Download plan')
  assert.equal((await download).suggestedFilename(), 'MarketMitra-week.txt')
  await click('Close')
  await click('New product')
  await click('Brand kit')
  await field('Business name').fill('Studio Sundar')
  await dialog.getByLabel('Target audience').fill('Sankranti shoppers')
  await field('Writing style').fill('Short sentences. Lead with a material detail.')
  await field('Preferred call to action').fill('Ask Studio Sundar for details.')
  await field('Words to avoid').fill('luxury, exclusive')
  await click('Save brand kit')
  await field('Product name').fill('Cotton saree')
  await field('Price').fill('1499')
  await field('Occasion').fill('Sankranti')
  await field('Key features').fill('Green floral print, golden border, silk')
  await field('Language').selectOption('Telugu')
  await click('Generate content')
  await field('Campaign goal').selectOption('Drive orders')
  await page.getByRole('checkbox', { name: /silk/ }).uncheck()
  await click('Use quick draft')
  await dialog.waitFor({ state: 'hidden' })
  assert.match(await caption.innerText(), /చీర/)
  assert.match(await caption.innerText(), /సంక్రాంతి/)
  assert.doesNotMatch(await caption.innerText(), /silk/i)
  assert.match(await caption.innerText(), /Ask Studio Sundar for details/)
  await click('History')
  await click('Star Cotton saree')
  await click('Starred · 1')
  await click('Close')
  const api = page.context().request
  const root = 'http://127.0.0.1:' + port
  const [saved] = await (await api.get(root + '/api/history')).json()
  const another = await browser.newContext()
  try {
    await another.request.get(root + '/api/me')
    const otherRead = await another.request.get(root + '/api/history/' + saved.id)
    assert.equal(otherRead.status(), 404)
    const missingApproval = await api.post(root + '/api/generate', {
      headers: { Origin: root },
      data: {
        product: (await (await api.get(root + '/api/history/' + saved.id)).json()).product,
        mode: 'template',
      },
    })
    assert.equal(missingApproval.status(), 400)
  } finally {
    await another.close()
  }
  await click('Edit')
  await field('Edit text').fill('Edited Telugu post')
  await click('Save changes')
  await click('Copy caption')
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Edited Telugu post')
  await click('Account')
  await click('Sign up')
  await page.waitForURL('**/sign-up')
  const credentials = async () => {
    await field('Email').fill('studio@example.test')
    await page.getByLabel('Password', { exact: true }).fill('Example-for-browser-test-123')
  }
  await credentials()
  await field('Confirm password').fill('mismatch')
  await click('Create account')
  await page.getByRole('alert').waitFor()
  await field('Confirm password').fill('Example-for-browser-test-123')
  await click('Create account')
  await page.waitForURL('**/studio')
  await dialog.waitFor({ state: 'hidden' })
  await click('Account')
  await click('Sign out')
  await page.waitForURL('http://127.0.0.1:' + port + '/')
  await page.locator('main').getByRole('button', { name: 'Open studio' }).click()
  await click('History')
  await page.getByText('Your generated content will appear here.').waitFor()
  await click('Close')
  await click('Account')
  await credentials()
  await click('Sign in')
  await page.waitForURL('**/studio')
  await dialog.waitFor({ state: 'hidden' })
  await page.reload({ waitUntil: 'networkidle' })
  await click('History')
  await click('Starred · 1')
  await dialog.getByRole('button', { name: /^Cotton saree/ }).click()
  assert.equal(await caption.innerText(), 'Edited Telugu post')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Regenerate')
  await click('Use quick draft')
  await dialog.waitFor({ state: 'hidden' })
  await tab('WhatsApp')
  assert.match(await caption.innerText(), /1,499/)
  await tab('Description')
  assert.match(await caption.innerText(), /కీలక పదాలు/)
  await click('History')
  await field('Search history').fill('Diwali')
  await dialog.getByText(/No matching drafts/).waitFor()
  await field('Search history').fill('Sankranti')
  assert.equal(await dialog.locator('.history').count(), 2)
  await click('Compare')
  const picks = dialog.getByRole('checkbox')
  await picks.nth(0).check()
  await picks.nth(1).check()
  await click('View side by side')
  await field('Compare channel').selectOption('WhatsApp')
  assert.equal(await dialog.locator('article').count(), 2)
  assert.match(await dialog.locator('article').first().innerText(), /1,499/)
  await click('Back to drafts')
  await click('Cancel')
  await dialog
    .getByRole('button', { name: /Delete Cotton/ })
    .first()
    .click()
  await click('Delete?')
  await page.waitForFunction(() => document.querySelectorAll('.history').length === 1)
  await click('Close')
  console.log('Responsive layout, drafts, copy, plan, account and history passed')
  if (provider) {
    await page.setViewportSize({ width: 1280, height: 800 })
    await click('Groq Cloud')
    await click('Check connection')
    await dialog.getByText('Groq verified both models for this key.').waitFor()
    await click('Close')
    await click('New product')
    await page.locator('input[type=file]').setInputFiles('public/solea-serum.jpg')
    await button('Analyze with Groq').waitFor()
    assert.equal(provider.calls.length, 0)
    await click('Analyze with Groq')
    await click('Apply selected details')
    assert.equal(provider.calls[0].model, 'qwen/qwen3.8-27b')
    await field('Product name').fill('Serum')
    await field('Key features').fill('Nourishing and fragrant')
    await field('Price').fill('700')
    await field('Language').selectOption('English')
    assert.equal(await field('Caption length').inputValue(), 'Medium')
    assert.equal(await field('Variations').inputValue(), '3')
    await click('Generate content')
    await click('Confirm & generate')
    await dialog.waitFor({ state: 'hidden' })
    await button('Variation 3 Promotional').waitFor()
    await page.locator('.job').waitFor({ state: 'hidden', timeout: 60000 })
    assert.equal(provider.calls.length, 6, 'Expected one photo call and five writing batches')
    assert.equal(provider.calls[1].fields.filter((k) => k.startsWith('copy_')).length, 3)
    assert(provider.calls.slice(1).every((c) => c.model === 'openai/gpt-oss-120b'))
    const original = await caption.innerText()
    assert.match(original, /₹700/)
    await click('Variation 2 Professional')
    await page.waitForFunction(
      () => document.querySelector('.variation-row [aria-pressed=true]')?.textContent === '2',
    )
    const second = await caption.innerText()
    assert.notEqual(original, second)
    await tab('Facebook')
    const fb = await caption.innerText()
    await tab('Instagram')
    await click('AI assistant')
    await click('Translate into Telugu')
    await click('Send')
    await button('Undo').waitFor()
    assert.match(await dialog.locator('.assistant-copy').innerText(), /తెలుగు/)
    await click('Undo')
    await page.waitForFunction(() =>
      document.querySelector('.assistant-copy')?.textContent.includes('Serum'),
    )
    await click('Close')
    assert.equal(await caption.innerText(), second)
    await tab('Facebook')
    assert.equal(await caption.innerText(), fb)
    await page.reload({ waitUntil: 'networkidle' })
    await click('History')
    await dialog
      .getByRole('button', { name: /^Serum/ })
      .first()
      .click()
    assert.equal(await caption.innerText(), second)
    provider.failStory = 2
    provider.limitOnce = true
    await click('Generate content')
    await click('Confirm & generate')
    await dialog.waitFor({ state: 'hidden' })
    await button('Finish remaining').waitFor({ timeout: 30000 })
    assert.equal(provider.limitOnce, false)
    assert.match(await page.locator('.job').innerText(), /1 variation remaining/)
    await button('Variation 1 Professional').waitFor()
    const saved = await caption.innerText()
    await tab('Description')
    assert.match(await caption.innerText(), /Keywords/)
    await tab('Instagram')
    const callsBefore = provider.calls.length
    await click('Finish remaining')
    await page.locator('.job').waitFor({ state: 'hidden' })
    await button('Variation 3 Story').waitFor()
    assert.equal(await caption.innerText(), saved)
    assert.equal(provider.calls.length, callsBefore + 1)
    assert.deepEqual(provider.calls.at(-1).fields, ['copy_1', 'tags_1'])
    provider.failStory = 2
    await page.getByRole('combobox', { name: /Variations/ }).selectOption('1')
    await page.setViewportSize({ width: 1280, height: 650 })
    await click('Generate content')
    await dialog.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    const header = await dialog.locator('#dialog-title').boundingBox()
    assert(header.y >= (await dialog.boundingBox()).y, 'The review heading must remain visible')
    await click('Confirm & generate')
    await dialog.waitFor({ state: 'hidden' })
    await button('Finish remaining').waitFor({ timeout: 30000 })
    assert.match(await caption.innerText(), /Facebook/)
    await click('Finish remaining')
    await page.locator('.job').waitFor({ state: 'hidden' })
    await tab('Instagram')
    assert.match(await caption.innerText(), /Instagram/)
    console.log('Partial review, rate-limit recovery and resuming missing variations passed')
    console.log('AI workflow, selection, translation, undo, persistence and isolation passed')
  }
  if (process.env.LIVE_AI) {
    await click('New product')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await field('Key features').inputValue(), '')
    assert.equal(await field('Price').inputValue(), '')
    await page.locator('input[type=file]').setInputFiles('public/solea-serum.jpg')
    await click('Analyze with Groq')
    await button('Apply selected details').waitFor({ timeout: 250000 })
    console.log(await dialog.innerText())
    const size = dialog.getByRole('checkbox', { name: /30 ml/i })
    if (await size.count()) await size.check()
    await click('Apply selected details')
    assert((await field('Product name').inputValue()).length > 0)
    await field('Price').fill('799')
    await field('Key features').fill(
      '10% Vitamin C, 30 ml, brightens dull skin, lightweight formula, dropper bottle',
    )
    for (const language of ['English', 'Hindi', 'Telugu']) {
      await field('Language').selectOption(language)
      await field('Variations').selectOption('1')
      await click('Generate content')
      await click('Confirm & generate')
      await page.waitForFunction(
        () => !document.querySelector('dialog') || document.querySelector('.error'),
        null,
        { timeout: 400000 },
      )
      assert.equal(await page.locator('.error').count(), 0)
      if (await button('Pause').count()) await click('Pause')
      await page.waitForFunction(() => !document.body.innerText.includes('Finishing this batch'), null, {
        timeout: 400000,
      })
      const text = await caption.innerText()
      console.log(language, text)
      assert.match(text, /799/)
      assert.doesNotMatch(text, /saree|floral|border|సారీ|చీర|साड़ी/i)
      assert.match(
        text,
        language === 'English' ? /[a-z]/ : language === 'Hindi' ? /[\u0900-\u097f]/ : /[\u0c00-\u0c7f]/,
      )
    }
  }
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} finally {
  await browser?.close()
  server.kill()
  provider?.close()
}
