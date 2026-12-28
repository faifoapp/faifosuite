// The dialogs that add, void and adjust a charge, issue the invoice and record a payment.
import { Notice, Stack, Text } from 'faifo-design'
import { plainDecimal } from '../../../../../ui/number-format.ts'
import type { RecordDefinition } from '../../../../../ui/client/record-runtime.tsx'
import { MANUAL_CHARGE_TYPES } from '../../../types.ts'
import {
  allowed,
  bill,
  chargeName,
  label,
  money,
  row,
  selected,
  tr,
  type FolioPageData,
  type Row,
} from '../context.ts'
import { invoiceBlockers } from './blockers.tsx'
import { amountEntry, field, form, journalPicker, submit } from './fields.tsx'

export const folioDialogs: RecordDefinition<FolioPageData>['dialogs'] = {
  charge: {
    title: (c) => label(c, 'charge'),
    size: 'default',
    view: (c) =>
      allowed(c, 'charge') ? (
        <Stack
          items={[
            form(c, 'charge', [
              field(c, 'type', tr(c, 'folio.charge.type'), {
                type: 'select',
                required: true,
                value: c.draft('type', 'laundry'),
                options: MANUAL_CHARGE_TYPES.map((value) => ({ value, label: tr(c, `charge.${value}`) })),
              }),
              field(c, 'quantity', tr(c, 'folio.charge.quantity'), {
                type: 'number',
                min: '1',
                max: '20',
                step: '1',
                required: true,
                value: c.draft('quantity', '1'),
              }),
              field(c, 'unitPrice', tr(c, 'folio.charge.unitPrice'), {
                ...amountEntry(c),
                required: true,
              }),
              field(c, 'description', tr(c, 'folio.charge.description'), {
                type: 'textarea',
                required: true,
                maxLength: 500,
                help: label(c, 'chargeNoteHint'),
              }),
            ]),
            <Notice tone="info" title={label(c, 'chargeRuleTitle')} message={label(c, 'chargeRuleHint')} />,
            <Notice tone="warning" title={label(c, 'stockTitle')} message={label(c, 'stockHint')} />,
          ]}
        />
      ) : (
        <Text>{label(c, 'unavailable')}</Text>
      ),
    actions: (c) => submit(c, 'charge'),
  },
  void: {
    title: (c) => label(c, 'void'),
    view: (c) =>
      allowed(c, 'void') && selected(c).canVoid === true ? (
        form(c, 'void', [
          field(c, 'reason', tr(c, 'folio.field.voidReason'), {
            type: 'textarea',
            required: true,
            maxLength: 2000,
          }),
        ])
      ) : (
        <Text>{label(c, 'unavailable')}</Text>
      ),
    confirmation: {
      message: (c) =>
        `${label(c, 'voidHint')} ${chargeName(c, selected(c))} · ${money(c, selected(c).amount)}`,
      label: (c) => label(c, 'void'),
      cancelLabel: (c) => label(c, 'back'),
      form: () => 'folio-void-form',
      command: 'void',
      variant: 'destructive',
      disabled: (c) => c.busy || !allowed(c, 'void') || selected(c).canVoid !== true,
    },
  },
  adjust: {
    title: (c) => label(c, 'adjust'),
    size: 'default',
    view: (c) =>
      allowed(c, 'adjust') && selected(c).canAdjust === true ? (
        <Stack
          items={[
            <Text>{label(c, 'adjustHint')}</Text>,
            form(c, 'adjust', [
              field(c, 'amount', label(c, 'amount'), { ...amountEntry(c), required: true }),
              field(c, 'reason', label(c, 'reason'), {
                type: 'textarea',
                required: true,
                maxLength: 2000,
              }),
            ]),
          ]}
        />
      ) : (
        <Text>{label(c, 'unavailable')}</Text>
      ),
    actions: (c) => (selected(c).canAdjust === true ? submit(c, 'adjust') : null),
  },
  invoice: {
    title: (c) => label(c, 'invoice'),
    size: 'large',
    view: (c) =>
      allowed(c, 'invoice') ? (
        <Stack
          items={[
            invoiceBlockers(c),
            form(c, 'invoice', [
              field(c, 'buyerType', bill(c, 'buyerType'), {
                type: 'select',
                value: c.draft('buyerType', 'guest'),
                options: ['guest', 'company'].map((value) => ({ value, label: bill(c, value) })),
              }),
              field(c, 'buyerName', bill(c, 'buyerName'), {
                required: true,
                maxLength: 200,
                value: c.draft('buyerName', String(row(c.data.record.partner).name ?? '')),
              }),
              field(c, 'buyerTaxCode', bill(c, 'buyerTaxCode')),
              field(c, 'buyerAddress', bill(c, 'buyerAddress'), { type: 'textarea' }),
              field(c, 'buyerEmail', bill(c, 'buyerEmail'), { type: 'email' }),
            ]),
          ]}
        />
      ) : (
        <Text>{label(c, 'unavailable')}</Text>
      ),
    actions: (c) => (!(c.data.finance?.blockers as Row[] | undefined)?.length ? submit(c, 'invoice') : null),
  },
  payment: {
    title: (c) => label(c, 'payment'),
    size: 'default',
    view: (c) =>
      allowed(c, 'payment') ? (
        form(c, 'payment', [
          field(c, 'amount', bill(c, 'amount'), {
            ...amountEntry(c),
            required: true,
            value: c.draft('amount', plainDecimal(c.data.finance?.balance)),
          }),
          field(c, 'journalId', bill(c, 'journal'), { required: true, control: journalPicker(c) }),
          field(c, 'reference', bill(c, 'reference')),
          field(c, 'memo', bill(c, 'note'), { type: 'textarea' }),
        ])
      ) : (
        <Text>{label(c, 'unavailable')}</Text>
      ),
    actions: (c) => submit(c, 'payment'),
  },
}
