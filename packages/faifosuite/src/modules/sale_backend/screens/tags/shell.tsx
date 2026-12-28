import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import { catalogPage } from '../shared/catalog-page.tsx'
import { SaleTagHelp } from './components/help.tsx'
import { tagControls, tagFooter, tagResults } from './components/list.tsx'
import { TAG_KIND } from './paths.ts'
import { tagAddress } from './query.ts'

export const tagsPageView = (_: Translator, frame: Frame, data: { href: string; create: boolean }) =>
  catalogPage(_, frame, new URL(data.href), {
    name: 'tag',
    address: tagAddress,
    list: { controls: tagControls, results: tagResults, footer: tagFooter },
    words: ['status', 'active', 'archived', 'all', 'orderCount'],
    help: (lang) => <SaleTagHelp lang={lang} />,
    create: data.create ? TAG_KIND : null,
  })
