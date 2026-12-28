import { Field, FormGrid, Section, Stack } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import type { Context } from '../shared.ts'
import { kind, chosen, t } from '../shared.ts'
import { field, select, relation } from './fields.ts'

export function sections(c: Context) {
  const type = kind(c),
    reward = type === 'buy_x_get_y' ? 'product' : chosen(c, 'rewardType', 'discount')
  const mode = chosen(c, 'discountMode', 'percent'),
    scope = chosen(c, 'discountApplicability', 'order')
  const fieldSection = (title: string, fields: FieldProps[]) => (
    <Section
      title={t(c, title)}
      body={<FormGrid columns={3} items={fields.map((item) => <Field {...item} />)} />}
    />
  )
  return (
    <Stack
      divided
      items={[
        fieldSection('program', [
          field(c, 'name', { required: true, maxLength: 80 }),
          select(
            c,
            'programType',
            ['promotion', 'promo_code', 'buy_x_get_y', 'coupons', 'next_order_coupons', 'loyalty'],
            'promotion',
            { disabled: c.busy || !c.data.save || Number(c.data.record.cards) > 0, help: t(c, 'kindHelp') },
          ),
          ...(type === 'promo_code'
            ? [field(c, 'code', { required: true, maxLength: 30, help: t(c, 'codeHelp') })]
            : []),
          field(c, 'startDate', { type: 'date' }),
          field(c, 'endDate', { type: 'date' }),
          ...(['promotion', 'promo_code', 'buy_x_get_y'].includes(type)
            ? [field(c, 'maxUsage', { type: 'number', min: 1, max: 999999, help: t(c, 'usageHelp') })]
            : []),
          relation(c, 'pricelistIds', 'pricelist'),
        ]),
        fieldSection('conditions', [
          field(c, 'minimumQuantity', {
            type: 'number',
            min: 0,
            label: t(c, type === 'buy_x_get_y' ? 'buyQuantity' : 'minimumQuantity'),
          }),
          field(c, 'minimumAmount', { inputMode: 'decimal' }),
          select(c, 'taxMode', ['excl', 'incl'], 'excl'),
          relation(c, 'productIds', 'product'),
          relation(c, 'categoryIds', 'category'),
          relation(c, 'tagIds', 'tag'),
        ]),
        ...(type === 'loyalty'
          ? [
              fieldSection('earning', [
                select(c, 'pointMode', ['money', 'order', 'unit'], 'money'),
                field(c, 'pointAmount', { inputMode: 'decimal', required: true }),
                ...(chosen(c, 'pointMode', 'money') === 'money'
                  ? [
                      field(c, 'pointStep', {
                        inputMode: 'decimal',
                        required: true,
                        help: t(c, 'pointStepHelp'),
                      }),
                    ]
                  : []),
              ]),
            ]
          : []),
        fieldSection('reward', [
          ...(type === 'loyalty'
            ? [field(c, 'requiredPoints', { inputMode: 'decimal', required: true })]
            : []),
          ...(type !== 'buy_x_get_y' ? [select(c, 'rewardType', ['discount', 'product'], 'discount')] : []),
          ...(reward === 'product'
            ? [
                relation(c, 'rewardProductId', 'product', false, true),
                field(c, 'rewardProductQuantity', { inputMode: 'decimal', required: true }),
              ]
            : [
                select(c, 'discountMode', ['percent', 'per_order'], 'percent'),
                field(c, 'discount', { inputMode: 'decimal', required: true }),
                select(c, 'discountApplicability', ['order', 'cheapest', 'specific'], 'order'),
                ...(scope === 'specific' ? [relation(c, 'rewardProductIds', 'product')] : []),
                ...(mode === 'percent' ? [field(c, 'discountMaximum', { inputMode: 'decimal' })] : []),
              ]),
        ]),
      ]}
    />
  )
}
