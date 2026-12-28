import { defineIsland, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { crmListControls, crmListFooter, crmListResults } from './island.tsx'
import type { CrmListProps } from './types.ts'

const props = {
  key: 'text',
  read: 'text',
  href: 'text',
  marker: 'text',
  lang: 'text',
  params: 'json',
  columns: 'json',
  labels: 'json',
  initial: 'json',
  createHref: 'text?',
  covered: 'bool?',
  selection: 'json?',
  checked: 'json?',
} as const
const KEY = ['key']
const island = (name: string, view: typeof crmListResults) =>
  defineIsland<CrmListProps>()({ props, key: KEY, client: 'crm-import.mjs', export: name, view })

export const listIslands = {
  'crm.list-controls': island('crmListControls', crmListControls),
  'crm.list-results': island('crmListResults', crmListResults),
  'crm.list-footer': island('crmListFooter', crmListFooter),
}

/** The three parts of a list, for ListPage's `controls`, `body` and `footer`. */
export const crmList = (list: CrmListProps): Record<'controls' | 'body' | 'footer', JSXChild> => {
  const part = (name: keyof typeof listIslands, view: typeof crmListResults) =>
    trustedMarkup(renderIsland(name, view, list, { tag: 'div', key: KEY }))
  return {
    controls: part('crm.list-controls', crmListControls),
    body: part('crm.list-results', crmListResults),
    footer: part('crm.list-footer', crmListFooter),
  }
}
