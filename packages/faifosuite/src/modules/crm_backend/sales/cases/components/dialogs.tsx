import { Disclosure, FormGrid, Field, Notice, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { FieldSpec, Kit } from '../../shared/kit.tsx'
import { missingSheet, sheet } from '../../shared/sheet.tsx'
import type { ImportPreview, SalesRecord } from '../../shared/types.ts'
import { bulkAssignForm, importColumns, importForm, importPreviewForm } from '../form.ts'

const previewTable = (k: Kit, preview: ImportPreview) =>
  k.table({
    label: k.t('Kết quả xem trước', 'Preview result'),
    rows: preview.diagnostics,
    columns: [
      { key: 'id', label: k.t('Dòng', 'Row'), cell: (row) => row.id },
      {
        key: 'name',
        label: k.t('Hồ sơ', 'Record'),
        cell: (row) => k.lines(row.name || '—', [row.phone, row.email].filter(Boolean).join(' · ')),
      },
      { key: 'action', label: k.t('Tác động', 'Impact'), wrap: true, cell: (row) => row.action },
      {
        key: 'issues',
        label: k.t('Lỗi', 'Issues'),
        wrap: true,
        cell: (row) =>
          row.issues?.length ? row.issues.join('; ') : k.badge(k.t('Hợp lệ', 'Valid'), 'positive'),
      },
    ],
  })

const importDialog = (k: Kit, closeHref: string): JSXChild => {
  const { t } = k
  const preview = k.model.dialog?.preview ?? null,
    original: Record<string, string> = preview?.input ?? {}
  const columnWords: Record<(typeof importColumns)[number], string> = {
    name: t('Tên nhu cầu', 'Record title'),
    phone: t('Điện thoại', 'Phone'),
    email: 'Email',
    contactName: t('Người liên hệ', 'Contact'),
    source: t('Nguồn', 'Source'),
    externalId: t('Mã sự kiện nguồn', 'Source event ID'),
  }
  const mapping: FieldSpec[] = importColumns.map((column) => {
    const value = original[`map-${column}`] ?? column
    return preview
      ? k.choose(`map-${column}`, columnWords[column], value, [
          { id: column, name: column },
          ...preview.headers.filter((header) => header !== column).map((id) => ({ id, name: id })),
        ])
      : k.field(`map-${column}`, columnWords[column], value)
  })
  return sheet(k, {
    title: t('Nhập hồ sơ', 'Import records'),
    description: t(
      'Xem trước trước khi ghi; chưa có gì được nhập.',
      'Preview first; nothing is written yet.',
    ),
    size: 'large',
    closeHref,
    body: Stack({
      items: k.present<JSXChild>([
        k.form({
          form: importPreviewForm,
          label: t('Xem trước', 'Preview'),
          variant: preview ? 'secondary' : 'primary',
          fields: [
            k.field(
              'data',
              t('CSV hoặc mảng JSON (tối đa 100 dòng)', 'CSV or JSON array (up to 100 rows)'),
              original.data ?? 'name,phone,email,contactName\n',
              { type: 'textarea', required: true, span: 'full' },
            ),
            k.choose('format', t('Định dạng', 'Format'), original.format ?? 'csv', [
              { id: 'csv', name: 'CSV' },
              { id: 'json', name: 'JSON' },
            ]),
          ],
          initial: Object.fromEntries(mapping.map((field) => [field.name, String(field.value ?? '')])),
          body: (initial, errors) =>
            Disclosure({
              summary: t('Ghép cột', 'Column mapping'),
              open: !!preview,
              body: FormGrid({
                columns: 3,
                items: mapping.map((field) =>
                  Field({
                    ...field,
                    id: `sales-import-${field.name}`,
                    value: String(initial[field.name] ?? ''),
                    error: errors[field.name] ?? null,
                  }),
                ),
              }),
            }),
        }),
        preview
          ? Notice({
              tone: preview.valid ? 'info' : 'danger',
              title: preview.valid
                ? t('Dữ liệu hợp lệ · chưa nhập', 'Valid data · not imported yet')
                : t('Sửa lỗi trước khi nhập', 'Correct the errors before importing'),
              message: t(
                'Liên hệ trùng dùng chung khách hàng nhưng vẫn giữ nhu cầu riêng. Mã sự kiện nguồn đã có sẽ được bỏ qua.',
                'Matching contacts share a customer while keeping separate needs. Known source event IDs are skipped.',
              ),
            })
          : null,
        preview ? previewTable(k, preview) : null,
        preview?.valid
          ? k.form({
              form: importForm,
              label: t('Xác nhận nhập', 'Confirm import'),
              about: preview.id,
              id: 'sales-import',
              hidden: { previewId: preview.id },
            })
          : null,
      ]),
    }),
  })
}

const selectionTable = (k: Kit, selection: SalesRecord[]) =>
  k.table({
    label: k.t('Hồ sơ được chọn', 'Selected records'),
    rows: selection,
    columns: [
      { key: 'name', label: k.t('Hồ sơ', 'Record'), cell: (row) => k.lines(row.name, row.id) },
      { key: 'owner', label: k.t('Đang phụ trách', 'Current owner'), cell: (row) => k.owner(row.assignee) },
      {
        key: 'impact',
        label: k.t('Tác động', 'Impact'),
        cell: (row) =>
          row.terminal === 'open'
            ? k.badge(k.t('Sẽ phân công', 'Will be assigned'), 'info')
            : k.badge(k.t('Bỏ qua · đã đóng', 'Skipped · closed'), 'warning'),
      },
    ],
  })

const bulkDialog = (k: Kit, closeHref: string): JSXChild => {
  const { t, model } = k
  const selection = model.dialog?.selection ?? []
  if (!selection.length)
    return missingSheet(
      k,
      closeHref,
      t('Chưa chọn hồ sơ', 'No records selected'),
      t(
        'Đánh dấu hồ sơ trong danh sách rồi chọn Xem trước phân công.',
        'Select records in the list, then choose Review assignment.',
      ),
    )
  return sheet(k, {
    title: t('Phân công hàng loạt', 'Bulk assignment'),
    description: t(`${selection.length} hồ sơ được chọn`, `${selection.length} records selected`),
    closeHref,
    body: Stack({
      items: [
        selectionTable(k, selection),
        k.form({
          form: bulkAssignForm,
          label: t('Phân công', 'Assign'),
          fields: [k.choose('assigneeUserId', t('Người nhận', 'Recipient'), model.actor.id, model.people)],
          // The server refuses the assignment when the list changed since it was read.
          hidden: { ids: selection.map((row) => row.id).join(','), revision: model.revision },
          cancelHref: closeHref,
        }),
      ],
    }),
  })
}

/** Dialogs of the list; only someone who administers CRM may import or assign in bulk. */
export const casesDialog = (k: Kit): JSXChild => {
  if (!k.model.can.admin) return null
  const closeHref = k.here({ ids: null, preview: null })
  switch (k.query.get('dialog')) {
    case 'import':
      return importDialog(k, closeHref)
    case 'bulk':
      return bulkDialog(k, closeHref)
    default:
      return null
  }
}
