// Work left for the next shift. It never stops the date from closing.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { LinkButton, Stack, Surface, Text } from 'faifo-design'
import type { NightAuditDay } from '../data.ts'

const line = (label: string, href?: string) =>
  href ? <LinkButton href={href} label={label} /> : <Text variant="bodySm">{label}</Text>

export const nightAuditHandover = (_: Translator, day: NightAuditDay): TemplateResult => {
  const t = (key: string, params?: Record<string, unknown>) =>
    _(`hospitality_core.auditWorkbench.${key}`, params)
  const { noticeAttention, stockUnknown } = day.workbench
  return (
    <Surface
      title={t('handover')}
      body={
        <Stack
          items={[
            <Text variant="bodySm">{t('handoverHint')}</Text>,
            typeof noticeAttention === 'number'
              ? line(t('noticeAttention', { count: noticeAttention }), day.noticeHref)
              : line(t('noticeUnavailable')),
            typeof stockUnknown === 'number'
              ? line(t('stockUnknown', { count: stockUnknown }), day.stockHref)
              : null,
          ]}
        />
      }
    />
  )
}
