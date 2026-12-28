import { defineFormSchema, validateForm, type FormSchema, type FormValues } from '@faifoapp/ketjs-view'
import type { InventoryError } from './data.ts'

const count = { type: 'int' } as const
const choice = { type: 'text', oneOf: ['1', '0'] } as const
const day = { type: 'date', required: true } as const

/** The shape of a rule change. Selling limits, the property's scope and its version are checked by the command. */
export const inventoryRulesForm = defineFormSchema({
  fields: {
    expectedVersion: { type: 'int', required: true },
    from: day,
    to: day,
    total: count,
    minLos: count,
    maxLos: count,
    stopSell: choice,
    closedToArrival: choice,
    closedToDeparture: choice,
    followRooms: choice,
  },
})

/** The shape of a check of the counted nights: the week and page that were on screen. */
export const inventoryReconcileForm = defineFormSchema({
  fields: { from: day, page: { type: 'int', required: true, min: 1 } },
})

/** The hotel's own words for a field the schema refuses. */
const codeOf = (field: string | null) =>
  field === 'expectedVersion'
    ? 'transition_conflict'
    : field === 'total' || field === 'minLos' || field === 'maxLos'
      ? 'inventory_integer'
      : field === 'from' || field === 'to' || field === 'page'
        ? 'date'
        : 'inventory_choice'

const checked = (schema: FormSchema, form: Record<string, string>) => {
  const result = validateForm<FormValues>(schema, form)
  const errors: InventoryError[] = result.issues.map(({ field }) => ({
    ...(field ? { field } : {}),
    code: codeOf(field),
  }))
  return { values: result.values as Record<string, unknown>, errors }
}

/** The arguments of `changeInventoryRules`: a rule left empty is not sent, so the command keeps it. */
export function inventoryRulesInput(form: Record<string, string>) {
  const { values, errors } = checked(inventoryRulesForm, form)
  const { stopSell, closedToArrival, closedToDeparture, followRooms, ...rest } = values
  const choices = Object.entries({ stopSell, closedToArrival, closedToDeparture, followRooms }).filter(
    ([, value]) => value === '1' || value === '0',
  )
  return {
    errors,
    args: {
      ...rest,
      ...Object.fromEntries(choices.map(([name, value]) => [name, value === '1'])),
      propertyId: form.propertyId ?? '',
      roomTypeId: form.roomTypeId ?? '',
      requestKey: form.requestKey ?? '',
      weekdays: [1, 2, 3, 4, 5, 6, 7].filter((weekday) => form[`weekday${weekday}`] === '1'),
    },
  }
}

export function inventoryReconcileInput(form: Record<string, string>) {
  const { values, errors } = checked(inventoryReconcileForm, form)
  return {
    // One sentence for the whole form: its fields are hidden.
    errors: errors.length ? [{ code: 'date' }] : [],
    args: {
      propertyId: form.propertyId ?? '',
      from: values.from,
      page: values.page,
      requestKey: form.requestKey ?? '',
      includeInactive: false,
    },
  }
}
