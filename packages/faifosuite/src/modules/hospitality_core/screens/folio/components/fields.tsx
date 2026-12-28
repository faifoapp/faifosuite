// The fields, forms and buttons of the folio's dialogs.
import { Button } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import {
  RecordDialogTrigger,
  RecordFieldForm,
  recordIsland,
} from '../../../../../ui/client/record-runtime.tsx'
import { numberLocale } from '../../../../../ui/number-format.ts'
import { allowed, bill, label, tr, type Context } from '../context.ts'

export const field = (
  c: Context,
  name: string,
  title: string,
  extra: Partial<FieldProps> = {},
): FieldProps => ({
  id: `folio-${name}`,
  name,
  label: title,
  value: c.draft(name, ''),
  error: c.fieldError(name),
  ...extra,
})
/** An amount typed in the reader's own marks. Its range is the server's to check: a text field has none. */
export const amountEntry = (c: Context): Partial<FieldProps> => ({
  type: 'decimal',
  numberLocale: numberLocale(c.data.locale),
})
export const journalPicker = (c: Context) =>
  recordIsland('backend.relation-select', {
    id: 'folio-journal-picker',
    config: {
      name: 'journalId',
      ariaLabel: bill(c, 'journal'),
      value: c.draft('journalId', '') || null,
      options: [],
      labels: Object.fromEntries(
        [
          'choose',
          'search',
          'more',
          'noRecords',
          'loading',
          'loadError',
          'dialogTitle',
          'close',
          'select',
          'create',
          'edit',
          'cancel',
          'remove',
          'confirmRemove',
          'retry',
          'clear',
          'chosen',
        ].map((key) => [key, tr(c, `collection.lookup.${key}`)]),
      ),
      manager: {
        listFunction: 'hospitality_billing.lookupFolioJournals',
        listInput: { folioId: c.id },
        requestQuery: c.data.scope,
        searchInDropdown: true,
        limit: 20,
        resolveParam: 'id',
        idField: 'id',
        labelField: 'name',
      },
    },
  })
export const form = (c: Context, action: string, fields: FieldProps[]) => (
  <RecordFieldForm kind={c.kind} id={`folio-${action}-form`} fields={fields} />
)
export const submit = (c: Context, action: string) =>
  allowed(c, action) ? (
    <Button
      form={`folio-${action}-form`}
      type="submit"
      name="__command"
      value={action}
      label={label(c, action)}
      variant="primary"
      disabled={c.busy}
    />
  ) : null
export const trigger = (c: Context, action: string) =>
  allowed(c, action) ? (
    <RecordDialogTrigger dialog={action}>
      <Button label={label(c, action)} disabled={c.busy} />
    </RecordDialogTrigger>
  ) : null
