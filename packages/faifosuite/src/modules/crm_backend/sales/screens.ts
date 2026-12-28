// The controller of each sales screen; the server renders with it and the browser bundle mounts it.
import type { IslandController } from '@faifoapp/ketjs-view'
import { activitiesIsland } from './activities/page.tsx'
import { newCaseIsland } from './case-new/page.tsx'
import { caseIsland } from './case/page.tsx'
import { casesIsland } from './cases/page.tsx'
import { configurationIsland } from './configuration/page.tsx'
import { pipelineIsland } from './pipeline/page.tsx'
import type { SalesPageProps, SalesScreenId } from './shared/types.ts'
import { teamIsland } from './team/page.tsx'

const screens: Record<SalesScreenId, (props: SalesPageProps) => IslandController> = {
  pipeline: pipelineIsland,
  cases: casesIsland,
  'lead-new': newCaseIsland,
  'lead-detail': caseIsland,
  'activity-planner': activitiesIsland,
  'crm-settings': configurationIsland,
  'crm-team': teamIsland,
}

export const salesScreenIsland = (props: SalesPageProps): IslandController => screens[props.screen](props)
