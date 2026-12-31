import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * The content policy in public/.htaccess names index.html's inline script by its
 * hash. Editing the script without the hash would get it blocked once the policy
 * is switched on. On a failure, put the expected value in public/.htaccess.
 */
describe('content security policy', () => {
  it('lists the hash of the script in index.html', () => {
    const api = /^VITE_API_BASE_URL="?([^"\r\n]+)/m.exec(readFileSync('.env', 'utf8'))![1]
    const html = readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n').replace('%VITE_API_BASE_URL%', api)
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]
    const hash = createHash('sha256').update(script).digest('base64')

    expect(readFileSync('public/.htaccess', 'utf8')).toContain(`'sha256-${hash}'`)
  })
})
