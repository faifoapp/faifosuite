// The page's cards under the profile: the partner's addresses and the company's terms with it.

import { Badge, Button, DataTable, DescriptionList, LinkButton, Surface, Text } from 'faifo-design'
import { RecordDialogTrigger, recordDialogHref } from '../../../../../ui/client/record-form.tsx'
import { partnerText as t, type PartnerContext as Context } from '../page-text.ts'

export const addressesCard = (c: Context) => {
  const editable = c.data.permissions.address && c.data.addresses.form !== null
  return (
    <Surface
      title={t(c, 'addresses.title')}
      description={t(c, 'addresses.hint')}
      actions={
        editable ? (
          <RecordDialogTrigger dialog="address">
            <Button label={t(c, 'action.addAddress')} disabled={c.busy} />
          </RecordDialogTrigger>
        ) : undefined
      }
      body={
        <DataTable
          rows={c.data.record.addresses}
          id={(row) => row.id}
          label={t(c, 'addresses.title')}
          responsive="stack"
          emptyTitle={t(c, 'addresses.empty')}
          emptyMessage={editable ? t(c, 'addresses.emptyHint') : ''}
          columns={[
            { key: 'use', label: t(c, 'address.use'), cell: (row) => c.t(`partner.use.${row.use}`) },
            {
              key: 'address',
              label: t(c, 'address.street'),
              width: 'wide',
              priority: 'primary',
              cell: (row) => row.oneLine || row.street1,
            },
            {
              key: 'default',
              label: t(c, 'address.default'),
              kind: 'status',
              cell: (row) =>
                row.isDefault ? (
                  <Badge label={t(c, 'address.default')} tone="info" />
                ) : (
                  <Text tone="muted">—</Text>
                ),
            },
            ...(editable
              ? [
                  {
                    key: 'edit',
                    label: t(c, 'action.edit'),
                    kind: 'actions' as const,
                    align: 'end' as const,
                    cell: (row: Context['data']['record']['addresses'][number]) => (
                      <LinkButton
                        label={t(c, 'action.edit')}
                        href={recordDialogHref(c, 'address', row.id)}
                        variant="tertiary"
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      }
    />
  )
}

export const termsCard = (c: Context) =>
  c.data.terms ? (
    <Surface
      title={t(c, 'terms.title')}
      description={t(c, 'terms.hint')}
      actions={
        c.data.permissions.terms ? (
          <RecordDialogTrigger dialog="terms">
            <Button label={t(c, 'terms.edit')} disabled={c.busy} />
          </RecordDialogTrigger>
        ) : undefined
      }
      body={
        <DescriptionList
          items={[
            {
              id: 'creditLimit',
              label: t(c, 'terms.creditLimit'),
              value: c.data.terms.creditLimitText || '—',
            },
            { id: 'note', label: t(c, 'terms.note'), value: c.data.terms.note || '—' },
          ]}
        />
      }
    />
  ) : null
