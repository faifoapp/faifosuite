import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { FAIFO_GRID_NO_CHANGES, faifoGrid } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { RECORD_COMMAND_FIELD, recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { recordActions as RecordActions, recordForm as RecordForm } from '../../../../../ui/form.tsx'
import type { RecordFormOptions } from '../../../../../ui/form.tsx'
import { productionCommandName } from '../form.ts'
import type { RefusedOrderForm } from '../form.ts'

type OrderGridView = (props: { id: string; config: FaifoGridIslandConfig }) => TemplateResult

function orderGrid(id: string, config: FaifoGridIslandConfig) {
  const props = { id, config }
  return typeof document === 'undefined'
    ? html`${trustedMarkup(renderIsland('backend.ket-grid', faifoGrid, props))}`
    : recordIsland('backend.ket-grid', props)
}

/** What the record runtime knows of the page's forms; null in the document the server renders. */
export type OrderFormState = {
  draft: (name: string, fallback?: string) => string
  draftChecked: (name: string, value?: string, fallback?: boolean) => boolean
  fieldError: (name: string) => string | null
  busy: boolean
}

/** The page's forms: native in the document, commands of the record runtime once it has taken over. */
export const orderForms = (state: OrderFormState | null, version: unknown, refused?: RefusedOrderForm) => {
  const OrderGrid: OrderGridView = ({ id, config }) => {
    const { form = '', name = '' } = config
    if (state) {
      // Two checks each have a grid of results, so a grid's name takes its form's prefix as fields do.
      const own = `${form}.${name}`
      return orderGrid(id, { ...config, name: own, carry: state.draft(own, FAIFO_GRID_NO_CHANGES) })
    }
    const carry = refused?.id === form ? refused.values[name] : null
    return orderGrid(id, carry ? { ...config, carry } : config)
  }
  const OrderForm = (form: RecordFormOptions) => {
    if (!state) {
      const posted = refused?.id === form.id ? refused : null
      return (
        <RecordForm
          {...form}
          hidden={{ ...form.hidden, version: String(version ?? '') }}
          fields={
            posted
              ? form.fields.map((field) => ({
                  ...field,
                  // An unticked checkbox posts nothing.
                  value:
                    field.type === 'checkbox'
                      ? posted.values[field.name] !== undefined
                      : (posted.values[field.name] ?? field.value),
                  error: posted.errors[field.name] ?? field.error,
                }))
              : form.fields
          }
        />
      )
    }
    const prefix = `${form.id}.`
    return (
      <RecordForm
        {...form}
        hidden={{
          ...form.hidden,
          [RECORD_COMMAND_FIELD]: productionCommandName(String(form.hidden?.action ?? '')),
          __orderForm: prefix,
        }}
        fields={form.fields.map((field) => {
          const name = `${prefix}${field.name}`
          const defaultValue = field.value ?? (field.type === 'select' ? field.options?.[0]?.value : '')
          return {
            ...field,
            name,
            value:
              field.type === 'checkbox'
                ? state.draftChecked(name, '1', field.value === true)
                : state.draft(name, String(defaultValue ?? '')),
            error: state.fieldError(name) ?? field.error,
          }
        })}
      />
    )
  }
  const OrderActions = (props: Parameters<typeof RecordActions>[0]) => {
    if (!state)
      return <RecordActions {...props} hidden={{ ...props.hidden, version: String(version ?? '') }} />
    const target = new URL(props.action, 'http://ket.local')
    const workOrderId = target.searchParams.get('workOrderId')
    return (
      <RecordActions
        {...props}
        hidden={{
          ...props.hidden,
          [RECORD_COMMAND_FIELD]: 'apply',
          ...(workOrderId
            ? { workOrderId, workOrderVersion: target.searchParams.get('workOrderVersion') ?? '' }
            : {}),
        }}
      />
    )
  }
  return { OrderForm, OrderGrid, OrderActions }
}

export type OrderForms = ReturnType<typeof orderForms>
