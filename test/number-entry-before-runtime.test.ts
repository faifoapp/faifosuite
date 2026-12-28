// A form the server draws can be sent before any script runs. A number field written there in a
// language's marks ("150.000") then reads as a different number (150). Such a field takes
// `numberLocale: 'inherit'`: served plain, re-grouped by the design system's runtime.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// Tests run from `.build/test`, two levels under the suite.
const suite = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const repository = join(suite, '..')
// A repository that holds the suite in a subfolder keeps more modules beside it, and those are checked too.
// The published copy of the suite is a repository of its own and says so with `UPSTREAM.json`.
const roots = [join(suite, 'packages/faifosuite/src')]
if (!existsSync(join(suite, 'UPSTREAM.json'))) roots.push(join(repository, 'apps/faifosuite/modules'))

const sources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (['node_modules', 'dist', '.build'].includes(entry.name)) return []
    const path = join(directory, entry.name)
    return entry.isDirectory() ? sources(path) : /\.tsx?$/u.test(entry.name) ? [path] : []
  })

/**
 * A view's own language (`c.data.lang`, `context.data.locale`) is for a view the browser alone draws:
 * the server answers with its loading frame, so there is nothing to send before the runtime.
 */
const browserDrawn = /^(?:numberLocale\()?(?:c|context)\.data\.(?:lang|locale)\b/u
/** The GET filters the browser draws. */
const exceptions = [
  'packages/faifosuite/src/modules/backend/search-filter.ts',
  'packages/faifosuite/src/ui/search-number.ts',
]

const assignments = /\bnumberLocale(?::\s*|=\{)([^,}\n]+)/gu

test('a number field the server draws is not written in a language before the runtime', () => {
  const offenders: string[] = []
  for (const file of roots.flatMap(sources)) {
    const name = relative(suite, file)
    if (exceptions.includes(name)) continue
    // The POS record pages are drawn by the server with the browser's own views.
    const serverDrawn = name.includes('/modules/pos_backend/')
    for (const [, value = ''] of readFileSync(file, 'utf8').matchAll(assignments)) {
      const written = value.trim()
      if (written === "'inherit'" || written === 'string') continue
      if (!serverDrawn && (browserDrawn.test(written) || written.startsWith('field === '))) continue
      // The catalogue modal and the search bar hand on a browser view's own setting.
      if (written.startsWith('field.type ===') && written.includes('c.data.')) continue
      if (written.startsWith('base.numberLocale')) continue
      offenders.push(`${name}: numberLocale ${written}`)
    }
  }
  assert.deepEqual(offenders, [])
})
