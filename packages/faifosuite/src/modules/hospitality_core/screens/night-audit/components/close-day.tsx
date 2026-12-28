// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — a #1044 workbench whose ConfirmDialog submits a hand-written hidden form — needs a kit confirm form
// Closing the business date: why it cannot close yet, the question before it does, and what the run is doing.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Button, ConfirmDialog, LinkButton, Notice, Stack, Surface, Text } from 'faifo-design'
import { localHref, pageUrl, restingUrl, type NightAuditDay } from '../data.ts'

const FORM = 'hospitality-close-business-date'

const words = (_: Translator) => (key: string, params?: Record<string, unknown>) =>
  _(`hospitality_core.auditWorkbench.${key}`, params)

export const nightAuditClose = (_: Translator, day: NightAuditDay): TemplateResult => {
  const t = words(_)
  const { workbench: data } = day
  if (data.closing || data.runState === 'running' || data.runState === 'queued')
    return <Notice tone="info" title={t('running')} message={t('runningHint')} />
  if (data.runState === 'completed')
    return (
      <Notice tone="positive" title={t('completed')} message={t('completedHint', { date: day.auditDate })} />
    )
  const review = restingUrl(day.href)
  review.searchParams.set('step', 'preview')
  return (
    <Surface
      title={t('close')}
      body={
        <Stack
          items={[
            !data.canClose && (
              <Notice
                tone="warning"
                title={t('notReady')}
                message={
                  data.pending
                    ? t('pending', { count: data.pending })
                    : t('cutoff', { date: data.businessDate, timezone: data.timezone })
                }
              />
            ),
            data.canClose && day.canClose ? (
              <LinkButton href={localHref(review)} label={t('review')} variant="primary" />
            ) : (
              <Button label={t('review')} disabled />
            ),
          ]}
        />
      }
    />
  )
}

/** The question asked at `?step=preview`. Its form carries the revision and the key the page was read with. */
export const nightAuditConfirmation = (_: Translator, day: NightAuditDay): TemplateResult | null => {
  const t = words(_)
  const { workbench: data } = day
  if (pageUrl(day.href).searchParams.get('step') !== 'preview' || !data.canClose || !day.canClose) return null
  const action = localHref(restingUrl(day.href))
  return (
    <>
      <form id={FORM} action={action} method="post">
        <input type="hidden" name="operation" value="request-night-audit" autocomplete="off" />
        <input type="hidden" name="propertyId" value={day.propertyId} autocomplete="off" />
        <input type="hidden" name="auditDate" value={day.auditDate} autocomplete="off" />
        <input type="hidden" name="expectedVersion" value={String(data.propertyVersion)} autocomplete="off" />
        <input type="hidden" name="requestKey" value={day.requestKey} autocomplete="off" />
      </form>
      <ConfirmDialog
        id="hospitality-close-confirmation"
        title={t('close')}
        message={t('confirm', { date: day.auditDate })}
        confirmLabel={t('close')}
        confirmForm={FORM}
        closeHref={action}
        closeLabel={t('cancel')}
        details={<Text variant="bodySm">{t('irreversible')}</Text>}
      />
    </>
  )
}
