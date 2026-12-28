import type { Row } from '@faifoapp/ketjs'
import { DescriptionList, FaifoTable, LinkButton, Notice, Section, Stack, Surface, Text } from 'faifo-design'
import { NativeLinks } from '../../../../../ui/client/island-markup.tsx'
import { defaultImportRules } from '../../../../crm/import-contract.ts'
import type { ImportRules } from '../../../../crm/import-contract.ts'
import {
  amount,
  batchPath,
  currentHref,
  href,
  issueText,
  personName,
  readObject,
  records,
  ruleLabel,
  say,
  textValue,
} from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { Outcomes, Pager, Status, tableLabels } from '../../../import/parts.tsx'

const NewLabels = ({ vm, names }: { vm: ScreenModel; names: string[] }) => (
  <Notice
    tone="info"
    title={say(vm, 'Nhãn chưa có trong danh mục', 'New catalogue values')}
    message={
      (vm.options.permissions.createTags
        ? say(
            vm,
            'Các nhãn này sẽ được tạo khi bắt đầu nhập: ',
            'These tags will be created when importing: ',
          )
        : say(
            vm,
            'Các giá trị này sẽ bỏ qua vì bạn không có quyền tạo nhãn: ',
            'These values will be ignored because you cannot create tags: ',
          )) + names.join(', ')
    }
  />
)

/** Step 4: the planned outcome of every row. Nothing is written before the start. */
export const ReviewStep = ({ vm, batch, preview }: { vm: ScreenModel; batch: Row; preview: Row }) => {
  const rules = readObject<ImportRules>(batch.rules, defaultImportRules())
  const missing = [
    ...readObject<string[]>(preview.missingTags, []),
    ...readObject<string[]>(preview.missingLabels, []),
  ]
  const shares = Object.entries(readObject<Record<string, number>>(preview.distribution, {}))
  return (
    <Stack
      items={[
        <Outcomes
          vm={vm}
          counts={readObject<Record<string, number>>(preview.counts, {})}
          hrefOf={(outcome) => currentHref(vm, { outcome, offset: '' })}
        />,
        missing.length ? <NewLabels vm={vm} names={missing} /> : null,
        <Surface
          body={
            <Stack
              divided
              items={[
                <Section
                  title={say(vm, 'Thiết lập đã chọn', 'Selected settings')}
                  body={
                    <DescriptionList
                      label={say(vm, 'Thiết lập đã chọn', 'Selected settings')}
                      columns="auto"
                      items={[
                        {
                          id: 'kind',
                          label: say(vm, 'Loại hồ sơ', 'Type'),
                          value: rules.kind === 'lead' ? 'Lead' : say(vm, 'Cơ hội', 'Opportunity'),
                        },
                        { id: 'source', label: ruleLabel(vm, 'source'), value: rules.source || '—' },
                        { id: 'campaign', label: ruleLabel(vm, 'campaign'), value: rules.campaign || '—' },
                        {
                          id: 'tags',
                          label: say(vm, 'Nhãn cả lô', 'Batch tags'),
                          value: rules.tags.join(', ') || '—',
                        },
                      ]}
                    />
                  }
                />,
                <Section
                  title={say(vm, 'Chia việc dự kiến', 'Planned assignment')}
                  body={
                    <FaifoTable
                      rows={shares.map(([id, count]) => ({ id, count }))}
                      id={(row) => row.id || 'unassigned'}
                      labels={tableLabels(
                        vm,
                        say(vm, 'Chưa có hồ sơ nào được chia', 'No records to assign'),
                        say(
                          vm,
                          'Các dòng hợp lệ sẽ được chia theo quy tắc đã chọn.',
                          'Valid rows are assigned by the chosen rule.',
                        ),
                      )}
                      columns={[
                        {
                          key: 'owner',
                          label: say(vm, 'Người phụ trách', 'Assignee'),
                          cell: (row) => personName(vm, row.id),
                        },
                        {
                          key: 'count',
                          label: say(vm, 'Số hồ sơ', 'Records'),
                          cell: (row) => amount(vm.lang, row.count),
                          kind: 'number',
                          align: 'end',
                        },
                      ]}
                    />
                  }
                />,
                <Section
                  title={say(vm, 'Kiểm tra từng dòng', 'Review rows')}
                  description={say(
                    vm,
                    'Dòng lỗi sẽ không được nhập. Kết quả được đối chiếu lại khi chạy; bạn có thể rời trang sau khi bắt đầu.',
                    'Invalid rows will not be imported. Matches are checked again when running; you can leave after starting.',
                  )}
                  actions={
                    vm.options.permissions.export ? (
                      <NativeLinks>
                        <LinkButton
                          label={say(vm, 'Tải các dòng lỗi', 'Download invalid rows')}
                          href={href(vm, `${batchPath(batch.id)}/export`, { errorsOnly: '1' })}
                        />
                      </NativeLinks>
                    ) : undefined
                  }
                  body={
                    <Stack
                      items={[
                        <FaifoTable
                          rows={records(preview.rows)}
                          id={(row) => String(row.rowNumber)}
                          responsive="stack"
                          labels={tableLabels(vm)}
                          columns={[
                            {
                              key: 'row',
                              label: '#',
                              cell: (row) => String(row.rowNumber),
                              kind: 'number',
                              align: 'end',
                              width: 'narrow',
                            },
                            {
                              key: 'name',
                              label: say(vm, 'Họ tên', 'Name'),
                              cell: (row) => textValue(readObject<Row>(row.normalized, {}).name) || '—',
                              priority: 'primary',
                            },
                            {
                              key: 'phone',
                              label: say(vm, 'Điện thoại', 'Phone'),
                              cell: (row) => textValue(readObject<Row>(row.normalized, {}).phone) || '—',
                            },
                            {
                              key: 'result',
                              label: say(vm, 'Kết quả', 'Outcome'),
                              cell: (row) => <Status vm={vm} value={row.outcome} />,
                            },
                            {
                              key: 'issue',
                              label: say(vm, 'Cần chú ý', 'Issue'),
                              cell: (row) => (row.issue ? issueText(vm, row.issue) : '—'),
                            },
                          ]}
                        />,
                        <Pager
                          vm={vm}
                          total={Number(preview.filtered || 0)}
                          offset={Number(vm.query.offset || 0)}
                        />,
                        vm.query.outcome ? (
                          <Text tone="muted">
                            {say(vm, 'Đang lọc theo kết quả. ', 'Filtered by outcome. ')}
                            <LinkButton
                              label={say(vm, 'Xem mọi dòng', 'View all rows')}
                              href={currentHref(vm, { outcome: '', offset: '' })}
                              variant="tertiary"
                            />
                          </Text>
                        ) : null,
                      ].filter(Boolean)}
                    />
                  }
                />,
              ]}
            />
          }
        />,
      ].filter(Boolean)}
    />
  )
}
