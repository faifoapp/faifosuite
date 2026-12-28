// The fields of a program's forms: the program itself, one condition and one reward.
import type { Row, Translator } from '@faifoapp/ketjs'
import type { FormField } from '../../../../ui/page-kit.ts'
import { plainDecimal } from '../../../../ui/number-format.ts'

export const bool = (value: unknown) => ['1', 'true', 'on'].includes(String(value))
const value = (row: Row, key: string, fallback: string | number | boolean = '') =>
  (row[key] as string | number | boolean) ?? fallback
export const rows = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : [])
export const t = (_: Translator, key: string) => _(`loyalty_backend.design.${key}`)
export const label = (_: Translator, key: string) => _(`loyalty_backend.field.${key}`)
const select = (
  _: Translator,
  name: string,
  options: readonly string[],
  current: unknown,
  group = name,
): FormField => ({
  name,
  label: label(_, name),
  type: 'select',
  value: String(current ?? options[0]),
  options: options.map((v) => ({ value: v, label: _(`loyalty_backend.${group}.${v}`) })),
})
export const field = (
  _: Translator,
  row: Row,
  key: string,
  fallback: string | number | boolean = '',
  type: FormField['type'] = 'text',
  help?: string,
): FormField => ({
  name: key,
  label: label(_, key),
  value: type === 'decimal' ? plainDecimal(value(row, key, fallback)) : value(row, key, fallback),
  type,
  ...(type === 'decimal' ? { numberLocale: 'inherit' } : {}),
  ...(help ? { help } : {}),
})
const check = (_: Translator, row: Row, key: string, fallback = true): FormField =>
  field(_, row, key, fallback, 'checkbox')
const many = (_: Translator, key: string, choices: Choice[], selected: unknown): FormField => ({
  name: key,
  label: label(_, key),
  type: 'checkbox-group',
  span: 'full',
  options: choices.map((row) => ({
    name: `${key}:${String(row.id)}`,
    value: '1',
    label: String(row.name),
    checked: Array.isArray(selected) && selected.includes(row.id),
  })),
})
export type Choice = { id: string; name: string }
/** What a program's forms choose from: the records by id and name. */
export type Catalog = { products: Choice[]; pricelists: Choice[]; partners: Choice[]; warehouses: Choice[] }
export const programFields = (_: Translator, program: Row, data: Catalog): FormField[] => [
  { ...field(_, program, 'name'), required: true, span: 'full' },
  field(_, program, 'startDate', String(program.dateFrom ?? '').slice(0, 10), 'date'),
  field(_, program, 'endDate', String(program.dateTo ?? '').slice(0, 10), 'date', t(_, 'calendar')),
  check(_, program, 'availableSale'),
  check(_, program, 'availablePos'),
  many(_, 'pricelistIds', data.pricelists, program.pricelistIds),
  ...(program.programType === 'loyalty'
    ? [
        select(_, 'appliesOn', ['both', 'future'], program.appliesOn ?? 'both'),
        field(_, program, 'pointName', t(_, 'points')),
      ]
    : []),
  ...(program.programType === 'next_order_coupons'
    ? [field(_, program, 'voucherValidityDays', 30, 'number', t(_, 'voucherValidity'))]
    : []),
  {
    name: 'advanced',
    label: t(_, 'advanced'),
    fields: [
      check(_, program, 'limitUsage', false),
      field(_, program, 'maxUsage', '', 'number', t(_, 'usage')),
      check(_, program, 'portalVisible', program.programType === 'loyalty'),
    ],
  },
]
export const ruleFields = (_: Translator, rule: Row, program: Row, data: Catalog): FormField[] => [
  {
    name: 'scope',
    label: t(_, 'scope'),
    type: 'select',
    value: value(
      rule,
      'scope',
      Array.isArray(rule.productIds) && rule.productIds.length ? 'specific' : 'all',
    ),
    options: ['all', 'specific'].map((value) => ({ value, label: t(_, value) })),
  },
  many(_, 'productIds', data.products, rule.productIds),
  field(_, rule, 'minimumQuantity', '1', 'decimal'),
  field(_, rule, 'minimumAmount', '0', 'decimal', t(_, 'threshold')),
  select(_, 'taxMode', ['excl', 'incl'], rule.taxMode),
  ...(program.programType === 'loyalty'
    ? [
        select(_, 'pointMode', ['money', 'order', 'unit'], rule.pointMode ?? 'money'),
        {
          name: 'rate',
          label: t(_, 'rate'),
          type: 'decimal' as const,
          numberLocale: 'inherit',
          value: value(
            rule,
            'rate',
            rule.pointMode === 'money' && Number(rule.pointAmount) > 0
              ? 1 / Number(rule.pointAmount)
              : value(rule, 'pointAmount', 10000),
          ),
          help: t(_, 'rateHint'),
          required: true,
        },
      ]
    : []),
  ...(program.programType === 'promo_code' ? [{ ...field(_, rule, 'code'), required: true }] : []),
]
export const rewardFields = (_: Translator, reward: Row, program: Row, data: Catalog): FormField[] => [
  { ...field(_, reward, 'description'), required: true, span: 'full' },
  ...(reward.rewardType === 'discount'
    ? [
        select(
          _,
          'discountMode',
          program.programType === 'loyalty'
            ? ['percent', 'per_order', 'per_point']
            : ['percent', 'per_order'],
          reward.discountMode,
        ),
        field(_, reward, 'discount', '10', 'decimal', t(_, 'discountUnits')),
        {
          name: 'scope',
          label: t(_, 'scope'),
          type: 'select' as const,
          value: value(reward, 'scope', reward.discountApplicability === 'specific' ? 'specific' : 'all'),
          options: ['all', 'specific'].map((value) => ({ value, label: t(_, value) })),
        },
        many(_, 'productIds', data.products, reward.productIds),
        field(_, reward, 'discountMaximum', '', 'decimal', t(_, 'cap')),
      ]
    : reward.rewardType === 'product'
      ? [
          {
            name: 'rewardProductId',
            label: label(_, 'rewardProductId'),
            type: 'select' as const,
            value: value(reward, 'rewardProductId'),
            options: data.products.map((row) => ({ value: String(row.id), label: String(row.name) })),
            required: true,
          },
          field(_, reward, 'rewardProductQuantity', '1', 'decimal', t(_, 'stock')),
        ]
      : [field(_, reward, 'discountMaximum', '', 'decimal', t(_, 'shipping'))]),
  ...(program.programType === 'loyalty'
    ? [field(_, reward, 'requiredPoints', '10', 'decimal', t(_, 'fixedPoints'))]
    : []),
]

/** A gift card or an e-wallet holds money: it has no conditions, rewards or simulation. */
export const isMoneyProgram = (program: Row): boolean =>
  ['gift_card', 'ewallet'].includes(String(program.programType))
