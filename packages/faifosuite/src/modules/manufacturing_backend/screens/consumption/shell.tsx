import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { ConsumptionHelp } from './help.tsx'

export type ConsumptionPageData = { list: RowListProps }

export const consumptionPageView = (_: Translator, frame: Frame, data: ConsumptionPageData) =>
  listScreen(_, frame, {
    title: _('manufacturing_backend.variance.title'),
    list: data.list,
    help: <ConsumptionHelp lang={_.locale} />,
  })
