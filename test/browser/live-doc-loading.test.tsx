import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as esbuild from 'esbuild'
import { renderToString } from '@faifoapp/ketjs-view'
import { liveDocShell } from '../../packages/faifosuite/src/ui/client/live-doc-shell.tsx'

// The browser lane (browser.yml), not the HTTP and unit gate: this drives a headless Chrome.
const browser =
  process.env.KET_BROWSER_BIN ??
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome')

// Runs in the page. The server is a fetch stub whose content reads are answered by hand.
const scenario = `
import { createLiveDocView } from './packages/faifosuite/src/ui/client/live-doc-view.tsx'

const errors = []
const check = (condition, message) => { if (!condition) errors.push(message) }
const tick = () => new Promise((resolve) => setTimeout(resolve, 20))
const reads = []
const pushes = []
// Beacons need HTTP, and the fixture is a file.
navigator.sendBeacon = () => true
let pushStatus = 200
window.fetch = async (url, init) => {
  if (url.endsWith('/content')) return new Promise((resolve) => reads.push(resolve))
  if (url.endsWith('/push')) {
    pushes.push(init.body)
    return new Response(JSON.stringify({ ok: true }), { status: pushStatus })
  }
  return new Response('{}')
}
let stream
window.EventSource = class {
  static CLOSED = 2
  listeners = {}
  constructor() { stream = this }
  addEventListener(name, listener) { this.listeners[name] = listener }
  close() {}
}

async function run() {
  const stored = createLiveDocView({
    docId: 'seed', base: '/seed', local: true,
    blocks: [{ type: 'p', delta: [{ insert: 'Stored text' }] }],
  })
  const scratch = document.createElement('div')
  const seed = scratch.appendChild(document.createElement('div'))
  document.body.append(scratch)
  await stored.mountEditor(seed)
  const snapshot = stored.getValue().snapshot
  stored.dispose()
  scratch.remove()
  const answer = () => reads.shift()(new Response(JSON.stringify({ snapshot, topic: 't' })))

  const editor = document.getElementById('flow-editor-d')
  const type = (text) => document.execCommand('insertText', false, text)
  const height = () => getComputedStyle(editor).minHeight
  check(height() === '160px', 'default minimum height is ' + height())
  editor.closest('section').style.setProperty('--flow-editor-min-block-size', '3rem')
  check(height() === '48px', 'token minimum height is ' + height())

  // Typing before the editor is mounted, then while the first read is pending.
  editor.focus()
  const beforeMount = type('early ')
  check(!beforeMount || editor.textContent.includes('early'), 'server shell dropped input')
  const view = createLiveDocView({ docId: 'd', base: '/doc' })
  const mounted = view.mountEditor(editor)
  editor.focus()
  const beforeRead = type('slow ')
  document.querySelector('[data-flow-editor-mark="table"]').click()
  await tick()
  answer()
  await mounted
  await tick()
  if (beforeMount) check(editor.textContent.includes('early'), 'text typed before mount was lost')
  if (beforeRead) check(editor.textContent.includes('slow'), 'text typed before the first read was lost')
  check(editor.textContent.includes('Stored text'), 'stored content is missing')
  check(pushes.length === 0, 'something was sent before the first read')
  check(!editor.querySelector('table'), 'a table was inserted before the first read')
  check(editor.getAttribute('contenteditable') === 'true', 'editor stayed locked')
  check(!editor.hasAttribute('aria-busy'), 'editor stayed busy')

  // The click made while loading is enough to go on typing, after the stored text.
  check(document.activeElement === editor && type(' more'), 'no caret after loading')
  await tick()
  check(editor.textContent.includes('Stored text more'), 'caret is not at the end: ' + editor.textContent)
  check(pushes.length === 1, 'typing was not sent')

  // A read after the stream drops, with an edit the server has not accepted.
  pushStatus = 503
  type(' unsaved')
  await tick()
  stream.listeners.done()
  await tick()
  check(editor.getAttribute('contenteditable') === 'true', 'a later read locked the editor')
  type(' meanwhile')
  answer()
  await tick()
  check(editor.textContent.includes('Stored text more unsaved meanwhile'),
    'a later read lost unsaved text: ' + editor.textContent)
  check(view.isPending(), 'unsaved edit left the queue')
  view.dispose()

  // A refused first read stops loading: locked, but no longer busy.
  const host = document.body.appendChild(document.createElement('div'))
  const denied = host.appendChild(document.createElement('div'))
  const refused = createLiveDocView({ docId: 'no', base: '/doc' })
  const attempt = refused.mountEditor(denied)
  check(denied.getAttribute('aria-busy') === 'true', 'a pending read is not marked busy')
  reads.shift()(new Response('{}', { status: 403 }))
  await attempt
  check(denied.getAttribute('contenteditable') === 'false', 'a refused editor is editable')
  check(!denied.hasAttribute('aria-busy'), 'a refused editor stayed busy')
  refused.dispose()

  // Flow UI styles the same hooks itself, so the token has to hold there too.
  const embedded = document.querySelector('[data-flow="live-doc"] [data-ui="flow-editor-content"]')
  const embeddedHeight = () => getComputedStyle(embedded).minHeight
  check(embeddedHeight() === '160px', 'embedded default minimum height is ' + embeddedHeight())
  embedded.closest('[data-flow-ui]').style.setProperty('--flow-editor-min-block-size', '3rem')
  check(embeddedHeight() === '48px', 'embedded token minimum height is ' + embeddedHeight())
}

run()
  .catch((error) => errors.push(String(error && error.stack)))
  .finally(() => {
    document.body.append(Object.assign(document.createElement('pre'), { id: 'result', textContent: JSON.stringify(errors) }))
  })
`

test('browser: a collaborative editor keeps typed text across its first and later reads', {
  // On a developer's machine without Chrome this skips; in CI a missing browser must fail.
  skip: process.env.CI ? false : !existsSync(browser),
}, async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ket-live-doc-loading-'))
  try {
    const bundle = await esbuild.build({
      stdin: { contents: scenario, resolveDir: process.cwd(), loader: 'js' },
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: 'es2022',
      jsx: 'automatic',
      jsxImportSource: '@faifoapp/ketjs-view',
      write: false,
    })
    const styles = ['packages/faifosuite/src/ui/client/live-doc.css', 'packages/flow-ui/src/styles.css']
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n')
    const embedded = renderToString(liveDocShell({ containerId: 'flow-editor-embedded' }))
    const shell = renderToString(liveDocShell({ containerId: 'flow-editor-d', tables: true }))
    const script = bundle.outputFiles[0]!.text.replaceAll('</script', '<\\/script')
    const file = join(directory, 'fixture.html')
    writeFileSync(
      file,
      `<!doctype html><meta charset="utf-8"><style>${styles}</style>${shell}<div data-flow-ui><div data-flow="live-doc">${embedded}</div></div><script>${script}</script>`,
    )
    const result = spawnSync(
      browser,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-background-networking',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${join(directory, 'profile')}`,
        '--virtual-time-budget=3000',
        '--dump-dom',
        `file://${file}`,
      ],
      { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 },
    )
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /<pre id="result">\[\]<\/pre>/, result.stdout.slice(-3000))
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
