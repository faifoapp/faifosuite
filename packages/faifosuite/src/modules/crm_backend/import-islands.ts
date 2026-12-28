import { defineIsland } from '@faifoapp/ketjs-view'
import { listIslands } from './list/islands.tsx'
import { batchProgress } from './screens/import-batch/progress-island.tsx'
import type { BatchProgressProps } from './screens/import-batch/progress-island.tsx'
import { ruleChoices } from './screens/import-wizard/rule-choices.ts'

export const importIslands = {
  ...listIslands,
  'crm.import-progress': defineIsland<BatchProgressProps>()({
    props: { key: 'text', lang: 'text', statusHref: 'text', initial: 'json', outcomes: 'json?' },
    key: ['key'],
    client: 'crm-import.mjs',
    export: 'batchProgress',
    view: batchProgress,
  }),
  'crm.import-rule-choices': defineIsland<{ key: string }>()({
    props: { key: 'text' },
    key: ['key'],
    client: 'crm-import.mjs',
    export: 'ruleChoices',
    view: ruleChoices,
  }),
}
