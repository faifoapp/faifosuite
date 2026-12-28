import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  actionGroup as actions,
  linkButton,
  Notice,
  RecordPage,
  shell,
  type Frame,
} from '../../../../ui/page-kit.ts'
import { helpFrame, loyaltyHelp, type LoyaltyGuide } from '../help.tsx'
import { trailFrame } from '../page-frame.tsx'
import { t } from './fields.ts'

export const PROGRAMS_PATH = '/admin/loyalty/programs'

export const actionGroup = (items: TemplateResult[]) => actions({ actions: items })
export const navigate = (_: Translator, href: string, key: string, primary = false) =>
  linkButton({ label: t(_, key), href, variant: primary ? 'primary' : 'secondary' })
export const note = (_: Translator, key: string) => <Notice title={t(_, key)} message="" tone="info" />

/** The page of a program, new or saved, with its guide. */
export const programRecord = (
  _: Translator,
  frame: Frame,
  title: string,
  help: LoyaltyGuide,
  body: TemplateResult,
  header: { status?: TemplateResult; actions?: TemplateResult } = {},
) =>
  shell(
    _,
    title,
    <>
      <RecordPage
        variant="operational"
        frame={trailFrame(frame)}
        title={title}
        body={body}
        status={header.status}
        actions={header.actions}
      />
      {loyaltyHelp(_, help)}
    </>,
    { ...helpFrame(_, frame), chrome: null, topbar: false },
  )
