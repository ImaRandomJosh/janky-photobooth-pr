import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from '../static/build.js'
import { createDevServer } from '../static/dev.js'
import { key, listId, manifest } from '../demo/fixture.js'

const apiKey = 'test-api-key'
let serial = 0
const originals = Object.fromEntries(['location', 'fetch'].map(name =>
  [name, Object.getOwnPropertyDescriptor(globalThis, name)]))

function site(t) {
  const dir = mkdtempSync(join(tmpdir(), 'guest-site-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const out = pathToFileURL(dir + '/site/')
  build(apiKey, out)
  return out
}

async function page(t, { hash = key, list = manifest, status = 200 } = {}) {
  const requests = []
  const replace = (name, value) => {
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => originals[name] ? Object.defineProperty(globalThis, name, originals[name]) : delete globalThis[name])
  }
  replace('location', { hash: '#' + hash })
  replace('fetch', async (url, options) => {
    requests.push({ url: new URL(url), options })
    if (status !== 200) return Response.json({ error: { message: 'Refused' } }, { status })
    if (url.includes('/' + listId + '?')) return Response.json(list)
    return new Response(new Uint8Array([255, 216, 255]), { headers: { 'Content-Type': 'image/jpeg' } })
  })
  t.mock.method(console, 'error', () => {})
  const data = await import(new URL('data.js?case=' + ++serial, site(t)))
  return { data, requests }
}

test('reads the list and photos from Drive with the key, in order', async t => {
  const { data, requests } = await page(t)
  const { filenames } = await data.getSet()
  assert.equal(new Set(filenames).size, manifest.files.length)
  assert.ok(filenames.every(name => /^photobooth-[a-z0-9]+-\d\d\.jpg$/.test(name)))
  for (const i of manifest.files.keys()) assert.equal((await data.getPhoto(i)).type, 'image/jpeg')
  assert.deepEqual(requests.map(r => r.url.pathname.split('/').at(-1)), [listId, ...manifest.files])
  for (const { url, options } of requests) {
    assert.equal(url.origin, 'https://www.googleapis.com')
    assert.equal(url.searchParams.get('key'), apiKey)
    assert.equal(options.referrerPolicy, 'strict-origin')
    assert.ok(!url.href.includes(key.split('.')[1]))
  }
})

test('unusable links and lists show the matching message', async t => {
  await assert.rejects((await page(t, { hash: '' })).data.getSet(), { message: '404' })
  await assert.rejects((await page(t, { status: 404 })).data.getSet(), { message: '404' })
  await assert.rejects((await page(t, { status: 403 })).data.getSet(), { message: '403' })
  await assert.rejects((await page(t, { list: { ...manifest, files: ['../about'] } })).data.getSet(), { message: '404' })
  await assert.rejects((await page(t, { list: { ...manifest, expiresAt: '2020-01-01T00:00:00Z' } })).data.getSet(),
    { message: '410' })
})

test('the build needs a key', () => {
  assert.throws(() => build(''), /DRIVE_API_KEY/)
  assert.throws(() => build('a"b'), /DRIVE_API_KEY/)
})

test('the local server serves only the page', async t => {
  const out = site(t)
  const server = createDevServer(out).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  const get = path => fetch('http://127.0.0.1:' + server.address().port + path)
  const index = await get('/p')
  assert.equal(await index.text(), readFileSync(new URL('index.html', out), 'utf8'))
  assert.match(index.headers.get('Content-Security-Policy'), /connect-src 'self' https:\/\/www\.googleapis\.com/)
  assert.match(await (await get('/config.js')).text(), /test-api-key/)
  for (const path of ['/.env', '/../.env', '/static/dev.js', '/toString']) assert.equal((await get(path)).status, 404)
})
