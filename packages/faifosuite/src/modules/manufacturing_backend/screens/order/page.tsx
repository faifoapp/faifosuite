import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, Button, LinkButton, Surface } from 'faifo-design'
import { RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import type { FormField } from '../../../../ui/form.tsx'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import type { RecordCommand, RecordContext, RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import type { RecordInitialDrafts } from '../../../../ui/client/record-runtime.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { CONSUME_FORM, CREATE_FORM, PLAN_FORM, productionCommandForms, productionCreateForm } from './form.ts'
import { orderRecordParts, type OrderRecordInput } from './view.tsx'

type ProductionOrderData = { lang: 'vi' | 'en' } & (
  | { input: OrderRecordInput }
  | { fields: FormField[]; back: string; draftId: string }
)

const kind = 'manufacturing.order'
const orderPath = (id: string) =>
  id === 'new' ? '/admin/manufacturing/new' : `/admin/manufacturing/orders/${encodeURIComponent(id)}`
const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'vi')

function parts(context: RecordContext<ProductionOrderData>) {
  if (!('input' in context.data)) return null
  const t = Object.assign(context.t, {
    locale: context.data.lang,
    resolves: (key: string) => context.t(key) !== key,
  }) as Translator
  return orderRecordParts(t, context, ...context.data.input)
}

const orderCommand: RecordCommand<ProductionOrderData> = {
  route: '/admin/manufacturing/order-command',
  available: (context) => 'input' in context.data,
  input: (form, context) => {
    const prefix = String(form.get('__orderForm') ?? '')
    return {
      ...Object.fromEntries(
        [...form].map(([name, value]) => [
          prefix && name.startsWith(prefix) ? name.slice(prefix.length) : name,
          value,
        ]),
      ),
      id: context.id,
      version: 'input' in context.data ? String(context.data.input[0].version) : '',
    }
  },
  issueField: (field, form) => {
    const prefix = String(form.get('__orderForm') ?? '')
    return prefix && form.has(`${prefix}${field}`) ? `${prefix}${field}` : field
  },
  // The page has many forms, two lots' checks among them: saving one leaves what is typed in the others.
  clearRecordDrafts: (_context, { fields, untouched }) => [...fields, ...untouched],
  after: 'reload',
  refreshOnRefusal: true,
}

const definition: RecordDefinition<ProductionOrderData> = {
  kind,
  size: 'large',
  labels: () => USER_RECORD_LABELS[lang()],
  pageRuntime: () => createRecordPageRuntime<ProductionOrderData>({ kind }),
  context: { route: (id) => `${orderPath(id)}/context`, query: ['returnTo'] },
  title: (context) =>
    'input' in context.data
      ? String(context.data.input[0].name)
      : context.t('manufacturing_backend.orders.create'),
  status: (context) => parts(context)?.status,
  pageActions: (context) =>
    'fields' in context.data ? (
      <ActionGroup
        label={context.t('manufacturing_backend.orders.create')}
        actions={[
          <Button
            form={CREATE_FORM}
            type="submit"
            variant="primary"
            disabled={context.busy}
            label={context.t('manufacturing_backend.action.create')}
          />,
          <LinkButton
            href={context.data.back}
            label={context.t('manufacturing_backend.action.cancel')}
            variant="secondary"
          />,
        ]}
      />
    ) : (
      parts(context)?.actions
    ),
  body: (context) => {
    if ('input' in context.data) return parts(context)?.body()
    return (
      <Surface
        body={
          <RecordFieldForm
            id={CREATE_FORM}
            kind={kind}
            command="create"
            columns={3}
            noValidate
            fields={context.data.fields.map(({ name, label, type, value, options, required, help }) => ({
              id: `${CREATE_FORM}-${name}`,
              name,
              label,
              type: type === 'decimal' || type === 'select' || type === 'datetime-local' ? type : 'text',
              value: context.draft(
                name,
                String(value ?? (type === 'select' ? options?.[0]?.value : '') ?? ''),
              ),
              options,
              required,
              help,
              error: context.fieldError(name),
            }))}
          />
        }
      />
    )
  },
  observeDrafts: [`${PLAN_FORM}.plan`, `${CONSUME_FORM}.components`],
  commands: {
    create: {
      route: '/admin/manufacturing/new/command',
      form: productionCreateForm,
      input: (form, context) => ({
        ...Object.fromEntries(form),
        id: 'fields' in context.data ? context.data.draftId : '',
      }),
      available: (context) => 'fields' in context.data,
      navigate: (_value, context) => ('fields' in context.data ? context.data.back : ''),
    },
    apply: orderCommand,
    ...Object.fromEntries(
      Object.entries(productionCommandForms).map(([action, form]) => [action, { ...orderCommand, form }]),
    ),
  },
}

export const productionOrderPage = (props: RecordPageIslandProps, initialDrafts?: RecordInitialDrafts) =>
  createRecordPage(definition, {
    path: orderPath,
    pageTabQuery: false,
    initialDrafts,
  })(props)
