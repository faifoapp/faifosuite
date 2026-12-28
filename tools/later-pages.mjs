// The small entry the build puts in place of a module's client pages (ui/client/later-pages.ts says why).
//
// What a page entry declares is its pages, and they come later. What it re-exports is another behavior or
// island of the module that shares its file: that is needed with the document and stays in the small entry.
// So do the addresses that answer a file, which the module lists in client-downloads.ts.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const PAGES = /^export const (\w+ClientPages)\b/gmu
const BESIDE = /^export \{ ?(\w+) ?\} from '([^']+)'/gmu
const DOWNLOADS = /^import \{ downloads \} from '([^']+\/client-downloads\.ts)'/mu

/** @param {string} file */
export const holdsClientPages = (file) => /(?:^|[/\\-])client-pages\.ts$/u.test(file)

/**
 * @param {{ text: string, runtime: string, pages: string, beside: (specifier: string) => string }} entry
 *   `text` is the page entry's source; `runtime` and `pages` are the specifiers of later-pages.ts and of the
 *   pages themselves; `beside` gives the specifier of a file the source names.
 */
export function laterPagesEntry({ text, runtime, pages, beside }) {
  const named = [...text.matchAll(PAGES)].map(([, name]) => name)
  if (!named.length) throw new Error(`No client pages are exported by ${pages}`)
  const downloads = DOWNLOADS.exec(text)?.[1]
  if (!downloads && text.includes('clientPageDownload'))
    throw new Error(`${pages} answers files: list their addresses as \`downloads\` in ./client-downloads.ts`)
  return [
    `import { laterPages } from ${JSON.stringify(runtime)}`,
    ...(downloads ? [`import { downloads } from ${JSON.stringify(beside(downloads))}`] : []),
    ...[...text.matchAll(BESIDE)].map(
      ([, name, from]) => `export { ${name} } from ${JSON.stringify(beside(from))}`,
    ),
    ...named.map(
      (name) =>
        `export const ${name} = laterPages(() => import(${JSON.stringify(pages)}).then((pages) => pages.${name})${downloads ? ', downloads' : ''})`,
    ),
    '',
  ].join('\n')
}

/**
 * The file a bundler starts from for a declared bundle. A page entry is reached through a small one, written
 * to `folder`; code splitting then puts the pages in a chunk of their own, named by its content like any other.
 * @param {{ source: string, name: string, folder: string, runtime: string }} bundle
 *   `name` is unique in `folder`; `runtime` is the later-pages module the other bundles of the build use.
 */
export async function clientStart({ source, name, folder, runtime }) {
  if (!holdsClientPages(source)) return source
  const text = laterPagesEntry({
    text: await readFile(source, 'utf8'),
    runtime,
    pages: source,
    beside: (specifier) => resolve(dirname(source), specifier),
  })
  const start = join(folder, `${name}.ts`)
  await mkdir(folder, { recursive: true })
  await writeFile(start, text)
  return start
}
