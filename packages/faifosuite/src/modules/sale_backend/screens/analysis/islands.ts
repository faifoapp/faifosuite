import { defineIsland } from '@faifoapp/ketjs-view'
import { ANALYSIS_ISLAND } from './paths.ts'
import type { AnalysisProps } from './types.ts'
import { analysisIsland } from './view.tsx'

export const analysisIslands = {
  [ANALYSIS_ISLAND]: defineIsland<AnalysisProps>()({
    props: { key: 'text', lang: 'text', source: 'text', href: 'text', labels: 'json' },
    key: ['key'],
    client: 'sale-analysis.mjs',
    export: 'analysisIsland',
    view: analysisIsland,
  }),
}
