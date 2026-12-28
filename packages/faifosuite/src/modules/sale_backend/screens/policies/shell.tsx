import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import { catalogPage } from '../shared/catalog-page.tsx'
import { SalePolicyHelp } from './components/help.tsx'
import { policyControls, policyFooter, policyResults } from './components/list.tsx'
import { POLICY_SETTINGS } from './paths.ts'
import { policyAddress } from './query.ts'

export const policiesPageView = (_: Translator, frame: Frame, { href }: { href: string }) =>
  catalogPage(_, frame, new URL(href), {
    name: 'policy',
    address: policyAddress,
    list: { controls: policyControls, results: policyResults, footer: policyFooter },
    words: [
      'setting',
      'setting.all',
      ...POLICY_SETTINGS.map((setting) => `setting.${setting}`),
      'defaultCode',
      'categoryName',
      'type',
      'type.goods',
      'type.service',
      'policy',
      'policy.order',
      'policy.delivery',
    ],
    help: (lang) => <SalePolicyHelp lang={lang} />,
  })
