import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

/**
 * A `:has()` that is not on the element being styled (`A:has(B) C`) makes Chromium restyle every
 * element that shares C's key on a DOM change under the anchor. The key of an attribute selector is
 * the attribute *name*, so with `[data-ui]`, a type or `*` on the right that is most of the page,
 * however small A is and even on a screen with no A: one such rule took an inserted span in a table
 * cell from 1 ms to over 300 ms.
 *
 * So a `:has()` goes on the styled element itself, or in front of an element styled by a class or id,
 * which limits the restyle to the elements carrying it. A sibling combinator after it is no
 * exception: `slot:has(x) ~ content` still cost 15 ms a change on a record page. Where another element
 * needs the answer, a region sets a custom property on itself and the element reads it with a style
 * query.
 */
const ROOTS = ['packages/faifosuite/src', 'packages/website-client/client', 'packages/flow-ui/src']

// Written by tools/build-website-client.mjs: it bundles the dependency stylesheets, which this
// repository does not own.
const BUILD_OUTPUT = join('packages/faifosuite/src/modules/website_backend/client')

const stylesheets = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return entry.name === 'dist' || path === BUILD_OUTPUT ? [] : stylesheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  })

/** Splits at `separator` characters that are outside brackets, parentheses and strings. */
const split = (text: string, separator: RegExp): { part: string; separator: string }[] => {
  const parts = [{ part: '', separator: '' }]
  let depth = 0
  let quote = ''
  for (const character of text) {
    const last = parts.at(-1)!
    if (quote) quote = character === quote ? '' : quote
    else if (character === '"' || character === "'") quote = character
    else if (character === '(' || character === '[') depth++
    else if (character === ')' || character === ']') depth--
    else if (depth === 0 && separator.test(character)) {
      parts.push({ part: '', separator: character })
      continue
    }
    last.part += character
  }
  return parts
}

/** The complex selectors of every style rule, at any depth of at-rules and nesting. */
const selectorsOf = (css: string): string[] => {
  const found: string[] = []
  let prelude = ''
  let quote = ''
  for (const character of css.replace(/\/\*[\s\S]*?\*\//gu, ' ')) {
    if (quote) quote = character === quote ? '' : quote
    else if (character === '"' || character === "'") quote = character
    else if (character === '{') {
      const text = prelude.replace(/\s+/gu, ' ').trim()
      if (text && !text.startsWith('@')) found.push(...split(text, /,/u).map(({ part }) => part.trim()))
      prelude = ''
      continue
    } else if (character === '}' || character === ';') {
      prelude = ''
      continue
    }
    prelude += character
  }
  return found
}

/** The compounds of one complex selector, each with the combinator that precedes it. */
const compoundsOf = (selector: string) => {
  const compounds: { text: string; combinator: string }[] = []
  let combinator = ''
  for (const { part, separator } of split(selector.trim(), /[\s>+~]/u)) {
    if (separator.trim()) combinator = separator
    else if (separator && !combinator) combinator = ' '
    if (!part) continue
    compounds.push({ text: part, combinator })
    combinator = ''
  }
  return compounds
}

/** The selector lists held by `:is()`, `:where()` and `:not()` of one compound. */
const nestedOf = (compound: string): string[] => {
  const lists: string[] = []
  for (const match of compound.matchAll(/:(?:is|where|not)\(/gu)) {
    let depth = 1
    let end = match.index + match[0].length
    for (; end < compound.length && depth > 0; end++) {
      if (compound[end] === '(') depth++
      else if (compound[end] === ')') depth--
    }
    lists.push(compound.slice(match.index + match[0].length, end - 1))
  }
  return lists
}

/** Whether the styled compound names a class or id of its own, outside brackets and functions. */
const keyedByClassOrId = (compound: string): boolean => split(compound, /[.#]/u).length > 1

/** Whether a selector has a `:has()` that restyles by attribute name, type or `*` below its element. */
const reachesDescendants = (selector: string): boolean => {
  const compounds = compoundsOf(selector)
  const keyed = keyedByClassOrId(compounds.at(-1)?.text ?? '')
  return compounds.some((compound, index) => {
    const after = compounds.slice(index + 1)
    if (!keyed && compound.text.includes(':has(') && after.length > 0) return true
    // `:not(A:has(B) *)` hides the same shape inside the list.
    return nestedOf(compound.text).some((list) =>
      split(list, /,/u).some(({ part }) => reachesDescendants(part)),
    )
  })
}

test('no :has() restyles a page from above the element it styles', () => {
  const offending = ROOTS.flatMap(stylesheets).flatMap((file) =>
    selectorsOf(readFileSync(file, 'utf8'))
      .filter(reachesDescendants)
      .map((selector) => `${file}: ${selector}`),
  )
  assert.deepEqual(offending, [])
})

test('the :has() check finds the shapes it guards against', () => {
  // The former rules, one of each shape.
  for (const css of [
    '[data-ket-slot="backend.topbar"]:has(> [data-ui="topbar"] > *) ~ [data-ui="content"] [data-ui="x"] {}',
    '[data-ui="list-page"]:has(> [data-ui="list-page-body"]) > [data-ui="list-page-header"] {}',
    '@media (min-width: 1px) { [data-ui="metric"]:has(> [data-ui="metric-icon"]) > :not(a) {} }',
    '.a, [data-ui="record-workspace"]:has(form[action*="x y"]) [data-ui="record-top"] {}',
    '[data-ui="x"]:not([data-ui="content"]:has([data-ui="y"]) *) {}',
    ':is([data-ui="a"]:has(> b) [data-ui="c"]) {}',
    '.a:has(.b) [data-x="1.5"] {}',
    '[data-ui="a"]:has(> [data-ui="b"] > *) ~ [data-ui="c"] {}',
    '[data-ket-slot="backend.topbar"]:has(> [data-ui="topbar"] [data-ui="list-chrome"]) ~ [data-ui="content"] {}',
  ])
    assert.equal(selectorsOf(css).some(reachesDescendants), true, css)
  // The styled element itself, a sibling before it, or an element keyed by its class.
  for (const css of [
    '[data-ui="content"]:has([data-ui="table-scroll"]):not(:has(> [data-ui="form-page"])) {}',
    '[data-ui="a"] > [data-ui="b"]:has(~ [data-ui="c"] [data-ui="d"]) {}',
    '[data-ui="a"] [data-ui="c"]:not(:has([data-ui="b"]))::after {}',
    '[data-ui="a"]:has(.b) .c {}',
  ])
    assert.equal(selectorsOf(css).some(reachesDescendants), false, css)
})
