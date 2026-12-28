import type { IslandController } from '@faifoapp/ketjs-view'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { takeOverPage } from '../components/page-takeover.ts'
import { CREATE_FORM } from './form.ts'
import { productionOrderPage } from './page.tsx'

/** The order page mounts the same runtime as the workspace; its forms share field names, so each has a prefix. */
export const mountProductionOrderPage = (props: RecordPageIslandProps): IslandController =>
  takeOverPage(
    'manufacturing.order-page',
    (drafts) => productionOrderPage(props, drafts),
    (form) => (form === CREATE_FORM ? '' : `${form}.`),
  )
