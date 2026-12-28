import type { Translator } from '@faifoapp/ketjs'
import { LinkButton, Stack, Surface } from 'faifo-design'
import { each } from '@faifoapp/ketjs-view'
import { WorkspacePage, shell, type Frame } from '../../../../ui/index.ts'

export function printSelectionScreen(
  _: Translator,
  frame: Frame,
  back: string,
  reports: readonly { name: string; href: string }[],
) {
  const title = _('sale_backend.order.printSelection')
  return shell(
    _,
    title,
    <WorkspacePage
      variant="operational"
      frame={frame}
      title={title}
      actions={<LinkButton href={back} label={_('sale_backend.action.back')} />}
      body={
        <Surface
          body={
            <Stack
              divided
              items={[
                each(
                  reports,
                  (report) => report.href,
                  (report) => <LinkButton href={report.href} label={report.name} />,
                ),
              ]}
            />
          }
        />
      }
    />,
    { ...frame, chrome: null, topbar: false },
  )
}
