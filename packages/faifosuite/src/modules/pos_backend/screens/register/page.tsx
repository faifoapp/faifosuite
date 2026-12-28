import { ActionGroup, AppSwitcherHelp, LinkButton, WorkspacePage } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import type { Frame } from '../../../../ui/page-kit.ts'
import { recordPanelLoading } from '../../../../ui/record-islands.tsx'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { posIslandHost, posRecordShell, type PosRecordPageData } from '../../shared/record-screen.tsx'

/** The register: a selling workspace of its own around the panel that starts and reopens orders. */
export const registerPageView = (
  _: Translator,
  frame: Frame,
  data: PosRecordPageData,
  body?: JSXChild,
): TemplateResult =>
  posRecordShell(_, frame, {
    title: data.props.title,
    guide: data.guide,
    lang: data.lang,
    body: (
      <WorkspacePage
        variant="operational"
        title={data.props.title}
        actions={
          <ActionGroup
            actions={[
              <AppSwitcherHelp label={HELP[data.lang].trigger} />,
              <LinkButton
                label={_('pos_backend.action.openShift')}
                href={data.props.back ?? ''}
                variant="secondary"
              />,
            ]}
          />
        }
        body={
          body ??
          posIslandHost(data.island, data.props, (props) => ({ view: () => recordPanelLoading(props) }))
        }
      />
    ),
  })
