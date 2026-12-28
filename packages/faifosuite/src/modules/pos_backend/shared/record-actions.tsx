import { ActionGroup, AppSwitcherHelp, Button, LinkButton } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { RecordContext } from '../../../ui/client/record-runtime.tsx'
import { HELP } from '../../product_backend/screens/help-words.ts'
import type { PosLang } from './fields.tsx'

export type PosRecordData = { lang: PosLang; back: string; revision?: number }

/** Help and the way back, then the record's own commands with the primary one last. */
export const posPageActions = (c: RecordContext<PosRecordData>, own: readonly JSXChild[]) => (
  <ActionGroup
    actions={[
      <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
      // A plain link: the runtime still asks about a draft, and the client opens the list at its row.
      <LinkButton label={c.t('pos_backend.action.backToList')} href={c.data.back} variant="secondary" />,
      ...own,
    ]}
  />
)

/** A command that only names itself, submitted through the page's one field-less form. */
export const posCommandButton = (
  c: RecordContext<PosRecordData>,
  form: string,
  command: string,
  label: string,
  variant: 'primary' | 'secondary' | 'destructive' = 'secondary',
) => (
  <Button
    type="submit"
    form={form}
    name="__command"
    value={command}
    label={c.t(label)}
    variant={variant}
    disabled={c.busy}
  />
)
