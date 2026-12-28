import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { BomListHelp } from './help.tsx'

export type BomsPageData = { list: RowListProps; createHref: string | null }

export const bomsPageView = (_: Translator, frame: Frame, data: BomsPageData) =>
  listScreen(_, frame, {
    title: _('manufacturing_backend.boms.title'),
    list: data.list,
    create: { label: _('manufacturing_backend.boms.create'), href: data.createHref },
    help: <BomListHelp lang={_.locale} />,
  })
