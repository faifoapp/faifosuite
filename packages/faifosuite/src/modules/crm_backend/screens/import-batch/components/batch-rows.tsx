import type { Row } from '@faifoapp/ketjs'
import {
  ActionGroup,
  DescriptionList,
  FaifoTable,
  LinkButton,
  ListChrome,
  Menu,
  ModalSheet,
  Section,
  Stack,
  Surface,
  Text,
} from 'faifo-design'
import { NativeLinks } from '../../../../../ui/client/island-markup.tsx'
import {
  OUTCOMES,
  batchPath,
  casePath,
  currentHref,
  href,
  issueText,
  personName,
  readObject,
  ruleLabel,
  say,
  statusText,
  textValue,
  timeText,
} from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { Pager, RawTable, Status, tableLabels } from '../../../import/parts.tsx'
import type { BatchPage } from '../page.tsx'

/** One filter over the rows, kept in the page's address. */
const RowFilter = ({
  vm,
  param,
  label,
  options,
}: {
  vm: ScreenModel
  param: 'outcome' | 'assigneeUserId'
  label: string
  options: Array<{ value: string; label: string }>
}) => {
  const chosen = vm.query[param] ?? ''
  const at = (value: string) => currentHref(vm, { [param]: value, offset: '', row: '' })
  return (
    <Menu
      id={`crm-import-rows-${param}`}
      label={label}
      selectionMode="single"
      trigger={
        <Text>
          {label}
          {chosen ? `: ${options.find((option) => option.value === chosen)?.label ?? chosen}` : ''}
        </Text>
      }
      items={[{ value: '', label: say(vm, 'Tất cả', 'All') }, ...options].map((option) => ({
        id: option.value || 'all',
        label: option.label,
        href: at(option.value),
        checked: option.value === chosen,
      }))}
    />
  )
}

/** One row as it was in the file and as the import read it. */
const RowDetail = ({ vm, batch, row }: { vm: ScreenModel; batch: Row; row: Row }) => {
  const contact = readObject<Row>(row.activitySnapshot, {})
  const normalized = readObject<Row>(row.normalized, {})
  const values = say(vm, 'Giá trị đã chuẩn hoá', 'Normalized values')
  const due = contact.dueAt ? timeText(vm.lang, contact.dueAt) : textValue(contact.dueDate)
  return (
    <ModalSheet
      id="crm-import-row"
      title={say(vm, `Dòng ${row.rowNumber}`, `Row ${row.rowNumber}`)}
      closeHref={currentHref(vm, { row: '' })}
      closeLabel={say(vm, 'Đóng', 'Close')}
      body={
        <Stack
          divided
          items={[
            <Section
              title={values}
              body={
                <DescriptionList
                  label={values}
                  columns={2}
                  items={[
                    ...Object.entries(normalized).map(([key, value]) => ({
                      id: key,
                      label: ruleLabel(vm, key),
                      value: (Array.isArray(value) ? value.join(', ') : textValue(value)) || '—',
                    })),
                    ...(row.activityId
                      ? [
                          {
                            id: 'first-contact',
                            label: say(vm, 'Hạn liên hệ đầu tiên', 'First contact deadline'),
                            value: due || '—',
                          },
                        ]
                      : []),
                  ]}
                />
              }
            />,
            <Section
              title={say(vm, 'Dữ liệu gốc', 'Original data')}
              body={
                <RawTable
                  vm={vm}
                  headers={readObject<string[]>(batch.headers, [])}
                  rows={[readObject<string[]>(row.original, [])]}
                />
              }
            />,
          ]}
        />
      }
      actions={
        row.caseId && vm.options.permissions.seeCases ? (
          <LinkButton
            variant="primary"
            label={say(vm, 'Mở hồ sơ', 'Open record')}
            href={href(vm, casePath(row.caseId))}
          />
        ) : undefined
      }
    />
  )
}

export const BatchRows = ({
  vm,
  batch,
  list,
}: {
  vm: ScreenModel
  batch: Row
  list: NonNullable<BatchPage['rows']>
}) => {
  const opened = list.rows.find((row) => String(row.rowNumber) === vm.query.row)
  const filtered = vm.query.outcome || vm.query.assigneeUserId
  return (
    <>
      <Surface
        body={
          <Section
            title={say(vm, 'Kết quả từng dòng', 'Row outcomes')}
            actions={
              <ActionGroup
                actions={[
                  filtered ? (
                    <LinkButton
                      label={say(vm, 'Xóa bộ lọc', 'Clear filters')}
                      href={currentHref(vm, { outcome: '', assigneeUserId: '', offset: '', row: '' })}
                    />
                  ) : null,
                  vm.options.permissions.export ? (
                    <NativeLinks>
                      <LinkButton
                        label={say(vm, 'Tải dòng lỗi', 'Download invalid rows')}
                        href={href(vm, `${batchPath(batch.id)}/export`, { errorsOnly: '1' })}
                      />
                    </NativeLinks>
                  ) : null,
                ].filter(Boolean)}
              />
            }
            body={
              <Stack
                items={[
                  ListChrome({
                    filtersLabel: say(vm, 'Bộ lọc', 'Filters'),
                    filterMenus: (
                      <>
                        <RowFilter
                          vm={vm}
                          param="outcome"
                          label={say(vm, 'Kết quả', 'Outcome')}
                          options={OUTCOMES.map((value) => ({ value, label: statusText(vm, value) }))}
                        />
                        <RowFilter
                          vm={vm}
                          param="assigneeUserId"
                          label={say(vm, 'Người phụ trách', 'Assignee')}
                          options={vm.options.people.map((person) => ({
                            value: String(person.id),
                            label: String(person.name),
                          }))}
                        />
                      </>
                    ),
                  }),
                  <FaifoTable
                    rows={list.rows}
                    id={(row) => String(row.rowNumber)}
                    rowHref={(row) => currentHref(vm, { row: row.rowNumber })}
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
                        key: 'outcome',
                        label: say(vm, 'Kết quả', 'Outcome'),
                        cell: (row) => <Status vm={vm} value={row.outcome} />,
                      },
                      {
                        key: 'assignee',
                        label: say(vm, 'Phụ trách', 'Assignee'),
                        cell: (row) => personName(vm, row.assigneeUserId),
                      },
                      {
                        key: 'issue',
                        label: say(vm, 'Vấn đề', 'Issue'),
                        cell: (row) => (row.issue ? issueText(vm, row.issue) : '—'),
                      },
                    ]}
                  />,
                  <Pager vm={vm} total={list.total} offset={list.offset} />,
                ]}
              />
            }
          />
        }
      />
      {opened ? <RowDetail vm={vm} batch={batch} row={opened} /> : null}
    </>
  )
}
