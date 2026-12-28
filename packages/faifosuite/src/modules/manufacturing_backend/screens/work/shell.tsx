import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { WorkListHelp } from './help.tsx'

export type WorkPageData = { list: RowListProps }

export const workPageView = (_: Translator, frame: Frame, data: WorkPageData) =>
  listScreen(_, frame, {
    title: _('manufacturing_backend.work.title'),
    list: data.list,
    help: <WorkListHelp lang={_.locale} />,
  })
