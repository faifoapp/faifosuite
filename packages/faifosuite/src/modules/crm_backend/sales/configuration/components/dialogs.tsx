// Adding or changing one team, stage, reason, tag or rule.
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { FieldSpec, Kit } from '../../shared/kit.tsx'
import { missingSheet, sheet } from '../../shared/sheet.tsx'
import type { SettingsGroup, SettingsGroups } from '../../shared/types.ts'
import { groupForms, quotePolicyForm } from '../form.ts'

type Row<G extends SettingsGroup> = SettingsGroups[G][number] | undefined
type Fields = { [G in SettingsGroup]: (k: Kit, row: Row<G>) => FieldSpec[] }

const numeric = (k: Kit, name: string, label: string, value: unknown, extra: Partial<FieldSpec> = {}) =>
  k.field(name, label, String(value ?? ''), { type: 'number', ...extra })

const groupFields: Fields = {
  teams: (k, row) => [
    k.field('code', k.t('Mã', 'Code'), row?.code ?? '', { required: true }),
    k.choose('leaderUserId', k.t('Trưởng nhóm', 'Leader'), row?.leaderUserId ?? '', k.model.people),
    k.choose(
      'assignmentMode',
      k.t('Cách phân công', 'Assignment'),
      row?.assignmentMode ?? 'manual',
      Object.entries(k.words.assignmentMode).map(([id, name]) => ({ id, name })),
    ),
  ],
  stages: (k, row) => {
    const { t, words, model } = k
    return [
      k.field('code', t('Mã', 'Code'), row?.code ?? '', { required: true }),
      numeric(k, 'sequence', t('Thứ tự', 'Sequence'), row?.sequence ?? 10),
      numeric(k, 'probability', t('Xác suất mặc định (%)', 'Default probability (%)'), row?.probability, {
        min: 0,
        max: 100,
      }),
      numeric(
        k,
        'staleDays',
        t('Cảnh báo đứng yên sau (ngày)', 'Idle warning after (days)'),
        row?.staleDays || '',
        { min: 0 },
      ),
      k.choose(
        'terminalState',
        t('Loại giai đoạn', 'Stage type'),
        row?.terminalState ?? 'open',
        ['open', 'won', 'lost'].map((id) => ({ id, name: words.terminal[id]! })),
      ),
      k.choose(
        'allowedKinds',
        t('Nhận loại hồ sơ', 'Accepts'),
        row?.allowedKinds.length === 1 ? row.allowedKinds[0]! : 'both',
        [
          { id: 'lead', name: t('Chỉ lead', 'Leads only') },
          { id: 'both', name: t('Lead & cơ hội', 'Leads & opportunities') },
          { id: 'opportunity', name: t('Chỉ cơ hội', 'Opportunities only') },
        ],
      ),
      k.choose('teamId', t('Giới hạn đội', 'Team restriction'), row?.teamId ?? '', [
        { id: '', name: t('Mọi đội', 'Any team') },
        ...model.teams,
      ]),
      k.check('fold', t('Thu gọn trên pipeline', 'Folded on the pipeline'), row?.fold ?? false),
    ]
  },
  lostReasons: (k, row) => [
    numeric(k, 'sequence', k.t('Thứ tự', 'Sequence'), row?.sequence ?? 10),
    k.check('requiresNote', k.t('Bắt buộc ghi chú', 'Requires a note'), row?.requiresNote ?? false),
  ],
  tags: () => [],
  scoreRules: (k, row) => {
    const { t } = k
    return [
      k.choose('field', t('Trường', 'Field'), row?.field ?? 'email', [
        { id: 'email', name: 'Email' },
        { id: 'utmSource', name: t('Nguồn', 'Source') },
        { id: 'expectedRevenue', name: t('Doanh thu dự kiến', 'Expected revenue') },
      ]),
      k.choose('operator', t('Điều kiện', 'Condition'), row?.operator ?? 'present', [
        { id: 'present', name: t('Có giá trị', 'Is present') },
        { id: 'eq', name: t('Bằng', 'Equals') },
        { id: 'contains', name: t('Chứa', 'Contains') },
        { id: 'gte', name: t('Lớn hơn hoặc bằng', 'At least') },
      ]),
      k.field('value', t('Giá trị so sánh', 'Compared value'), row?.value ?? ''),
      numeric(k, 'points', t('Điểm', 'Points'), row?.points ?? 0),
    ]
  },
  assignmentRules: (k, row) => {
    const { t, model } = k
    return [
      numeric(k, 'priority', t('Ưu tiên', 'Priority'), row?.priority ?? 10, {
        help: t('Số nhỏ được xét trước.', 'Lower numbers are evaluated first.'),
      }),
      k.choose('teamId', t('Giao cho đội', 'Team'), row?.teamId ?? model.teams[0]?.id ?? '', model.teams),
      k.field('utmSource', t('Khi nguồn là', 'When the source is'), row?.utmSource ?? ''),
      numeric(k, 'minimumScore', t('Điểm tối thiểu', 'Minimum score'), row?.minimumScore),
      k.choose('assigneeUserId', t('Người nhận', 'Recipient'), row?.assigneeUserId ?? '', [
        { id: '', name: t('Theo cách phân công của đội', "By the team's assignment") },
        ...model.people,
      ]),
    ]
  },
}

const nouns = (k: Kit): Record<SettingsGroup, string> => ({
  teams: k.t('đội', 'team'),
  assignmentRules: k.t('quy tắc phân công', 'assignment rule'),
  stages: k.t('giai đoạn', 'stage'),
  lostReasons: k.t('lý do thất bại', 'loss reason'),
  tags: k.t('nhãn', 'tag'),
  scoreRules: k.t('quy tắc chấm điểm', 'scoring rule'),
})

const groupDialog = <G extends SettingsGroup>(k: Kit, group: G, closeHref: string): JSXChild => {
  const { t, query } = k,
    rows = k.model.settings!.groups[group] as SettingsGroups[G][number][],
    id = query.get('configId'),
    row = rows.find((one) => one.id === id),
    noun = nouns(k)[group]
  if (id && !row)
    return missingSheet(
      k,
      closeHref,
      t('Mục không còn tồn tại', 'This item is gone'),
      t('Mục có thể đã bị xoá hoặc ngoài phạm vi xem.', 'It was removed or is outside your scope.'),
    )
  return sheet(k, {
    title: row ? t(`Sửa ${noun}`, `Edit ${noun}`) : t(`Thêm ${noun}`, `Add ${noun}`),
    ...(row ? { description: row.name } : {}),
    // A tag is only its name and whether it is in use.
    ...(group === 'tags' ? { size: 'small' as const } : {}),
    closeHref,
    body: k.form({
      form: groupForms[group],
      ...(group === 'tags' ? { columns: 1 as const } : {}),
      label: t('Lưu', 'Save'),
      about: `${group}-${row?.id ?? 'new'}`,
      hidden: { group, configId: row?.id ?? '', configVersion: row?.version ?? 1 },
      cancelHref: closeHref,
      fields: [
        k.field('name', t('Tên', 'Name'), row?.name ?? '', { required: true }),
        ...(groupFields[group] as (k: Kit, row: Row<G>) => FieldSpec[])(k, row),
        k.check('active', t('Đang dùng', 'In use'), row?.active ?? true),
      ],
    }),
  })
}

const policyDialog = (k: Kit, closeHref: string): JSXChild => {
  const { t, words } = k,
    policy = k.model.settings?.quotationPolicy
  if (!policy) return null
  return sheet(k, {
    title: t('Báo giá từ Bán hàng', 'Quotes from Sales'),
    size: 'small',
    closeHref,
    body: k.form({
      form: quotePolicyForm,
      label: t('Lưu', 'Save'),
      hidden: { configVersion: policy.version },
      cancelHref: closeHref,
      fields: [
        k.choose(
          'saleQuotations',
          t('Cơ hội giữ', 'An opportunity holds'),
          policy.saleQuotations,
          ['off', 'attach'].map((id) => ({ id, name: words.quotePolicy[id]! })),
          {
            span: 'full',
            help: t(
              'Cho gắn: người bán gắn báo giá của cùng khách lập ở Bán hàng vào cơ hội; doanh thu tính theo cơ hội đó.',
              "Attach: a salesperson attaches the customer's quotes from Sales to the opportunity; their revenue counts there.",
            ),
          },
        ),
      ],
    }),
  })
}

/** The dialogs of configuration; a team's page opens the ones about its team and rules. */
export const configurationDialog = (k: Kit): JSXChild => {
  if (!k.model.can.admin) return null
  const closeHref = k.here(),
    group = k.query.get('group')
  if (k.query.get('dialog') === 'quote-policy') return policyDialog(k, closeHref)
  if (k.query.get('dialog') !== 'config' || !group || !Object.hasOwn(groupForms, group)) return null
  return k.model.settings ? groupDialog(k, group as SettingsGroup, closeHref) : null
}
