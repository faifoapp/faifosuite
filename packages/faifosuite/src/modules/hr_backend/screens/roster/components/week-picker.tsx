import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { RecordForm, Surface } from 'faifo-design'
import type { Choice } from '../../shared/request.ts'
import { ROSTER_PATH } from '../paths.ts'

export type WeekPickerProps = {
  branches: Choice[]
  branchId: string
  weekStart: string
  /** Language and company of the shown page, kept by the GET form. */
  scope: Record<string, string>
}

/** Which branch and week the page shows: a plain GET form the client router answers. */
export const WeekPicker = (props: WeekPickerProps & { translator: Translator }): TemplateResult => {
  const _ = props.translator
  return (
    <Surface
      body={
        <RecordForm
          id="hr-roster-picker"
          action={ROSTER_PATH}
          method="get"
          applyOnInput
          columns={3}
          hidden={props.scope}
          submitLabel={_('hr_backend.roster.show')}
          fields={[
            {
              id: 'hr-roster-branch',
              name: 'branchId',
              label: _('hr_backend.field.branchId'),
              type: 'select',
              required: true,
              value: props.branchId,
              options: [
                ...(props.branchId ? [] : [{ value: '', label: _('hr_backend.field.chooseBranch') }]),
                ...props.branches,
              ],
            },
            {
              id: 'hr-roster-week',
              name: 'week',
              label: _('hr_backend.field.week'),
              type: 'date',
              required: true,
              value: props.weekStart,
              help: _('hr_backend.roster.weekHelp'),
            },
          ]}
        />
      }
    />
  )
}
