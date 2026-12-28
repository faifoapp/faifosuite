// Guests expected on the date who have not come: each is held overnight or marked as a no-show.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { LinkButton, Notice, RecordForm, Section, Stack, Surface, Text } from 'faifo-design'
import { guaranteeHref, localHref, restingUrl, type NightAuditArrival, type NightAuditDay } from '../data.ts'

const SETTLED = ['running', 'queued', 'completed']

const guaranteeRepair = (_: Translator, day: NightAuditDay, arrival: NightAuditArrival) => (
  <Notice
    tone="warning"
    title={_('hospitality_core.auditWorkbench.guaranteeInvalid')}
    message={_('hospitality_core.auditWorkbench.guaranteeInvalidHint')}
    actions={
      day.canRepairGuarantee ? (
        <LinkButton
          href={guaranteeHref(day, arrival.id)}
          label={_('hospitality_core.auditWorkbench.repairGuarantee')}
        />
      ) : undefined
    }
  />
)

const choiceForm = (_: Translator, day: NightAuditDay, arrival: NightAuditArrival) => {
  const t = (key: string) => _(`hospitality_core.auditWorkbench.${key}`)
  const refused = day.draft?.reservationId === arrival.id ? day.draft : undefined
  return (
    <RecordForm
      action={localHref(restingUrl(day.href))}
      method="post"
      submitLabel={t('saveChoice')}
      unsavedPrompt={_('hospitality_core.form.discardDraft')}
      initialDraft={!!refused}
      errors={refused ? [t('choiceRefused')] : undefined}
      hidden={{
        operation: 'decide-arrival',
        propertyId: day.propertyId,
        reservationId: arrival.id,
        auditDate: day.auditDate,
        expectedVersion: String(arrival.version),
        requestKey: `${day.requestKey}:${arrival.id}`,
      }}
      fields={[
        {
          id: `arrival-choice-${arrival.id}`,
          name: 'choice',
          label: t('choice'),
          type: 'select',
          layout: 'inline',
          value: refused ? refused.choice : (arrival.choice ?? ''),
          error: refused ? t('choiceRefused') : undefined,
          required: true,
          options: [
            { value: '', label: t('choose') },
            { value: 'hold', label: t('hold') },
            { value: 'no_show', label: t('noShow') },
          ],
        },
      ]}
    />
  )
}

const chosen = (choice: string | null) =>
  choice === 'hold' ? 'hold' : choice === 'no_show' ? 'noShow' : 'undecided'

export const nightAuditArrivals = (_: Translator, day: NightAuditDay): TemplateResult => {
  const { arrivals, closing, runState } = day.workbench
  const open = day.canDecide && !closing && !SETTLED.includes(runState ?? '')
  return (
    <Surface
      title={_('hospitality_core.auditWorkbench.arrivals')}
      body={
        <Stack
          divided
          items={[
            arrivals.length ? (
              arrivals.map((arrival) => (
                <Section
                  title={`${arrival.code} · ${arrival.guest}`}
                  body={
                    <Stack
                      items={[
                        <Text variant="bodySm">
                          {_(`hospitality_core.auditWorkbench.guarantee.${arrival.guaranteeKind}`)}
                        </Text>,
                        arrival.guaranteeValid === false ? guaranteeRepair(_, day, arrival) : null,
                        open && arrival.editable && arrival.guaranteeValid !== false ? (
                          choiceForm(_, day, arrival)
                        ) : (
                          <Text variant="bodySm">
                            {_(`hospitality_core.auditWorkbench.${chosen(arrival.choice)}`)}
                          </Text>
                        ),
                      ]}
                    />
                  }
                />
              ))
            ) : (
              <Text variant="bodySm">{_('hospitality_core.auditWorkbench.noArrivals')}</Text>
            ),
          ]}
        />
      }
    />
  )
}
