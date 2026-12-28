import type { FieldProps, RelationSelectConfig } from 'faifo-design'
import { recordIsland, type RecordContext } from './record-runtime.tsx'

const WORDS = [
  'choose',
  'search',
  'more',
  'noRecords',
  'loading',
  'loadError',
  'close',
  'select',
  'retry',
  'clear',
  'chosen',
] as const

/** A record form's field as a searchable choice among options its context already holds. */
export const recordRelationField = <Data>(
  c: RecordContext<Data>,
  base: FieldProps,
  options: RelationSelectConfig['options'],
): FieldProps => {
  const label = String(base.label)
  const config: RelationSelectConfig = {
    name: base.name,
    triggerId: base.id,
    ariaLabel: label,
    value: String(base.value ?? '') || null,
    options,
    invalid: Boolean(base.error),
    describedBy: base.error ? `${base.id}-error` : undefined,
    labels: {
      ...(Object.fromEntries(WORDS.map((word) => [word, c.t(`backend.relation.${word}`)])) as Omit<
        RelationSelectConfig['labels'],
        'dialogTitle'
      >),
      dialogTitle: label,
    },
    disabled: base.disabled === true,
  }
  return { ...base, control: recordIsland('backend.relation-select', { id: base.id, config }) }
}
