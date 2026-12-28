// The small pieces the CRM import and tag screens draw the same way.
import type { JSXChild } from '@faifoapp/ketjs-view'
import { Badge, Button, FaifoTable, Grid, ListChrome, Metric, Notice } from 'faifo-design'
import type { FaifoTableLabels } from 'faifo-design'
import { HiddenPostForm } from '../../../ui/client/island-markup.tsx'
import { inPlaceFormNotice } from '../../../ui/form.tsx'
import { OUTCOMES, amount, currentHref, issueText, say, statusText, statusTone } from './model.ts'
import type { Lang, ScreenModel } from './model.ts'

export const Status = ({ vm, value }: { vm: { lang: Lang }; value: unknown }) => (
  <Badge label={statusText(vm, value)} tone={statusTone(value)} />
)

/**
 * The refusals of the last command, or that it was saved; `null` when there is nothing to say. A refusal
 * a field of the open form shows itself is left out through `shown`.
 */
export const screenNotice = (
  vm: Pick<ScreenModel, 'lang' | 'errors' | 'notice'>,
  shown: (field: string) => boolean = () => false,
): JSXChild => {
  const errors = vm.errors.filter((error) => !shown(error.field))
  if (errors.length)
    return (
      <Notice
        tone="danger"
        title={say(vm, 'Chưa thể tiếp tục', 'Cannot continue')}
        message={[vm.notice, ...new Set(errors.map((error) => issueText(vm, error.code)))]
          .filter(Boolean)
          .join(' ')}
      />
    )
  if (vm.errors.length || !vm.notice) return null
  return (
    <Notice
      tone="positive"
      title={say(vm, 'Đã cập nhật', 'Updated')}
      message={vm.notice}
      announcement="polite"
    />
  )
}

/** Forms of a screen are sent in place: a refusal keeps the typed values and shows beside its field. */
export const inPlaceScreen = (vm: { lang: Lang }) =>
  inPlaceFormNotice(
    say(
      vm,
      'Chưa biết kết quả. Tải lại trang để xem trước khi gửi lại.',
      'The result is unknown. Reload the page to check before sending again.',
    ),
    'screen',
  )

/** A command that needs no answer from the reader: one button and the form it posts. */
export const CommandButton = ({
  vm,
  id,
  fields,
  label,
  variant,
}: {
  vm: ScreenModel
  id: string
  fields: Record<string, unknown>
  label: string
  variant?: 'primary' | 'secondary' | 'destructive'
}) => (
  <>
    <Button label={label} type="submit" form={id} variant={variant} />
    <HiddenPostForm
      id={id}
      action={vm.action}
      fields={Object.fromEntries(
        Object.entries({ lang: vm.lang, ...fields }).map(([name, value]) => [name, String(value ?? '')]),
      )}
    />
  </>
)

/** The words of a table drawn by the server view. */
export const tableLabels = (vm: { lang: Lang }, empty?: string, emptyHint?: string): FaifoTableLabels => ({
  region: say(vm, 'Kết quả, cuộn ngang để xem thêm cột', 'Results, scroll for more columns'),
  selectAll: say(vm, 'Chọn trang này', 'Select this page'),
  selectRow: say(vm, 'Chọn dòng', 'Select row'),
  sortedAscending: say(vm, 'Tăng dần', 'Ascending'),
  sortedDescending: say(vm, 'Giảm dần', 'Descending'),
  previousPage: say(vm, 'Trang trước', 'Previous page'),
  nextPage: say(vm, 'Trang sau', 'Next page'),
  loading: say(vm, 'Đang tải dữ liệu', 'Loading data'),
  loadError: say(vm, 'Chưa tải được dữ liệu', 'Unable to load data'),
  retry: say(vm, 'Thử lại', 'Retry'),
  empty: empty ?? say(vm, 'Không có dòng nào', 'No rows'),
  emptyHint: emptyHint ?? say(vm, 'Đổi bộ lọc để xem dòng khác.', 'Change the filters to see other rows.'),
})

const PAGE = 50

/** How many rows there are and the way to the next ones, under a table paged by `offset`. */
export const Pager = ({ vm, total, offset }: { vm: ScreenModel; total: number; offset: number }) =>
  ListChrome({
    pager: {
      label: say(vm, 'Phân trang', 'Pagination'),
      summary: `${total ? offset + 1 : 0}–${Math.min(offset + PAGE, total)} / ${total}`,
      previousHref: offset > 0 ? currentHref(vm, { offset: Math.max(0, offset - PAGE) || '' }) : undefined,
      nextHref: offset + PAGE < total ? currentHref(vm, { offset: offset + PAGE }) : undefined,
      previousLabel: say(vm, 'Trang trước', 'Previous page'),
      nextLabel: say(vm, 'Trang sau', 'Next page'),
    },
  })

/** How many rows ended, or would end, each way; every figure opens its rows. */
export const Outcomes = ({
  vm,
  counts,
  hrefOf,
}: {
  vm: { lang: Lang }
  counts: Record<string, number>
  hrefOf: (outcome: string) => string
}) => (
  <Grid
    columns={3}
    mobileColumns={2}
    items={OUTCOMES.map((outcome) => (
      <Metric
        label={statusText(vm, outcome)}
        value={amount(vm.lang, counts[outcome])}
        href={hrefOf(outcome)}
      />
    ))}
  />
)

/** Rows as they are in the reader's file. */
export const RawTable = ({
  vm,
  headers,
  rows,
}: {
  vm: { lang: Lang }
  headers: string[]
  rows: string[][]
}) => (
  <FaifoTable
    columns={headers.map((header, index) => ({
      key: String(index),
      label: header,
      cell: (row: { values: string[] }) => row.values[index] || '—',
    }))}
    rows={rows.map((values, index) => ({ id: String(index), values }))}
    id={(row) => row.id}
    responsive="scroll"
    labels={tableLabels(vm)}
  />
)
