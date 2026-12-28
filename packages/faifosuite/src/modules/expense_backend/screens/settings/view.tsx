import {
  ActionGroup,
  AppSwitcherHelp,
  Button,
  Field,
  FormGrid,
  FAIFO_GRID_NO_CHANGES,
  Notice,
  Stack,
  Surface,
} from 'faifo-design'
import { createRecordPage, recordIsland } from '../../../../ui/client/record-runtime.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { ExpenseHelp } from '../help.tsx'
import type { Row, SettingsData } from './shared.ts'
import { t, formId } from './shared.ts'
import { fields } from './components/fields.ts'
import { categoryGrid } from './components/category-grid.ts'

const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'

/** The categories as the grid left them: saved rows with their edits, new rows, removed rows gone. */
export function postedCategories(raw: string, saved: Row[]): Row[] {
  const draft = JSON.parse(raw) as {
    added?: Array<{ id: string; values: Row }>
    updated?: Array<{ id: string; values: Row }>
    removed?: string[]
    order?: string[] | null
  }
  const rows = new Map(saved.map((row) => [String(row.id), { ...row }]))
  for (const item of draft.updated ?? [])
    if (rows.has(item.id)) rows.set(item.id, { ...rows.get(item.id), ...item.values })
  for (const item of draft.added ?? []) rows.set(item.id, { ...item.values, id: item.id })
  for (const id of draft.removed ?? []) rows.delete(id)
  return [...new Set([...(draft.order ?? []), ...rows.keys()])]
    .filter((id) => rows.has(id))
    .map((id) => {
      const row = rows.get(id)!
      return { id, name: row.name ?? '', accountId: row.accountId ?? null, active: row.active !== false }
    })
}

export const expenseSettingsDefinition: RecordDefinition<SettingsData> = {
  kind: 'expense.settings',
  size: 'large',
  labels: () => USER_RECORD_LABELS[language()],
  context: { route: () => `/admin/sales/expense-settings/context?lang=${language()}`, query: ['company'] },
  title: (c) => t(c, 'settings'),
  pageActions: (c) => (
    <ActionGroup
      actions={[
        <ExpenseHelp lang={c.data.lang} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        ...(c.data.save
          ? [
              <Button
                type="submit"
                form={formId}
                variant="primary"
                label={t(c, 'saveSettings')}
                disabled={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  body: (c) => (
    <Stack
      items={[
        c.data.save ? null : <Notice tone="info" title={t(c, 'readOnly')} message="" />,
        c.fieldError('categories') ? (
          <Notice tone="danger" title={c.fieldError('categories')!} message="" />
        ) : null,
        <RecordFieldForm
          id={formId}
          kind={c.kind}
          command="save"
          fields={[]}
          body={
            <Stack
              items={[
                <Surface
                  title={t(c, 'settings')}
                  body={
                    <FormGrid
                      columns={3}
                      items={fields(c).map((item) => Field({ ...item, layout: 'inline' }))}
                    />
                  }
                />,
                <Surface
                  title={t(c, 'categories')}
                  body={recordIsland('backend.ket-grid', {
                    id: 'expense-categories-grid',
                    config: categoryGrid(c),
                  })}
                />,
              ]}
            />
          }
        />,
      ]}
    />
  ),
  commands: {
    save: {
      fn: 'expense.saveSettings',
      // A grid row's refusal names `categories.<n>.<field>`; the grid shows it above itself.
      issueField: (field) => (field.startsWith('categories.') ? 'categories' : field),
      refreshOnRefusal: true,
      input: (form, c) => ({
        expectedRevision: Number(c.data.settings.revision ?? 0),
        journalId: form.get('journalId') ? String(form.get('journalId')) : null,
        payableAccountId: form.get('payableAccountId') ? String(form.get('payableAccountId')) : null,
        advanceAccountId: form.get('advanceAccountId') ? String(form.get('advanceAccountId')) : null,
        categories: postedCategories(
          String(form.get('categories') ?? FAIFO_GRID_NO_CHANGES),
          c.data.categories,
        ),
      }),
      after: 'refresh',
    },
  },
}

export const expenseSettingsPage = createRecordPage(expenseSettingsDefinition, {
  path: () => '/admin/sales/expense-settings',
})
