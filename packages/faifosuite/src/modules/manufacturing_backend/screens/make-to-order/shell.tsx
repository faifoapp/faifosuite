import { notice as Notice } from '../../../../ui/state.tsx'
import { shell, stack, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import { Surface } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { pageForms, type PageFormState, type PageParts } from '../components/page-forms.tsx'
import { type FormPageProps, withFormPage } from '../components/page-runtime.tsx'
import { ketGridLocale } from '../../../../ui/ket-grid-locale.ts'
import { MakeToOrderHelp } from './help.tsx'

/** One listed product, by its own name. */
export type MakeToOrderRow = { productId: string; product: string }

export type MakeToOrderData = {
  rows: MakeToOrderRow[]
  /** Whether the reader may change the list. */
  configure: boolean
  /** Whether the product picker may search the catalogue as the reader types. */
  searchProducts: boolean
}

export const MAKE_TO_ORDER_FORM = 'manufacturing-make-to-order'

const listGrid = (_: Translator, data: MakeToOrderData): FaifoGridIslandConfig => ({
  label: _('manufacturing_backend.makeToOrder.grid'),
  ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
  columns: [
    {
      key: 'productId',
      label: _('manufacturing_backend.field.product'),
      type: 'combobox',
      editable: data.configure,
      required: true,
      // A saved row is its product; another product is another row.
      lockedBy: 'saved',
      options: data.rows.map((row) => ({ value: row.productId, label: row.product })),
      ...(data.searchProducts
        ? { search: { listFunction: 'product.listVariants', labelField: 'displayName' } }
        : {}),
      width: 320,
      grow: 1,
    },
  ],
  rows: data.rows.map((row) => ({ id: row.productId, productId: row.productId, saved: true })),
  name: 'products',
  form: MAKE_TO_ORDER_FORM,
  visibleRows: 12,
  ...(data.configure ? { newRow: { productId: '', saved: false }, removable: true } : { readOnly: true }),
})

/**
 * The products a sale drafts an order for although they have no BOM in use (M11), behind the
 * settings gear beside the other manufacturing setup.
 */
export type MakeToOrderPageData = {
  data: MakeToOrderData
  action: string
  errors: string[]
  saved: boolean
  /** The grid changes a refused native submit sent, shown again over the saved rows. */
  posted?: string
}

export const makeToOrderParts = (
  _: Translator,
  state: PageFormState | null,
  { data, action, errors, saved, posted }: MakeToOrderPageData,
): PageParts => {
  const { Form, Grid } = pageForms(state)
  return {
    title: _('manufacturing_backend.makeToOrder.title'),
    body: () =>
      stack([
        errors.length ? (
          <Notice tone="danger" title={_('manufacturing_backend.error.invalid')} message={errors.join(' ')} />
        ) : null,
        saved && !errors.length ? (
          <Notice
            tone="positive"
            title={_('manufacturing_backend.makeToOrder.saved')}
            message={_('manufacturing_backend.makeToOrder.savedHelp')}
          />
        ) : null,
        <Notice
          tone="info"
          title={_('manufacturing_backend.makeToOrder.rule')}
          message={_('manufacturing_backend.makeToOrder.ruleHelp')}
        />,
        <Grid id="manufacturing-make-to-order-grid" config={listGrid(_, data)} posted={posted} />,
        data.configure ? (
          <Form
            command="save"
            id={MAKE_TO_ORDER_FORM}
            action={action}
            hidden={{ action: 'save' }}
            fields={[]}
            submit={_('manufacturing_backend.makeToOrder.save')}
            submitVariant="primary"
          />
        ) : null,
      ]),
  }
}

/** The page as its route and the client router draw it. */
export const makeToOrderPageView = (
  _: Translator,
  frame: Frame,
  { runtime, ...page }: MakeToOrderPageData & { runtime?: FormPageProps },
): TemplateResult => {
  const { title, body } = makeToOrderParts(_, null, page)
  return shell(
    _,
    title,
    <WorkspacePage
      variant="operational"
      frame={frame}
      title={title}
      body={stack([
        <MakeToOrderHelp lang={_.locale === 'en' ? 'en' : 'vi'} />,
        <Surface title={_('manufacturing_backend.makeToOrder.grid')} body={withFormPage(body(), runtime)} />,
      ])}
    />,
    { ...frame, titled: false, topbar: false },
  )
}
