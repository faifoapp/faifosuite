import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

/**
 * Stylesheets select classes, not `data-ui`. A design-system hook `x` is styled as `.fd-x`, a hook of
 * FaifoSuite's own as `.ks-x`, so markup that names a hook also carries the class. The attribute stays
 * for scripts and tests.
 */
const ROOTS = [
  'packages/faifosuite/src',
  'packages/flow-client/client',
  'packages/flow-ui/src',
  'packages/website-client/client',
]

const BUILD_OUTPUT = 'packages/faifosuite/src/modules/website_backend/client/'

// Tracked files and ones not yet added. Build output is ignored by git, apart from the bundled
// stylesheets of the dependencies, which are not written here.
const files = spawnSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...ROOTS],
  {
    encoding: 'utf8',
  },
)
  .stdout.split('\0')
  .filter((path) => path && !path.startsWith(BUILD_OUTPUT) && existsSync(path))

const stylesheets = files.filter((path) => path.endsWith('.css'))
// Some CSS is written in a `*style.ts` or `*styles.ts` module, in the packages and in the apps.
const embeddedStylesheets = spawnSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'apps', ...ROOTS],
  { encoding: 'utf8' },
)
  .stdout.split('\0')
  .filter(
    (path) =>
      /(?:^|[/-])styles?\.(?:[cm]?[jt]s|[jt]sx)$|^apps\/.*\.css$/u.test(path) &&
      !path.startsWith(BUILD_OUTPUT) &&
      existsSync(path),
  )
const sources = files.filter((path) => /(?<!\.d)\.(?:[cm]?[jt]sx?)$/u.test(path))

const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//gu, ' ')

const ownHooks = new Set(
  stylesheets.flatMap((file) =>
    [...withoutComments(readFileSync(file, 'utf8')).matchAll(/\.ks-([a-z0-9-]+)/gu)].map(
      (match) => match[1]!,
    ),
  ),
)

/** The offset of the `>` that closes the tag opened before `from`. */
const tagEnd = (source: string, from: number): number => {
  let depth = 0
  let quote = ''
  for (let index = from; index < source.length; index++) {
    const char = source[index]!
    if (quote) {
      if (char === '\\') index++
      else if (char === quote) quote = ''
    } else if (char === '"' || char === "'" || char === '`') quote = char
    else if (char === '{') depth++
    else if (char === '}') depth--
    else if (char === '>' && depth === 0) return index
  }
  return source.length
}

/** Where a hook of the suite's own is written without its class, as `line hook`. */
const missingClasses = (source: string): string[] => {
  const missing: string[] = []
  const lineOf = (index: number): number => source.slice(0, index).split('\n').length
  const need = (index: number, scope: string, value: string): void => {
    for (const [, hook] of value.matchAll(/['"`]([a-z0-9-]+)['"`]/gu))
      if (ownHooks.has(hook!) && !new RegExp(`(?<![-\\w])ks-${hook}(?![-\\w])`, 'u').test(scope))
        missing.push(`${lineOf(index)} ${hook}`)
  }
  // Tags, in JSX or in HTML built as a string.
  for (const match of source.matchAll(/<[a-zA-Z$][\w.${}-]*(?=\s)/gu)) {
    const tag = source.slice(match.index, tagEnd(source, match.index + match[0].length))
    const hook = /\sdata-ui=("[^"]*"|\{[^}]*\}|\$\{[^}]*\})/u.exec(tag)
    if (hook) need(match.index + hook.index, tag, hook[1]!)
  }
  // Attribute objects and scripts name the class within the next few lines.
  for (const match of source.matchAll(/(?:['"]data-ui['"]\s*:|\.dataset\.ui\s*=(?!=))([^\n,}]*)/gu))
    need(match.index, source.slice(match.index, match.index + 250), match[1]!)
  return missing
}

/** Where a stylesheet selects by `data-ui`, as `line text`. */
const dataUiSelectors = (source: string): string[] => {
  // `:not([data-ui])` stays: it styles a plain control that no component owns. Newlines are kept, so
  // that the line numbers are those of the file.
  const css = source
    .replace(/\/\*[\s\S]*?\*\//gu, (comment) => comment.replace(/[^\n]/gu, ' '))
    .replace(/:not\(\s*\[\s*data-ui\s*\]\s*\)/gu, '')
  return [...css.matchAll(/\[\s*data-ui/gu)].map((match) => {
    const line = css.slice(0, match.index).split('\n').length
    return `${line} ${source.split('\n')[line - 1]!.trim()}`
  })
}

test('the sources are found', () => {
  assert.ok(sources.length > 100 && stylesheets.length > 10)
  assert.ok(embeddedStylesheets.includes('apps/design-system/demo-styles.ts'))
})

test('the scanner finds a hook written without its class', () => {
  const hook = [...ownHooks][0]!
  assert.equal(missingClasses(`<div data-ui="${hook}" />`).length, 1)
  assert.equal(missingClasses(`<div data-ui={open ? '${hook}' : 'x'} />`).length, 1)
  assert.equal(missingClasses(`node.dataset.ui = '${hook}'`).length, 1)
  assert.equal(missingClasses(`const props = { 'data-ui': '${hook}' }`).length, 1)
  assert.equal(missingClasses(`<div data-ui="${hook}" class="ks-${hook}" />`).length, 0)
})

test('every hook of the suite’s own that a stylesheet selects is written with its class', () => {
  const missing = sources.flatMap((file) =>
    missingClasses(readFileSync(file, 'utf8')).map((at) => `${file}:${at}`),
  )
  assert.deepEqual(missing, [])
})

test('every design-system hook is written with its class', () => {
  const require = createRequire(import.meta.url)
  const cli = join(dirname(require.resolve('faifo-design')), 'migrate-classes-cli.js')
  const result = spawnSync(process.execPath, [cli, '--check', ...sources, ...stylesheets], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`.slice(-6000))
})

test('the scanner finds a selector by data-ui, spaced or not', () => {
  assert.equal(dataUiSelectors('[data-ui="x"] {}').length, 1)
  assert.equal(dataUiSelectors('[ data-ui="x"] {}').length, 1)
  assert.equal(dataUiSelectors('.a [\n  data-ui ] {}').length, 1)
  assert.equal(dataUiSelectors('input:not( [ data-ui ] ) {} /* [data-ui] */').length, 0)
})

test('no stylesheet selects an element by data-ui', () => {
  const offenders = [...new Set([...stylesheets, ...embeddedStylesheets])].flatMap((file) =>
    dataUiSelectors(readFileSync(file, 'utf8')).map((at) => `${file}:${at}`),
  )
  assert.deepEqual(offenders, [])
})
