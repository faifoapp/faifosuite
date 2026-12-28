import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { CardGrid, Metric } from 'faifo-design'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import type { PosLang } from '../../shared/fields.tsx'
import { PosHelp } from '../../shared/help.tsx'

export type PosOverviewData = {
  lang: PosLang
  metrics: Array<{ id: string; label: string; value: string; href?: string }>
}

export const overviewPageView = (_: Translator, frame: Frame, data: PosOverviewData): TemplateResult =>
  shell(
    _,
    _('pos_backend.dashboard.title'),
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={_('pos_backend.dashboard.title')}
        body={
          <CardGrid
            items={data.metrics}
            id={(item) => item.id}
            card={(item) => <Metric label={item.label} value={item.value} href={item.href} />}
          />
        }
      />
      <PosHelp guide="overview" lang={data.lang} />
    </>,
    { ...frame, topbar: false },
  )
