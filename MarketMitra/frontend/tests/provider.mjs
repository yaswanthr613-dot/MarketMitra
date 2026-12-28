// Local stand-in for Groq's chat and model endpoints.
import { createServer } from 'node:http'
import { once } from 'node:events'

export async function fakeProvider() {
  const calls = []
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.headers.authorization !== 'Bearer browser-fixture') {
      res.writeHead(401)
      return res.end('{}')
    }
    if (req.url === '/openai/v1/models')
      return res.end(
        JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'qwen/qwen3.8-27b' }] }),
      )
    if (req.url !== '/openai/v1/chat/completions') {
      res.writeHead(404)
      return res.end('{}')
    }
    let body = ''
    req.setEncoding('utf8')
    for await (const part of req) body += part
    const { model, response_format, messages } = JSON.parse(body)
    const prompt = messages.at(-1).content
    const fields = response_format.json_schema.schema.required
    const output = {}
    calls.push({ model, fields })
    if (Array.isArray(prompt)) {
      Object.assign(output, {
        product: 'Serum',
        features: 'amber bottle, 30 ml',
        category: 'Skincare',
        composition: 'Fruit on table',
        uncertain: '',
      })
    } else {
      const telugu = prompt.includes('Telugu copy')
      // Unique vocabulary across channels and options makes cross-channel leaks easy to spot.
      const channel = prompt.split(' copy for ')[1].split('.')[0]
      for (const field of fields) {
        const i = field.split('_')[1]
        if (field.startsWith('tags_')) output[field] = '#Serum #SkinCare #Scent #Routine'
        else if (field.startsWith('keywords_')) output[field] = 'serum, skincare'
        else {
          const count = Number(prompt.match(/Aim for (\d+) words/)[1])
          const suffix = String.fromCharCode(65 + Number(i))
          const words = Array.from({ length: count - 4 }, (_, k) =>
            telugu ? 'తెలుగు' : channel + suffix + String.fromCharCode(65 + (k % 26)),
          )
          output[field] =
            [...words, 'Serum', 'nourishing', 'fragrant', telugu ? 'తెలుగు' : 'Message'].join(' ') + '.'
          if (telugu) output[field] = output[field].replace('nourishing fragrant', 'పోషణ సువాసన')
        }
      }
    }
    if (server.failStory && prompt.includes(' copy for Instagram.') && output.copy_1) {
      server.failStory--
      output.copy_1 = 'Serum brings both together.'
    }
    if (server.limitOnce && prompt.includes(' copy for Facebook.')) {
      server.limitOnce = false
      res.writeHead(429, { 'Retry-After': '1' })
      return res.end('{}')
    }
    setTimeout(
      () =>
        res.end(
          JSON.stringify({
            choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(output) } }],
          }),
        ),
      75,
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  server.calls = calls
  return server
}
