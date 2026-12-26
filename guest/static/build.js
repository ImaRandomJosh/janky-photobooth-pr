import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const site = new URL('../site/', import.meta.url)

/** Puts the whole static page in site/. The key ends up in it: restrict it in Google Cloud. */
export function build(key = process.env.DRIVE_API_KEY?.trim(), out = site) {
  if (!key || !/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error('Set DRIVE_API_KEY to a Google API key, in guest/.env or the environment')
  }
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const file of ['index.html', 'app.js', 'styles.css']) {
    copyFileSync(new URL('../public/' + file, import.meta.url), new URL(file, out))
  }
  copyFileSync(new URL('data.js', import.meta.url), new URL('data.js', out))
  writeFileSync(new URL('config.js', out), 'export const driveApiKey = ' + JSON.stringify(key) + '\n')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) build()
