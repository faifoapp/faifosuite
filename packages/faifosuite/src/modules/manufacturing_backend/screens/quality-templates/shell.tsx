import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { QualityTemplateListHelp } from './help.tsx'

export type QualityTemplatesPageData = { list: RowListProps; createHref: string | null }

export const qualityTemplatesPageView = (_: Translator, frame: Frame, data: QualityTemplatesPageData) =>
  listScreen(_, frame, {
    title: _('manufacturing_backend.qualityTemplates.title'),
    list: data.list,
    create: { label: _('manufacturing_backend.qualityTemplates.create'), href: data.createHref },
    help: <QualityTemplateListHelp lang={_.locale} />,
  })
