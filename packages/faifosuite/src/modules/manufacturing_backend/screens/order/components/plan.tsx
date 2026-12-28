import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { ketGridLocale } from '../../../../../ui/ket-grid-locale.ts'
import { stack } from '../../../../../ui/surfaces.tsx'
import { PLAN_FORM } from '../form.ts'
import type { ManufacturingDraftPlan } from '../types.ts'
import type { OrderForms } from './forms.tsx'

/** A draft's materials (M11): what each is needed, loss included, in its unit. */
const planGrid = (_: Translator, plan: ManufacturingDraftPlan): FaifoGridIslandConfig => ({
  label: _('manufacturing_backend.plan.title'),
  ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
  columns: [
    {
      key: 'productId',
      label: _('manufacturing_backend.field.component'),
      type: 'combobox',
      editable: true,
      required: true,
      options: plan.rows.map((row) => ({ value: row.productId, label: row.product })),
      resets: ['unit'],
      ...(plan.searchProducts
        ? { search: { listFunction: 'product.listVariants', labelField: 'displayName' } }
        : {}),
      width: 240,
      grow: 1,
    },
    {
      key: 'quantity',
      label: _('manufacturing_backend.consume.need'),
      type: 'number',
      editable: true,
      required: true,
      min: 0,
    },
    { key: 'unit', label: _('manufacturing_backend.field.uom'), type: 'text' },
  ],
  rows: plan.rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    quantity: Number(row.quantity),
    unit: row.unit,
  })),
  name: 'plan',
  form: PLAN_FORM,
  visibleRows: 8,
  newRow: { productId: '', quantity: null, unit: '' },
  removable: true,
})

/** A draft's materials and the form its header buttons post. */
export const planSection = (
  _: Translator,
  plan: ManufacturingDraftPlan,
  action: string,
  { OrderForm, OrderGrid }: OrderForms,
) => (
  <Surface
    title={_('manufacturing_backend.plan.title')}
    description={_(
      plan.saved
        ? 'manufacturing_backend.plan.savedHelp'
        : plan.bom
          ? 'manufacturing_backend.plan.bomHelp'
          : 'manufacturing_backend.plan.freeHelp',
    )}
    body={stack([
      <OrderGrid id="manufacturing-order-plan-grid" config={planGrid(_, plan)} />,
      <OrderForm
        columns={3}
        id={PLAN_FORM}
        action={action}
        // Submitted without a button, the form saves: confirming is always a button's choice.
        hidden={{ planForm: '1' }}
        fields={
          plan.updateBom
            ? [
                {
                  name: 'updateBom',
                  label: _('manufacturing_backend.plan.updateBom'),
                  help: _('manufacturing_backend.plan.updateBomHelp'),
                  type: 'checkbox',
                },
              ]
            : []
        }
        submit={_('manufacturing_backend.action.saveChanges')}
        submitVariant="secondary"
        submitPlacement="external"
      />,
    ])}
  />
)
