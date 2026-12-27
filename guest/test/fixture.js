import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from '../static/build.js'

// The Kotlin test reads the same sample list and key.
export const manifest = JSON.parse(readFileSync(new URL('pickup.json', import.meta.url)))
export const listId = 'list_for_session_a'
export const key = listId + '.AgMEBQYHCAkKCwwNDg8QERITFBUWFxgZ'
export const apiKey = 'test-api-key'

/** Builds the page into its own temporary folder, so each test loads fresh modules. */
export function site(t) {
  const dir = mkdtempSync(join(tmpdir(), 'guest-site-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const out = pathToFileURL(dir + '/site/')
  build(apiKey, out)
  return out
}
