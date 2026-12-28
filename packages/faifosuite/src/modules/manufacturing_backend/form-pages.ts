import type { IslandController } from '@faifoapp/ketjs-view'
import { takeOverPage } from './screens/components/page-takeover.ts'
import type { FormPageProps } from './screens/components/page-runtime.tsx'
import { makeToOrderPage } from './screens/make-to-order/page.ts'
import { qualityTemplatePage } from './screens/quality-templates/page.ts'
import { operatorSkillsPage } from './screens/skills/page.ts'
import { workCenterPage } from './screens/work-centers/page.ts'
import { workOrderPage } from './screens/work/page.ts'

const pages = {
  work: workOrderPage,
  'work-center': workCenterPage,
  'quality-template': qualityTemplatePage,
  skills: operatorSkillsPage,
  'make-to-order': makeToOrderPage,
}

export const mountManufacturingForm = (props: FormPageProps): IslandController =>
  takeOverPage('manufacturing.form-page', (drafts) => pages[props.screen](props, drafts))
