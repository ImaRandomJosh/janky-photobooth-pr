// Static version: the browser reads the link-shared list and photos straight from Google Drive.
// config.js is generated from DRIVE_API_KEY by build.js.
import { driveApiKey } from './config.js'

export const sample = false
const key = location.hash.slice(1)
// A second scan in the same tab can be a fragment-only navigation.
globalThis.addEventListener?.('hashchange', () => location.reload())

const driveId = /^[A-Za-z0-9_-]{10,160}$/
let files = []

async function read(id, as) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 60000)
  try {
    const response = await fetch('https://www.googleapis.com/drive/v3/files/' + id +
      '?alt=media&key=' + encodeURIComponent(driveApiKey), {
      credentials: 'omit', cache: 'no-store', signal: controller.signal,
      // Google checks the site address against the key's website list. Only the origin is sent.
      referrerPolicy: 'strict-origin',
    })
    if (!response.ok) {
      const reason = await response.json().then(body => body.error?.message, () => '')
      console.error('Google Drive replied ' + response.status + ': ' + (reason || 'no reason given'))
      throw new Error(String(response.status))
    }
    return await response[as]()
  } finally {
    clearTimeout(timer)
  }
}

// Whoever has the list's Drive ID can read it, so the second half of the QR key isn't checked here.
// Expiry only hides the photos on this page: the files stay link-shared in Drive.
export async function getSet() {
  const [id, secret] = key.split('.')
  if (!driveId.test(id) || !secret) throw new Error('404')
  const list = await read(id, 'json')
  const expires = Date.parse(list?.expiresAt)
  if (list?.version !== 1 || !Number.isFinite(expires) || !Array.isArray(list.files) ||
    !list.files.every(file => typeof file === 'string' && driveId.test(file))) throw new Error('404')
  if (expires <= Date.now()) throw new Error('410')
  files = list.files
  const prefix = 'photobooth-' + expires.toString(36) + '-'
  return { filenames: files.map((_, i) => prefix + String(i + 1).padStart(2, '0') + '.jpg') }
}

export const getPhoto = index => read(files[index], 'blob')
