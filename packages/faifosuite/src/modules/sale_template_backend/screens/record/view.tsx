import {
  ActionGroup,
  AppSwitcherHelp,
  Button,
  FAIFO_GRID_NO_CHANGES,
  Field,
  FormGrid,
  Stack,
  Surface,
} from 'faifo-design'
import { createRecordPage, recordIsland } from '../../../../ui/client/record-runtime.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { RecordCloseTrigger, RecordFieldForm, RecordActionForm } from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { TemplateHelp } from '../help.tsx'
import type { Row, Data } from './shared.ts'
import { t, formId, kind } from './shared.ts'
import { fields } from './components/fields.ts'
import { templateGrid } from './components/line-grid.ts'

const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
export function postedTemplateLines(raw: string, saved: Row[]): Row[] {
  const draft = JSON.parse(raw) as {
    added: Array<{ id: string; values: Row }>
    updated: Array<{ id: string; values: Row }>
    removed: string[]
    order: string[] | null
  }
  const rows = new Map(saved.map((row) => [String(row.id), { ...row }]))
  for (const item of draft.updated ?? [])
    if (rows.has(item.id)) rows.set(item.id, { ...rows.get(item.id), ...item.values })
  for (const item of draft.added ?? []) rows.set(item.id, { ...item.values, id: item.id })
  for (const id of draft.removed ?? []) rows.delete(id)
  const order = [...(draft.order ?? []), ...rows.keys()]
  return [...new Set(order)]
    .filter((id) => rows.has(id))
    .map((id) => {
      const row = rows.get(id)!
      return { ...row, productUomQty: String(row.productUomQty ?? 0) }
    })
}
export const templateDefinition: RecordDefinition<Data> = {
  kind: 'sale.template',
  size: 'large',
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: (id) => `/admin/sales/templates/${encodeURIComponent(id)}/context?lang=${lang()}`,
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'create') : String(c.data.record.name)),
  pageActions: (c) => (
    <ActionGroup
      actions={[
        ...(!c.creating && c.data.lifecycle
          ? [
              <RecordActionForm kind={c.kind} command="lifecycle">
                <Button
                  type="submit"
                  label={t(c, c.data.record.active ? 'archive' : 'restore')}
                  disabled={c.busy || c.recordChanged}
                />
              </RecordActionForm>,
            ]
          : []),
        <TemplateHelp lang={c.data.lang} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} />
        </RecordCloseTrigger>,
        ...(c.data.save
          ? [<Button type="submit" form={formId} variant="primary" label={t(c, 'save')} disabled={c.busy} />]
          : []),
      ]}
    />
  ),
  body: (c) => (
    <RecordFieldForm
      id={formId}
      kind={c.kind}
      command="save"
      fields={[]}
      body={
        <Stack
          items={[
            <Surface
              title={t(c, 'information')}
              body={
                <FormGrid
                  columns={3}
                  items={fields(c).map((item) => Field({ ...item, layout: item.layout ?? 'inline' }))}
                />
              }
            />,
            <Surface
              title={t(c, 'lines')}
              body={recordIsland('backend.ket-grid', { id: 'sale-template-grid', config: templateGrid(c) })}
            />,
          ]}
        />
      }
      actions={[]}
    />
  ),
  commands: {
    lifecycle: {
      fn: 'sale_template.setTemplateActive',
      issueField: () => '',
      confirm: (c) => (c.data.record.active ? t(c, 'archiveConfirm') : null),
      input: (_form, c) => ({
        id: c.id,
        expectedRevision: Number(c.data.record.revision),
        active: !c.data.record.active,
      }),
      after: 'reload',
    },
    save: {
      fn: 'sale_template.saveTemplate',
      issueField: () => '',
      input: (form, c) => ({
        id: c.creating ? c.data.draftId : c.id,
        expectedRevision: Number(c.data.record.revision ?? 0),
        name: String(form.get('name') ?? ''),
        kind: kind(c),
        active: c.data.record.active !== false,
        teamIds: form.getAll('teamIds').map(String),
        lines: postedTemplateLines(String(form.get('lines') ?? FAIFO_GRID_NO_CHANGES), c.data.record.lines),
        ...(kind(c) === 'quotation'
          ? {
              validityDays: form.get('validityDays') ? Number(form.get('validityDays')) : null,
              notes: String(form.get('notes') ?? ''),
            }
          : {}),
      }),
      after: 'open',
    },
  },
}
export const templatePage = createRecordPage(templateDefinition, {
  path: (id) => `/admin/sales/templates/${encodeURIComponent(id)}`,
})
