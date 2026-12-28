// The property and business date the page is about: a GET form, so the choice is in the address.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { RecordForm, Surface } from 'faifo-design'
import { hospitalityExecutionFields } from '../../scoped-href.ts'
import { NIGHT_AUDIT_PATH, pageUrl, type NightAuditData } from '../data.ts'

export const nightAuditSelection = (
  _: Translator,
  { properties, auditDate, today, href, locale }: NightAuditData,
  propertyId: string,
): TemplateResult => (
  <Surface
    title={_('hospitality_core.nightAudit.section.selection')}
    body={
      <RecordForm
        id="hospitality-audit-selection"
        action={NIGHT_AUDIT_PATH}
        method="get"
        submitLabel={_('hospitality_core.nightAudit.action.preview')}
        submitVariant="secondary"
        hidden={{ ...hospitalityExecutionFields(pageUrl(href)), lang: locale }}
        fields={[
          {
            id: 'hospitality-audit-property',
            name: 'property',
            label: _('hospitality_core.menu.properties'),
            type: 'select',
            value: propertyId,
            options: properties.map(({ id, code, name }) => ({
              value: id,
              label: code ? `${code} · ${name}` : name,
            })),
            required: true,
            layout: 'inline',
          },
          {
            id: 'hospitality-audit-date',
            name: 'auditDate',
            label: _('hospitality_core.nightAudit.field.auditDate'),
            type: 'date',
            width: 'sm',
            layout: 'inline',
            value: auditDate,
            max: today,
            required: true,
          },
        ]}
      />
    }
  />
)
