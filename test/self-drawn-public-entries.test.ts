import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { build } from 'esbuild'

// The entries an application that draws its own pages is built on, taken from the package as it is
// packed: a name missing from `exports` or from `files` fails here rather than after a release.

const NAMES: Record<string, string[]> = {
  faifosuite: [
    'getOrCreateLive',
    'snapshotBlocksOf',
    'forgetLiveDocument',
    'queueTemplate',
    'deliveryEnvelope',
    'createMailTransportJobs',
    'contextOptionsHandler',
    'inlineTypes',
    'workingContextCookie',
    'WORKING_CONTEXT_COOKIE',
    'BLOCK_TYPES',
  ],
  'faifosuite/list-client': [
    'createListCore',
    'createPagedCollectionStore',
    'addressKey',
    'placeOf',
    'rereadOnReturn',
    'holdStaleRows',
    'onStaleRows',
    'typedHistory',
  ],
  'faifosuite/page-client': [
    'guardLeaving',
    'mayLeaveTo',
    'releaseDrafts',
    'draftHeld',
    'whileDraftHeld',
    'askLayersFirst',
    'sameAddress',
    'softNavigate',
    'NAVIGATE_EVENT',
    'createScreenRead',
    'windowBrowser',
    'announceContextChange',
    'onContextChange',
    'readInContext',
    'copyScope',
    'sameScope',
    'SCOPE_KEYS',
    'scopeQuery',
  ],
  'faifosuite/screen-island': ['screenIsland'],
  'faifosuite/livedoc/blocks': ['BLOCK_TYPES'],
  'faifosuite/write-form': ['createWriteForm', 'writeTransport'],
}

/** The entries a browser takes to draw its own page. */
const HEADLESS = Object.keys(NAMES).filter((entry) => entry !== 'faifosuite')

// Under the repository, so the framework resolves as it does for an application; the nearer
// `node_modules` makes the package itself the packed one.
const consumer = resolve('.build/packed-consumer')
const installed = join(consumer, 'node_modules/faifosuite')

before(() => {
  rmSync(consumer, { recursive: true, force: true })
  mkdirSync(installed, { recursive: true })
  const packed = execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', consumer], {
    cwd: resolve('packages/faifosuite'),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const [{ filename }] = JSON.parse(packed) as [{ filename: string }]
  execFileSync('tar', ['-xzf', join(consumer, filename), '-C', installed, '--strip-components=1'])
})

after(() => rmSync(consumer, { recursive: true, force: true }))

test('every entry gives its names to a consumer of the packed package', () => {
  const probe = join(consumer, 'probe.mjs')
  writeFileSync(
    probe,
    `const missing = []
for (const [entry, names] of Object.entries(${JSON.stringify(NAMES)})) {
  if (!import.meta.resolve(entry).includes('/packed-consumer/node_modules/')) missing.push(entry + ' (not packed)')
  const found = await import(entry)
  for (const name of names) if (found[name] === undefined) missing.push(entry + ' ' + name)
}
process.stdout.write(JSON.stringify(missing))
process.exit(0)
`,
  )
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, [probe], { encoding: 'utf8' })), [])
})

test('the entries of a self-drawn page bring no component of the design system', async () => {
  for (const entry of HEADLESS) {
    const { metafile } = await build({
      stdin: { contents: `export * from '${entry}'`, resolveDir: consumer },
      bundle: true,
      write: false,
      metafile: true,
      format: 'esm',
      platform: 'browser',
      external: ['@faifoapp/*', 'faifo-design', 'faifo-design/*'],
      logLevel: 'silent',
    })
    const brought = Object.values(metafile.outputs)
      .flatMap((output) => output.imports)
      .map((one) => one.path)
      .filter((path) => path.startsWith('faifo-design'))
    assert.deepEqual(brought, [], entry)
  }
})
