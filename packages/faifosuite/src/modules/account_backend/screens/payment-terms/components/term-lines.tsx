// A payment term's milestones under its form, and the dialog that adds or corrects one.
import { Button, DataTable, RecordActions, Section } from 'faifo-design'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { RecordDialog } from '../../../../../ui/client/record-runtime.tsx'
import {
  recordDialogHref,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../../ui/client/record-form.tsx'
import {
  configurationField,
  type ConfigurationContext,
  type ConfigurationData,
  type ConfigurationField,
} from '../../../components/configuration-modal.tsx'

const FORM = 'account-term-line-form'
const t = (c: ConfigurationContext, key: string) => c.t(`account_backend.${key}`)

export const TermLines = ({ c }: { c: ConfigurationContext }): TemplateResult => (
  <Section
    title={t(c, 'term.milestones.title')}
    description={c.data.lines?.length ? null : t(c, 'term.milestones.emptyHint')}
    actions={
      c.data.edit ? (
        <RecordDialogTrigger dialog="line">
          <Button label={t(c, 'action.addTermLine')} variant="secondary" />
        </RecordDialogTrigger>
      ) : null
    }
    body={
      c.data.lines?.length ? (
        <DataTable
          rows={c.data.lines}
          label={t(c, 'term.milestones.title')}
          id={(line) => line.id}
          rowHref={c.data.edit ? (line) => recordDialogHref(c, 'line', line.id) : undefined}
          columns={[
            {
              key: 'value',
              label: t(c, 'field.termValue'),
              priority: 'primary',
              cell: (line) => line.cells.value,
            },
            { key: 'delay', label: t(c, 'field.delayType'), cell: (line) => line.cells.delay },
            {
              key: 'days',
              label: t(c, 'field.nbDays'),
              align: 'end',
              kind: 'number',
              cell: (line) => line.cells.days,
            },
            {
              key: 'dayOfMonth',
              label: t(c, 'field.daysNextMonth'),
              align: 'end',
              kind: 'number',
              cell: (line) => line.cells.dayOfMonth,
            },
          ]}
        />
      ) : null
    }
  />
)

const FIELDS: readonly ConfigurationField[] = [
  { name: 'value', type: 'select', label: 'field.termValue', required: true },
  { name: 'valueAmount', type: 'decimal', required: true },
  { name: 'delayType', type: 'select', required: true },
  { name: 'nbDays', type: 'number', required: true },
  { name: 'daysNextMonth', type: 'number', help: 'field.daysNextMonthHint' },
  { name: 'sequence', type: 'number', required: true },
]

const NEW_LINE = {
  value: 'percent',
  valueAmount: '100',
  delayType: 'days_after',
  nbDays: '0',
  daysNextMonth: '',
  sequence: '10',
}

export const lineDialog: RecordDialog<ConfigurationData> = {
  title: (c) => t(c, c.dialog?.params.id ? 'term.line.edit.title' : 'term.line.create.title'),
  description: (c) => String(c.data.record.name),
  view: (c) => {
    const line = c.data.lines?.find((row) => row.id === c.dialog?.params.id)
    return (
      <RecordFieldForm
        kind={c.kind}
        id={FORM}
        command="line"
        noValidate
        columns={1}
        fields={FIELDS.map((field) => configurationField(c, FORM, field, line?.values ?? NEW_LINE))}
      />
    )
  },
  actions: (c) => (
    <RecordActions
      actions={[
        <Button type="submit" form={FORM} label={t(c, 'action.save')} variant="primary" loading={c.busy} />,
      ]}
    />
  ),
}
