import type { Row } from '@faifoapp/ketjs'
import { FaifoTable, Grid, Metric, Section, Stack, Surface } from 'faifo-design'
import { amount, records, say, textValue } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { tableLabels } from '../../../import/parts.tsx'

const Breakdown = ({ vm, rows, label }: { vm: ScreenModel; rows: Row[]; label: string }) => {
  const figure = (key: string, title: string) => ({
    key,
    label: title,
    cell: (row: Row) => amount(vm.lang, row[key]),
    kind: 'number' as const,
    align: 'end' as const,
  })
  return (
    <FaifoTable
      rows={rows}
      id={(row) => String(row.id)}
      responsive="stack"
      labels={tableLabels(
        vm,
        say(vm, 'Chưa có số liệu', 'No figures yet'),
        say(
          vm,
          'Số liệu xuất hiện khi lô có hồ sơ được tạo hoặc ghi thêm.',
          'Figures appear once the batch has created or added to records.',
        ),
      )}
      columns={[
        { key: 'name', label, cell: (row: Row) => textValue(row.name), priority: 'primary' as const },
        figure('total', say(vm, 'Hồ sơ', 'Records')),
        figure('contacted', say(vm, 'Đã liên hệ', 'Contacted')),
        figure('won', say(vm, 'Thắng', 'Won')),
        { ...figure('wonValue', say(vm, 'Giá trị thắng', 'Won value')), kind: 'currency' as const },
      ]}
    />
  )
}

export const BatchPerformance = ({ vm, performance }: { vm: ScreenModel; performance: Row }) => (
  <Stack
    items={[
      <Grid
        columns={3}
        mobileColumns={2}
        items={[
          <Metric
            label={say(vm, 'Hồ sơ đã liên hệ', 'Contacted records')}
            value={amount(vm.lang, performance.contacted)}
          />,
          <Metric label={say(vm, 'Hồ sơ thắng', 'Won records')} value={amount(vm.lang, performance.won)} />,
          <Metric
            label={say(vm, 'Giá trị hồ sơ thắng', 'Won record value')}
            value={amount(vm.lang, performance.wonValue)}
          />,
        ]}
      />,
      <Surface
        body={
          <Stack
            divided
            items={[
              <Section
                title={say(vm, 'Theo người phụ trách', 'By assignee')}
                body={
                  <Breakdown
                    vm={vm}
                    rows={records(performance.byOwner).map((row) => ({
                      ...row,
                      name: row.id !== 'unassigned' ? row.name : say(vm, 'Chưa phân công', 'Unassigned'),
                    }))}
                    label={say(vm, 'Phụ trách', 'Assignee')}
                  />
                }
              />,
              <Section
                title={say(vm, 'Theo nhãn', 'By tag')}
                body={<Breakdown vm={vm} rows={records(performance.byTag)} label={say(vm, 'Nhãn', 'Tag')} />}
              />,
            ]}
          />
        }
      />,
    ]}
  />
)
