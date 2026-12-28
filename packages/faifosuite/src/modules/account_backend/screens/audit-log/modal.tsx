// One audit event over the log, read only: nothing here changes, so closing never asks.
import type { JSXChild } from '@faifoapp/ketjs-view'
import { Button, DescriptionList, Link, RecordActions, Section, Stack } from 'faifo-design'
import { RecordCloseTrigger } from '../../../../ui/client/record-form.tsx'
import { createRecordModal } from '../../../../ui/client/record-runtime.tsx'
import { dataTable } from '../../../../ui/page-kit.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { AUDIT_EVENT_KIND, AUDIT_LOG_PATH } from './paths.ts'

type Fact = { id: string; label: string; value: string; href?: string | null }

export type AuditEventData = {
  title: string
  action: string
  facts: Fact[]
  /** The fields an edit changed, already read the way the screen shows them. */
  changes: Array<{ id: string; label: string; before: string; after: string }>
  details: Fact[]
}

const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')

const shown = ({ id, label, value, href }: Fact) => ({
  id,
  label,
  value: (href ? <Link href={href} label={value} /> : value) as JSXChild,
})

export const auditEventModal = createRecordModal<AuditEventData>({
  kind: AUDIT_EVENT_KIND,
  size: 'large',
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: (id) => `${AUDIT_LOG_PATH}/${encodeURIComponent(id)}/context?lang=${lang()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.data.title,
  body: (c) => {
    const { facts, changes, details } = c.data
    const t = (key: string) => c.t(`account_backend.audit.${key}`)
    return (
      <Stack
        items={[
          <DescriptionList items={facts.map(shown)} columns={2} />,
          changes.length ? (
            <Section
              title={t('changes')}
              body={dataTable(c.t as Parameters<typeof dataTable>[0], {
                rows: changes,
                id: (row) => row.id,
                columns: [
                  { key: 'field', label: t('field'), priority: 'primary', cell: (row) => row.label },
                  { key: 'before', label: t('before'), cell: (row) => row.before },
                  { key: 'after', label: t('after'), cell: (row) => row.after },
                ],
              })}
            />
          ) : null,
          // An edit's changes are its details; "no further details" would only repeat that.
          changes.length && !details.length ? null : (
            <Section
              title={t('details')}
              body={
                details.length ? <DescriptionList items={details.map(shown)} columns={1} /> : t('noDetails')
              }
            />
          ),
        ]}
      />
    )
  },
  actions: (c) => (
    <RecordActions
      actions={[
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
      ]}
    />
  ),
})
