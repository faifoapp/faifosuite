// What a salesperson keeps in view while working the record: the next step, the customer, who owns it.
import { DescriptionList, LinkButton, RecordRail, ResourceList, Stack, Text } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { mergeTargets } from '../../dialogs/merge.tsx'
import { dueText } from '../../shared/due.tsx'
import type { Kit } from '../../shared/kit.tsx'
import type { CaseDetail, CaseKind, Terminal } from '../../shared/types.ts'
import { openActivities } from './activity-tab.tsx'

const link = (k: Kit, label: string, extra: Record<string, string>) =>
  LinkButton({ label, href: k.here(extra), variant: 'tertiary', size: 'compact' })

type OtherCase = { id: string; name: string; kind: CaseKind; terminal: Terminal; stageId: string }
const caseList = (k: Kit, label: string, rows: OtherCase[]): JSXChild =>
  ResourceList<OtherCase>({
    label,
    rows,
    id: (row) => row.id,
    href: (row) => k.href('lead-detail', { id: row.id, returnTo: k.query.get('returnTo') }),
    primary: (row) => row.name,
    secondary: (row) =>
      `${k.words.kind[row.kind]} · ${row.terminal === 'open' ? k.stageName(row.stageId) : k.words.terminal[row.terminal]}`,
  })

const nextStep = (k: Kit, detail: CaseDetail) => {
  const { t, words } = k,
    next = openActivities(detail)[0]
  if (detail.record.terminal !== 'open') return null
  const action = next
    ? link(k, t('Hoàn tất', 'Complete'), { dialog: 'activity-complete', activity: next.id })
    : link(k, t('Lên lịch', 'Schedule'), { dialog: 'activity' })
  return {
    id: 'next',
    title: t('Bước tiếp theo', 'Next step'),
    body: next
      ? Stack({
          gap: 'compact',
          items: [
            k.lines(next.title, `${words.activityType[next.type] ?? next.type} · ${k.owner(next.owner)}`),
            dueText(k, next.dueAt, 'bodySm'),
          ],
        })
      : Text({ children: t('Chưa có bước tiếp theo', 'No next step'), variant: 'bodySm', tone: 'warning' }),
    ...(detail.editable ? { actions: action } : {}),
  }
}

const customer = (k: Kit, { record, partner }: CaseDetail) => {
  const { t } = k
  return {
    id: 'customer',
    title: t('Khách hàng', 'Customer'),
    body: DescriptionList({
      label: t('Khách hàng', 'Customer'),
      columns: 1,
      items: [
        { id: 'name', label: t('Tên', 'Name'), value: partner?.name ?? record.partner },
        {
          id: 'contact',
          label: t('Liên hệ', 'Contact'),
          value: record.contact || partner?.contactName || '—',
        },
        { id: 'phone', label: t('Điện thoại', 'Phone'), value: k.phoneLink(record.phone || partner?.phone) },
        { id: 'email', label: 'Email', value: record.email || partner?.email || '—' },
      ],
    }),
  }
}

const ownership = (k: Kit, { record, assignment, editable }: CaseDetail) => {
  const { t } = k,
    title = t('Phụ trách & phân công', 'Ownership')
  return {
    id: 'assignment',
    title,
    body: DescriptionList({
      label: title,
      columns: 1,
      items: [
        { id: 'owner', label: t('Người phụ trách', 'Owner'), value: k.owner(record.assignee) },
        { id: 'team', label: t('Đội', 'Team'), value: k.teamName(record.teamId) || '—' },
        {
          id: 'rule',
          label: t('Quy tắc sẽ áp dụng', 'Rule that would apply'),
          value: assignment ? `${assignment.rule} → ${k.owner(assignment.owner)}` : '—',
        },
      ],
    }),
    ...(editable && k.model.can.admin
      ? { actions: link(k, t('Phân công', 'Assign'), { dialog: 'assign' }) }
      : {}),
  }
}

const score = (k: Kit, detail: CaseDetail) => ({
  id: 'score',
  title: `${k.t('Điểm', 'Score')} · ${detail.record.score}`,
  body: detail.score.length
    ? DescriptionList({
        label: k.t('Quy tắc chấm điểm', 'Scoring rules'),
        columns: 1,
        items: detail.score.map((rule, index) => ({
          id: String(index),
          label: rule.name,
          value: rule.matched ? `+${rule.points}` : k.t('Không khớp', 'No match'),
        })),
      })
    : k.muted(k.t('Chưa có quy tắc chấm điểm.', 'No scoring rules yet.')),
})

const duplicates = (k: Kit, detail: CaseDetail) => {
  const { t } = k,
    title = t('Có thể trùng', 'Possible duplicates')
  if (!detail.duplicates.length) return null
  return {
    id: 'duplicates',
    title,
    body: Stack({
      gap: 'compact',
      items: [
        k.muted(
          t(
            'Giữ các nhu cầu độc lập; chỉ gộp khi cùng khách, cùng nhu cầu và cả hai còn mở.',
            'Keep independent needs. Merge only the same customer and need while both are open.',
          ),
        ),
        caseList(k, title, detail.duplicates.slice(0, 4)),
      ],
    }),
    ...(detail.editable && k.model.can.admin && mergeTargets(detail).length
      ? { actions: link(k, t('Xem tác động gộp', 'Review merge'), { dialog: 'merge' }) }
      : {}),
  }
}

const otherNeeds = (k: Kit, { related }: CaseDetail) => {
  const title = k.t('Nhu cầu khác của khách', 'Other needs of this customer')
  return related.length
    ? {
        id: 'related',
        title: `${title} · ${related.length}`,
        body: caseList(k, title, related.slice(0, 5)),
      }
    : null
}

export const caseRail = (k: Kit, detail: CaseDetail): JSXChild =>
  RecordRail({
    label: k.t('Bối cảnh hồ sơ', 'Record context'),
    sections: k.present<Parameters<typeof RecordRail>[0]['sections'][number]>([
      nextStep(k, detail),
      customer(k, detail),
      otherNeeds(k, detail),
      ownership(k, detail),
      score(k, detail),
      duplicates(k, detail),
    ]),
  })
