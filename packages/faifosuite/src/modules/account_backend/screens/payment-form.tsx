import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { button } from '../../../ui/actions.tsx'
import { formCluster as FormCluster } from '../../../ui/form.tsx'
import { FormPage } from '../../../ui/form-page.tsx'
import { type FormField, type Frame, linkButton, RecordForm, shell, Surface } from '../../../ui/page-kit.ts'

export type PaymentFormScreenOptions = {
  frame: Frame
  fields: FormField[]
  action: string
  cancelHref: string
  paymentId: string
  errors?: string[]
}

/** A payment has enough accounting and reconciliation state to deserve a full route. */
export const paymentFormScreen = (_: Translator, options: PaymentFormScreenOptions): TemplateResult => {
  const formId = 'payment-register-form'
  const title = _('account_backend.payment.create.title')
  return shell(
    _,
    title,
    <FormPage
      variant="operational"
      context={null}
      scope="account-payment-form-page"
      title={title}
      actions={
        <FormCluster
          label={title}
          forms={[
            button({
              label: _('account_backend.action.registerPayment'),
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
              scope="account-payment"
              action={options.action}
              submit={_('account_backend.action.registerPayment')}
              submitVariant="primary"
              submitPlacement="external"
              inPlace={{ unknownResult: _('account_backend.form.unknownResult') }}
              unsavedPrompt={_('account_backend.form.unsaved')}
              initialDraft={Boolean(options.errors?.length)}
              fields={options.fields}
              sections={[
                {
                  title: _('account_backend.form.section.payment'),
                  fields: [
                    'name',
                    'paymentType',
                    'partnerType',
                    'partnerId',
                    'journalId',
                    'amount',
                    'date',
                    'memo',
                    'paymentReference',
                  ],
                },
                {
                  title: _('account_backend.form.section.settlement'),
                  fields: ['destinationAccountId', 'reconcileLineId'],
                },
              ]}
              errors={options.errors}
              hidden={{ action: 'register', id: options.paymentId }}
            />
          }
        />
      }
    />,
    { ...options.frame, topbar: false, titled: false },
  )
}
