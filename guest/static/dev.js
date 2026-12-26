// Serves the static page to phones on this Wi-Fi. The photos and the key are the real ones.
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, site } from './build.js'

const types = {
  'index.html': 'text/html', 'app.js': 'text/javascript', 'data.js': 'text/javascript',
  'config.js': 'text/javascript', 'styles.css': 'text/css',
}

export function createDevServer(from = site) {
  return createServer((req, res) => {
    const path = req.url.split('?')[0].slice(1)
    const file = path === '' || path === 'p' ? 'index.html' : path
    if (req.method !== 'GET' || !Object.hasOwn(types, file)) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, {
      'Content-Type': types[file] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://www.googleapis.com; img-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    })
    res.end(readFileSync(new URL(file, from)))
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const env = fileURLToPath(new URL('../.env', import.meta.url))
  if (existsSync(env)) process.loadEnvFile(env)
  try {
    build()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  const port = Number(process.env.PORT || 8080)
  createDevServer().listen(port, '0.0.0.0', () => {
    const hosts = Object.values(networkInterfaces()).flat()
      .filter(address => address.family === 'IPv4' && !address.internal).map(address => address.address)
    console.log('Guest page is running. Use the address of your Wi-Fi in the booth admin page:')
    for (const host of [...hosts, 'localhost']) console.log('  http://' + host + ':' + port)
    console.log('Add the same address, followed by /*, to the API key\'s website list.')
  })
}
