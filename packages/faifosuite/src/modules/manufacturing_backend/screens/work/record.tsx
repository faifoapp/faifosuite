import { badge, dataTable, LinkButton, shell, stack, type Frame } from '../../../../ui/page-kit.ts'
import { formatDateTime } from '../../../../ui/format.ts'
import { formCluster as FormCluster } from '../../../../ui/form.tsx'
import { RecordPage } from '../../../../ui/record-page.tsx'
import { notice as Notice } from '../../../../ui/state.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { DescriptionList, Surface } from 'faifo-design'
import { WorkOrderHelp } from './help.tsx'
import { pageForms, type PageFormState, type PageParts } from '../components/page-forms.tsx'
import { type FormPageProps, withFormPage } from '../components/page-runtime.tsx'

const workTone = (state: string): 'positive' | 'warning' | 'info' | 'neutral' =>
  state === 'done' ? 'positive' : state === 'in_progress' ? 'warning' : state === 'ready' ? 'info' : 'neutral'

const workBadge = (_: Translator, state: string) =>
  badge(
    _.resolves(`manufacturing_backend.workState.${state}`)
      ? _(`manufacturing_backend.workState.${state}`)
      : state,
    workTone(state),
    state,
  )

export type WorkOrderPageOptions = {
  row: Record<string, unknown>
  action: string
  /** The list of operations, as the reader left it. */
  backHref: string
  orderHref: string
  errors?: readonly string[]
  /**
   * What the reader may do: run the operation (start/pause/finish), take it for themselves, give
   * it to someone, and on the last operation book finished goods.
   */
  may: { work: boolean; assign: boolean; take: boolean; output: boolean }
  /** The order's unit, and the weighing the BOM asks for, for the last operation's output form. */
  unit?: string
  weigh?: { unitWeight: string; tolerance: string } | null
  /** Values to show again after a refusal. */
  values?: Record<string, string>
}

/** One operation: run it by state, finish it with the minutes it took, give it to someone. */
export const workOrderParts = (
  _: Translator,
  formState: PageFormState | null,
  options: WorkOrderPageOptions,
): PageParts => {
  const { Form, Actions } = pageForms(formState, options.row.version)
  const { row, action, may } = options
  const state = String(row.state)
  const open = ['pending', 'ready', 'in_progress', 'paused'].includes(state)
  const actions =
    may.work && (state === 'ready' || state === 'paused')
      ? [
          {
            value: 'start',
            label: _(
              state === 'paused'
                ? 'manufacturing_backend.action.resume'
                : 'manufacturing_backend.action.start',
            ),
            variant: 'primary' as const,
          },
        ]
      : may.take && open && state !== 'in_progress'
        ? [{ value: 'take', label: _('manufacturing_backend.work.take'), variant: 'secondary' as const }]
        : []
  const running = state === 'in_progress'
  const runMinutes = (name: string, label: string) => ({
    name,
    label,
    type: 'number' as const,
    required: true,
    step: '1',
    value: options.values?.[name] ?? '',
    span: 'half' as const,
  })
  const runs = (row.runs as Array<Record<string, unknown>> | undefined) ?? []
  const skilled = (row.operators as Array<Record<string, unknown>> | undefined) ?? []
  // Whoever has the operation stays a choice though no skill of theirs is recorded; else saving would drop them.
  const operators =
    row.operatorId && !skilled.some((operator) => operator.id === row.operatorId)
      ? [{ id: row.operatorId, name: row.operatorName, level: null }, ...skilled]
      : skilled
  const title = `${String(row.productionName)} · ${String(row.name)}`
  return {
    title,
    status: workBadge(_, state),
    actions: (
      <FormCluster
        label={_('manufacturing_backend.work.title')}
        forms={[
          <LinkButton
            label={_('manufacturing_backend.action.back')}
            href={options.backHref}
            variant="secondary"
          />,
          <LinkButton
            label={_('manufacturing_backend.work.openOrder')}
            href={options.orderHref}
            variant="tertiary"
          />,
          ...(actions.length ? [<Actions action={action} actions={actions} />] : []),
        ]}
      />
    ),
    body: () =>
      stack([
        options.errors?.length ? (
          <Notice
            tone="danger"
            title={_('manufacturing_backend.error.invalid')}
            message={options.errors.join(' · ')}
          />
        ) : null,
        state === 'pending' ? (
          <Notice
            tone="info"
            title={_('manufacturing_backend.workState.pending')}
            message={_('manufacturing_backend.work.pendingHint')}
          />
        ) : null,
        <Surface
          title={_('manufacturing_backend.work.operator')}
          body={stack([
            <DescriptionList
              label={_('manufacturing_backend.work.title')}
              items={[
                {
                  id: 'center',
                  label: _('manufacturing_backend.work.center'),
                  value: String(row.workCenterName ?? '—'),
                },
                {
                  id: 'minutes',
                  label: _('manufacturing_backend.work.minutes'),
                  value: String(row.durationExpected),
                },
              ]}
            />,
            <Notice
              tone={row.operatorName ? 'info' : 'warning'}
              title={String(row.operatorName ?? _('manufacturing_backend.work.unassigned'))}
              message={
                row.skill
                  ? _('manufacturing_backend.work.skillHint', {
                      skill: _.resolves(`manufacturing_backend.skill.${String(row.skill)}`)
                        ? _(`manufacturing_backend.skill.${String(row.skill)}`)
                        : String(row.skill),
                    })
                  : _('manufacturing_backend.work.anyoneHint')
              }
            />,
            may.take && open && running ? (
              <Form
                command="take"
                columns={3}
                id="manufacturing-work-take"
                action={action}
                hidden={{ action: 'take' }}
                fields={[runMinutes('minutes', _('manufacturing_backend.work.previousMinutes'))]}
                submit={_('manufacturing_backend.work.take')}
                submitVariant="secondary"
              />
            ) : null,
            may.assign && open ? (
              <Form
                command="assign"
                columns={3}
                id="manufacturing-work-assign"
                action={action}
                hidden={{ action: 'assign' }}
                fields={[
                  ...(running
                    ? [runMinutes('assignMinutes', _('manufacturing_backend.work.previousMinutes'))]
                    : []),
                  {
                    name: 'operatorId',
                    label: _('manufacturing_backend.work.assignTo'),
                    type: 'select',
                    value: options.values?.operatorId ?? String(row.operatorId ?? ''),
                    options: [
                      { value: '', label: _('manufacturing_backend.work.unassigned') },
                      ...operators.map((operator) => ({
                        value: String(operator.id),
                        label:
                          operator.level == null
                            ? String(operator.name)
                            : `${String(operator.name)} · ${_('manufacturing_backend.work.level', {
                                level: String(operator.level),
                              })}`,
                      })),
                    ],
                  },
                ]}
                submit={_('manufacturing_backend.work.assign')}
                submitVariant="secondary"
              />
            ) : null,
          ])}
        />,
        may.work && running ? (
          <Surface
            title={_('manufacturing_backend.action.pause')}
            body={
              <Form
                command="pause"
                columns={3}
                id="manufacturing-work-pause"
                action={action}
                hidden={{ action: 'pause' }}
                fields={[runMinutes('pauseMinutes', _('manufacturing_backend.work.runMinutes'))]}
                submit={_('manufacturing_backend.action.pause')}
                submitVariant="secondary"
              />
            }
          />
        ) : null,
        may.work && (state === 'in_progress' || state === 'paused') ? (
          <Surface
            title={_('manufacturing_backend.action.finish')}
            body={
              <Form
                command="finish"
                columns={3}
                id="manufacturing-work-finish"
                action={action}
                hidden={{ action: 'finish' }}
                fields={[
                  {
                    name: 'actualMinutes',
                    label: _('manufacturing_backend.work.actualMinutes'),
                    type: 'number',
                    required: true,
                    step: '1',
                    value: options.values?.actualMinutes ?? '',
                    span: 'half',
                  },
                  {
                    name: 'loss',
                    label: _('manufacturing_backend.work.loss', { unit: options.unit ?? '' }),
                    type: 'decimal',
                    value: options.values?.loss ?? '',
                    span: 'half',
                  },
                  {
                    name: 'note',
                    label: _('manufacturing_backend.work.note'),
                    type: 'textarea',
                    span: 'full',
                    value: options.values?.note ?? '',
                  },
                ]}
                submit={_('manufacturing_backend.action.finish')}
                submitVariant="primary"
              />
            }
          />
        ) : null,
        may.output &&
        row.last &&
        ['ready', 'in_progress', 'paused', 'done'].includes(state) &&
        ['confirmed', 'in_progress'].includes(String(row.productionState)) ? (
          <Surface
            title={_('manufacturing_backend.output.title')}
            body={stack([
              <Notice
                tone="info"
                title={_('manufacturing_backend.output.made', {
                  produced: String(row.quantityProduced ?? 0),
                  planned: String(row.productQty),
                  unit: options.unit ?? '',
                })}
                message={_('manufacturing_backend.work.lastHint')}
              />,
              <Form
                command="output"
                columns={3}
                id="manufacturing-work-output"
                action={action}
                hidden={{ action: 'output', productionVersion: String(row.productionVersion ?? '') }}
                fields={[
                  {
                    name: 'quantity',
                    label: _('manufacturing_backend.output.quantity', { unit: options.unit ?? '' }),
                    type: 'decimal',
                    required: true,
                    value: options.values?.quantity ?? '',
                    span: 'half',
                  },
                  {
                    name: 'lotName',
                    label: _('manufacturing_backend.output.lot'),
                    value: options.values?.lotName ?? '',
                    help: _('manufacturing_backend.output.lotHelp'),
                    span: 'half',
                  },
                  ...(options.weigh
                    ? [
                        {
                          name: 'weight',
                          label: _('manufacturing_backend.output.weight'),
                          type: 'decimal' as const,
                          required: true,
                          value: options.values?.weight ?? '',
                          help: _('manufacturing_backend.output.weightHelp', options.weigh),
                          span: 'half' as const,
                        },
                      ]
                    : []),
                ]}
                submit={_('manufacturing_backend.output.record')}
                submitVariant="primary"
              />,
            ])}
          />
        ) : null,
        runs.length ? (
          <Surface
            title={_('manufacturing_backend.work.runs')}
            body={dataTable(_, {
              rows: runs,
              id: (run) => String(run.id),
              columns: [
                {
                  key: 'operator',
                  label: _('manufacturing_backend.work.operator'),
                  cell: (run) => String(run.operatorName ?? _('manufacturing_backend.work.unassigned')),
                  priority: 'primary',
                },
                {
                  key: 'startedAt',
                  label: _('manufacturing_backend.work.startedAt'),
                  cell: (run) =>
                    formatDateTime(_.locale, Date.parse(String(run.startedAt)), {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    }),
                },
                {
                  key: 'minutes',
                  label: _('manufacturing_backend.work.runMinutes'),
                  cell: (run) =>
                    run.stoppedAt ? String(run.minutes ?? 0) : _('manufacturing_backend.work.running'),
                  align: 'end',
                },
              ],
            })}
          />
        ) : null,
        state === 'done' ? (
          <Notice
            tone="positive"
            title={_('manufacturing_backend.work.took', { minutes: String(row.durationActual) })}
            message={[
              String(row.note ?? '') || _('manufacturing_backend.work.noNote'),
              row.loss == null
                ? ''
                : _('manufacturing_backend.work.lossDone', {
                    loss: String(row.loss),
                    unit: options.unit ?? '',
                  }),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ) : null,
      ]),
  }
}

/** The operation page as its route and the client router draw it. */
export const workOrderScreen = (
  _: Translator,
  frame: Frame,
  options: WorkOrderPageOptions & { runtime?: FormPageProps },
): TemplateResult => {
  const { body, ...page } = workOrderParts(_, null, options)
  return shell(
    _,
    page.title,
    <>
      <WorkOrderHelp lang={_.locale === 'en' ? 'en' : 'vi'} />
      {withFormPage(
        <RecordPage
          variant="operational"
          width="wide"
          context={null}
          scope="manufacturing-work-order-page"
          // The order's name and the operation's: two lines on a phone.
          titleLines={2}
          {...page}
          body={body()}
        />,
        options.runtime,
      )}
    </>,
    { ...frame, topbar: false, titled: false },
  )
}
