import { button } from '../../../../ui/actions.tsx'
import { RecordPage } from '../../../../ui/record-page.tsx'
import {
  linkButton,
  RecordForm,
  shell,
  Surface,
  type FormField,
  type Frame,
} from '../../../../ui/page-kit.ts'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ActionGroup } from 'faifo-design'
import { CREATE_FORM } from './form.ts'
import { withOrderPageRuntime } from './shell.tsx'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'

export type ManufacturingOrderCreateScreenOptions = {
  fields: FormField[]
  /** Locale-aware create endpoint supplied by the route. */
  action: string
  /** Locale-aware production-order list destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

export const orderCreateScreen = (
  _: Translator,
  options: ManufacturingOrderCreateScreenOptions,
  frame: Frame = {},
  runtime?: RecordPageIslandProps,
): TemplateResult => {
  const title = _('manufacturing_backend.orders.create')

  return shell(
    _,
    title,
    withOrderPageRuntime(
      <RecordPage
        variant="operational"
        width="wide"
        context={null}
        scope="manufacturing-order-create-form-page"
        title={title}
        actions={
          <ActionGroup
            label={title}
            actions={[
              button({
                label: _('manufacturing_backend.action.create'),
                type: 'submit',
                form: CREATE_FORM,
                variant: 'primary',
              }),
              linkButton({
                label: _('manufacturing_backend.action.cancel'),
                href: options.cancelHref,
                variant: 'secondary',
              }),
            ]}
          />
        }
        body={
          <Surface
            body={
              <RecordForm
                id={CREATE_FORM}
                scope="manufacturing-order-create"
                action={options.action}
                fields={options.fields}
                columns={3}
                errors={options.errors}
                submit={_('manufacturing_backend.action.create')}
                submitVariant="primary"
                submitPlacement="external"
              />
            }
          />
        }
      />,
      runtime,
    ),
    { ...frame, topbar: false, titled: false },
  )
}

export type OrderCreatePageData = {
  options: ManufacturingOrderCreateScreenOptions
  runtime?: RecordPageIslandProps
}

/** The create page as its route and the client router draw it. */
export const orderCreatePageView = (_: Translator, frame: Frame, data: OrderCreatePageData) =>
  orderCreateScreen(_, data.options, frame, data.runtime)
