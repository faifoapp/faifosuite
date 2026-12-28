import {
  badge,
  dataTable,
  linkButton,
  shell,
  stack,
  type FormField,
  type Frame,
} from '../../../../ui/page-kit.ts'
import { RECORD_COMMAND_FIELD } from '../../../../ui/client/record-runtime.tsx'
import { button } from '../../../../ui/actions.tsx'
import { plainDecimal } from '../../../../ui/number-format.ts'
import { emptyState } from '../../../../ui/state.tsx'
import { RecordPage } from '../../../../ui/record-page.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Inline, Surface } from 'faifo-design'
import { WorkCenterHelp } from './help.tsx'
import { pageForms, type PageFormState, type PageParts } from '../components/page-forms.tsx'
import { type FormPageProps, withFormPage } from '../components/page-runtime.tsx'

/** The skills a work center can ask for; a deployment may store others, shown as written. */
export const WORK_CENTER_SKILLS = ['weigh', 'cook', 'cut', 'pack'] as const

/** A work order waiting at a work center, as `manufacturing.getWorkCenter` lists it. */
export type WorkCenterQueueRow = {
  id: string
  name: string
  state: string
  productionName?: string | null
  scheduledStart?: string | null
  durationExpected?: string | number | null
}

export type WorkCenterFormValues = {
  id?: string
  code?: string
  name?: string
  skill?: string
  capacity?: string
  timeEfficiency?: string
  costPerHour?: string
}

export type WorkCenterFormScreenOptions = {
  values?: WorkCenterFormValues
  editing?: boolean
  /** Locale-aware form endpoint supplied by the route. */
  action: string
  /** Locale-aware work-center collection destination. */
  cancelHref: string
  errors?: readonly string[]
  /** Without the configure grant the dialog shows the queue alone. */
  readOnly?: boolean
  /** Open work orders at this work center, shown under the form when editing. */
  queue?: readonly WorkCenterQueueRow[]
  lifecycle?: 'archive' | 'restore'
}

export const workCenterFields = (_: Translator, values: WorkCenterFormValues = {}): FormField[] => [
  {
    name: 'code',
    label: _('manufacturing_backend.field.code'),
    value: values.code,
    required: true,
  },
  {
    name: 'name',
    label: _('manufacturing_backend.field.name'),
    value: values.name,
    required: true,
  },
  {
    name: 'skill',
    label: _('manufacturing_backend.field.skill'),
    type: 'select',
    value: values.skill ?? '',
    options: [
      { value: '', label: '—' },
      ...(values.skill && !(WORK_CENTER_SKILLS as readonly string[]).includes(values.skill)
        ? [{ value: values.skill, label: values.skill }]
        : []),
      ...WORK_CENTER_SKILLS.map((skill) => ({
        value: skill,
        label: _(`manufacturing_backend.skill.${skill}`),
      })),
    ],
  },
  {
    name: 'capacity',
    label: _('manufacturing_backend.field.capacity'),
    type: 'decimal',
    value: values.capacity || 1,
    required: true,
  },
  {
    name: 'timeEfficiency',
    label: _('manufacturing_backend.field.efficiency'),
    type: 'decimal',
    value: values.timeEfficiency || 100,
    required: true,
  },
  {
    name: 'costPerHour',
    label: _('manufacturing_backend.field.cost'),
    type: 'decimal',
    // Served plain so a submit before the client runtime keeps the stored amount.
    numberLocale: 'inherit',
    value: plainDecimal(values.costPerHour || 0),
  },
]

const titleOf = (_: Translator, editing: boolean): string =>
  editing ? _('manufacturing_backend.workCenters.edit') : _('manufacturing_backend.workCenters.create')

const queueTable = (_: Translator, queue: readonly WorkCenterQueueRow[]): TemplateResult =>
  queue.length
    ? dataTable(_, {
        rows: [...queue],
        id: (row) => row.id,
        columns: [
          {
            key: 'operation',
            label: _('manufacturing_backend.field.operation'),
            cell: (row) => row.name,
            priority: 'primary',
          },
          {
            key: 'production',
            label: _('manufacturing_backend.field.order'),
            cell: (row) => String(row.productionName ?? '—'),
          },
          {
            key: 'state',
            label: _('manufacturing_backend.field.state'),
            cell: (row) => badge(_(`manufacturing_backend.workState.${row.state}`), 'neutral', row.state),
            kind: 'status',
          },
          {
            key: 'duration',
            label: _('manufacturing_backend.field.duration'),
            cell: (row) => String(row.durationExpected ?? '—'),
            align: 'end',
          },
        ],
      })
    : emptyState(_('manufacturing_backend.queue.empty'), _('manufacturing_backend.queue.emptyHint'))

export const workCenterTitle = (_: Translator, options: WorkCenterFormScreenOptions) =>
  options.readOnly
    ? String(options.values?.name ?? titleOf(_, options.editing === true))
    : titleOf(_, options.editing === true)

export const workCenterParts = (
  _: Translator,
  state: PageFormState | null,
  options: WorkCenterFormScreenOptions,
): PageParts => {
  const { Form, Actions } = pageForms(state)
  const formId = 'manufacturing-work-center-form'
  const editing = options.editing === true
  const title = workCenterTitle(_, options)

  return {
    title,
    actions: (
      // One row on a phone too: the loading frame keeps room for one.
      <Inline
        gap="compact"
        wrap
        items={[
          !options.readOnly
            ? button({
                label: editing
                  ? _('manufacturing_backend.action.save')
                  : _('manufacturing_backend.action.create'),
                type: 'submit',
                form: formId,
                variant: 'primary',
              })
            : null,
          options.lifecycle && options.values?.id ? (
            <Actions
              label={title}
              action={options.action}
              hidden={{
                id: options.values.id,
                ...(state ? { [RECORD_COMMAND_FIELD]: 'lifecycle' } : {}),
              }}
              actions={[
                {
                  value: options.lifecycle,
                  label: _(`manufacturing_backend.action.${options.lifecycle}`),
                  variant: 'secondary',
                },
              ]}
            />
          ) : null,
          linkButton({
            label: _(`manufacturing_backend.action.${options.readOnly ? 'back' : 'cancel'}`),
            href: options.cancelHref,
            variant: 'secondary',
          }),
        ].filter((item) => item !== null)}
      />
    ),
    body: () =>
      stack([
        !options.readOnly ? (
          <Surface
            body={
              <Form
                command="save"
                id={formId}
                columns={3}
                scope="manufacturing-work-center"
                action={options.action}
                hidden={options.values?.id ? { id: options.values.id } : undefined}
                fields={workCenterFields(_, options.values)}
                errors={options.errors}
                submit={
                  editing ? _('manufacturing_backend.action.save') : _('manufacturing_backend.action.create')
                }
                submitVariant="primary"
                submitPlacement="external"
              />
            }
          />
        ) : null,
        options.queue ? (
          <Surface title={_('manufacturing_backend.queue.title')} body={queueTable(_, options.queue)} />
        ) : null,
      ]),
  }
}

export const workCenterFormScreen = (
  _: Translator,
  options: WorkCenterFormScreenOptions & { runtime?: FormPageProps },
  frame: Frame = {},
): TemplateResult => {
  const { body, ...page } = workCenterParts(_, null, options)
  return shell(
    _,
    page.title,
    <>
      <WorkCenterHelp lang={_.locale === 'en' ? 'en' : 'vi'} />
      {withFormPage(
        <RecordPage
          variant="operational"
          width="wide"
          context={null}
          scope="manufacturing-work-center-form-page"
          {...page}
          body={body()}
        />,
        options.runtime,
      )}
    </>,
    { ...frame, topbar: false, titled: false },
  )
}

/** The work center page as its route and the client router draw it. */
export const workCenterPageView = (
  _: Translator,
  frame: Frame,
  options: WorkCenterFormScreenOptions & { runtime?: FormPageProps },
) => workCenterFormScreen(_, options, frame)
