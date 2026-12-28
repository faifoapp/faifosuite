import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { CardGrid, ContentCard, LinkButton, Notice, QrCode, Section, Stack } from 'faifo-design'
import { modalForm, modalSheet as ModalSheet } from '../../../../ui/modal.tsx'
import { shell, WorkspacePage, type FormField, type Frame } from '../../../../ui/page-kit.ts'
import { HrHelp, hrFrame } from '../../../hr_backend/screens/shared/help.tsx'
import type { Choice } from '../../../hr_backend/screens/shared/request.ts'
import { credentialsGuide } from './help-content.ts'
import type { CredentialIssue } from './paths.ts'

export type CredentialFormData = {
  issue: CredentialIssue
  /** Where the form posts, and the address that opens it. */
  action: string
  /** The branch the kiosk will belong to, by name. */
  branch: string | null
  employees: Choice[]
  values: { employeeId?: string; name?: string; requestKey?: string }
  errors: string[]
}

export type CredentialsPageData = {
  /** The address of each workflow open to this viewer here. */
  actions: { issue: CredentialIssue; href: string }[]
  closeHref: string
  pinSaved: boolean
  form: CredentialFormData | null
  /** Present only in the answer to the POST that issued it. */
  secret: { issue: 'kiosk' | 'qr'; value: string } | null
}

const word = (key: string) => `attendance_backend.credentials.${key}`

const credentialForm = (_: Translator, form: CredentialFormData, closeHref: string): TemplateResult => {
  const { issue, values, employees } = form
  const id = `attendance-credential-${issue}`
  // A refused choice stays shown even when that employee is no longer offered.
  const options =
    values.employeeId && !employees.some((choice) => choice.value === values.employeeId)
      ? [{ value: values.employeeId, label: values.employeeId }, ...employees]
      : employees
  const fields: FormField[] =
    issue === 'kiosk'
      ? [{ name: 'name', label: _('attendance_backend.field.name'), value: values.name, required: true }]
      : [
          {
            name: 'employeeId',
            label: _('attendance_backend.field.employee'),
            type: 'select',
            value: values.employeeId,
            required: true,
            options,
          },
          ...(issue === 'pin'
            ? [
                {
                  name: 'pin',
                  label: _('attendance_backend.field.pin'),
                  type: 'password' as const,
                  required: true,
                },
              ]
            : []),
        ]
  return modalForm({
    id,
    title: _(word(issue)),
    description:
      issue === 'kiosk' && form.branch
        ? `${_('attendance_backend.field.branch')}: ${form.branch}`
        : _(word(`${issue}Hint`)),
    closeHref,
    closeLabel: _('attendance_backend.action.cancel'),
    presentation: 'dialog',
    size: 'small',
    form: {
      id: `${id}-form`,
      scope: id,
      action: form.action,
      cancelHref: closeHref,
      cancelLabel: _('attendance_backend.action.cancel'),
      errors: form.errors,
      errorTitle: _('attendance_backend.result.failed'),
      // The POST answers in the shell, and never becomes an address or a history entry of its own.
      inPlace: { unknownResult: _(word('unknownResult')) },
      hidden: { action: issue, ...(values.requestKey ? { requestKey: values.requestKey } : {}) },
      submit: _(`attendance_backend.action.${issue}`),
      submitVariant: 'primary',
      fields,
    },
  })
}

const secretModal = (
  _: Translator,
  { issue, value }: NonNullable<CredentialsPageData['secret']>,
  closeHref: string,
): TemplateResult => (
  <ModalSheet
    id={`attendance-credential-${issue}-secret`}
    title={_(word(issue))}
    description={_(word('onceHint'))}
    closeHref={closeHref}
    closeLabel={_('attendance_backend.action.dismiss')}
    presentation="dialog"
    size="small"
    body={
      <Stack
        items={[
          <Notice title={_(word('once'))} message={value} tone="warning" />,
          ...(issue === 'qr' ? [<QrCode value={value} label={_(word('qr'))} />] : []),
        ]}
      />
    }
  />
)

/** The credential workflows, and the one that is open over them. */
export const credentialsPageView = (_: Translator, frame: Frame, data: CredentialsPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _(word('title'))
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={title}
        body={
          <Stack
            items={[
              ...(data.pinSaved
                ? [
                    <Notice
                      title={_('attendance_backend.result.success')}
                      message={_(word('pinSaved'))}
                      tone="positive"
                    />,
                  ]
                : []),
              <Section
                title={_(word('actions'))}
                body={
                  <CardGrid
                    items={data.actions}
                    id={({ issue }) => issue}
                    card={({ issue, href }) => (
                      <ContentCard
                        title={_(word(issue))}
                        summary={_(word(`${issue}Hint`))}
                        actions={
                          <LinkButton
                            id={`attendance-credential-open-${issue}`}
                            href={href}
                            label={_(word(issue))}
                            variant="secondary"
                          />
                        }
                      />
                    )}
                  />
                }
              />,
            ]}
          />
        }
      />
      {data.secret
        ? secretModal(_, data.secret, data.closeHref)
        : data.form
          ? credentialForm(_, data.form, data.closeHref)
          : null}
      <HrHelp id="attendance-credentials-help" guide={credentialsGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
