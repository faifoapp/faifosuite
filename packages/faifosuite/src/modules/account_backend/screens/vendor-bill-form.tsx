import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { button } from '../../../ui/actions.tsx'
import { formCluster as FormCluster } from '../../../ui/form.tsx'
import { FormPage } from '../../../ui/form-page.tsx'
import { type FormField, type Frame, linkButton, RecordForm, shell, Surface } from '../../../ui/page-kit.ts'
import { invoiceFormSections } from './invoice-form-sections.ts'

export type VendorBillFormScreenOptions = {
  frame: Frame
  fields: FormField[]
  action: string
  cancelHref: string
  idempotencyKey: string
  errors?: string[]
}

export const vendorBillFormScreen = (_: Translator, options: VendorBillFormScreenOptions): TemplateResult => {
  const formId = 'vendor-bill-create-form'
  const title = _('account_backend.vendorBill.create.title')

  return shell(
    _,
    title,
    <FormPage
      variant="operational"
      context={null}
      scope="account-vendor-bill-form-page"
      title={title}
      actions={
        <FormCluster
          label={title}
          forms={[
            button({
              label: _('account_backend.action.create'),
              type: 'submit',
              form: formId,
              variant: 'primary',
            }),
            linkButton({
              label: _('account_backend.action.cancel'),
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
              id={formId}
              scope="account-vendor-bill"
              action={options.action}
              submit={_('account_backend.action.create')}
              submitVariant="primary"
              submitPlacement="external"
              inPlace={{ unknownResult: _('account_backend.form.unknownResult') }}
              unsavedPrompt={_('account_backend.form.unsaved')}
              initialDraft={Boolean(options.errors?.length)}
              fields={options.fields}
              sections={invoiceFormSections(_)}
              errors={options.errors}
              hidden={{ id: options.idempotencyKey }}
            />
          }
        />
      }
    />,
    { ...options.frame, topbar: false, titled: false },
  )
}
