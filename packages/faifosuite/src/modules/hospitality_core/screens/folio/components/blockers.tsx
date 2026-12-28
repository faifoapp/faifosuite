// Why the folio cannot be invoiced yet, each reason with the page that repairs it.
import { DescriptionList, LinkButton, Notice, Stack, Text } from 'faifo-design'
import { bill, row, tr, type Context, type Row } from '../context.ts'

export const invoiceBlockers = (c: Context) => {
  const blockers = (c.data.finance?.blockers ?? []) as Row[]
  if (!blockers.length) return null
  return (
    <Stack
      items={[
        <Notice
          tone="warning"
          title={bill(c, 'blocked')}
          message={c.t('hospitality_billing.blocker.guidance')}
        />,
        <DescriptionList
          columns={1}
          items={blockers.map((item) => ({
            id: String(item.code),
            label: c.t(`hospitality_billing.blocker.${item.code}`, {
              types: Array.isArray(row(item.params).types)
                ? (row(item.params).types as string[]).map((type) => tr(c, `charge.${type}`)).join(', ')
                : '',
            }),
            value: item.repairHref ? (
              <LinkButton
                href={String(item.repairHref)}
                label={c.t(`hospitality_billing.blocker.action.${item.code}`)}
              />
            ) : (
              <Text>
                {c.t(
                  item.code === 'folio_without_charges' && c.data.record.state !== 'open'
                    ? 'hospitality_billing.blocker.noChargesClosed'
                    : 'hospitality_billing.blocker.repairPermission',
                )}
              </Text>
            ),
          }))}
        />,
      ]}
    />
  )
}
