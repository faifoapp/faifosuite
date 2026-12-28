import { ConfirmDialog, LinkButton, Notice, RecordForm, Section, Stack, Text } from 'faifo-design'
import { ConfirmForm } from '../../../../../ui/confirm-form.tsx'
import { setupForm } from '../../setup-form.tsx'
import type { PropertySectionData } from '../data.ts'
import type { PropertyParts } from '../page.tsx'

type Information = Extract<PropertySectionData, { kind: 'information' }>

/** Setting up opens for guests, an open property stops, a stopped one is set up again. */
const NEXT = { setup: 'active', active: 'stopped', stopped: 'setup' } as const
const HINT = { active: 'openHint', stopped: 'stopHint', setup: 'reactivateHint' } as const
const LIFECYCLE_FORM = 'property-lifecycle-form'

/** Asked before the property opens, stops or is set up again. Guests, bookings and channels keep it open. */
const lifecycleDialog = ({ t, href, destination, page }: PropertyParts, requestKey: string) => {
  const { property, readiness } = page
  const { staying, upcoming, channels } = readiness
  const next = NEXT[property.lifecycle]
  const blocked = next === 'stopped' && staying + upcoming + (channels ?? 0) > 0
  const holding = (path: string) => destination(`${path}?property=${encodeURIComponent(property.id)}`)
  const counts = [`${t('staying')}: ${staying}`, `${t('upcoming')}: ${upcoming}`]
  if (channels !== undefined) counts.push(`${t('channels')}: ${channels}`)
  return (
    <>
      <ConfirmForm
        id={LIFECYCLE_FORM}
        action={href()}
        fields={{
          operation: 'lifecycle',
          lifecycle: next,
          expectedVersion: String(property.version),
          requestKey,
        }}
      />
      <ConfirmDialog
        id="property-lifecycle-confirm"
        title={t(`command.${next}`)}
        message={t(blocked ? 'stopBlocked' : HINT[next])}
        closeHref={href()}
        closeLabel={t('cancel')}
        confirmLabel={t(`command.${next}`)}
        confirmForm={LIFECYCLE_FORM}
        confirmDisabled={blocked}
        details={
          <Stack
            items={[
              <Text variant="bodySm">{counts.join(' · ')}</Text>,
              <LinkButton href={holding('/admin/hospitality/stays')} label={t('staying')} />,
              <LinkButton href={holding('/admin/hospitality/reservations')} label={t('upcoming')} />,
              channels === undefined ? null : (
                <LinkButton href={holding('/admin/hospitality/ota/connections')} label={t('channels')} />
              ),
            ]}
          />
        }
      />
    </>
  )
}

/** The profile, then how the property runs: what it has to sell, room inspection and whether it is open. */
export const PropertyInformation = (parts: PropertyParts & { section: Information }) => {
  const { t, url, href, page, section } = parts
  const { property, readiness } = page
  const { inspectionKey, lifecycleKey } = section
  return (
    <>
      <Stack
        divided
        items={[
          <Section
            id="property-information"
            title={t('information')}
            body={
              <Stack
                items={[
                  section.readOnly ? <Notice title={t('readOnly')} message={t('readOnlyHint')} /> : null,
                  setupForm(section.form),
                ]}
              />
            }
          />,
          <Section
            id="property-operation"
            title={t('operation')}
            body={
              <Stack
                items={[
                  <Text variant="bodySm">
                    {t('readiness', {
                      types: readiness.types,
                      rooms: readiness.rooms,
                      rates: readiness.rates,
                    })}
                  </Text>,
                  inspectionKey ? (
                    <RecordForm
                      action={href()}
                      method="post"
                      fields={[]}
                      submitLabel={t(property.inspectionRequired ? 'disableInspection' : 'enableInspection')}
                      hidden={{
                        operation: 'inspection',
                        propertyId: property.id,
                        expectedPropertyVersion: String(property.version),
                        expectedVersion: String(property.version),
                        requestKey: inspectionKey,
                        required: property.inspectionRequired ? '0' : '1',
                      }}
                    />
                  ) : null,
                  lifecycleKey ? (
                    <LinkButton
                      href={href({ dialog: 'lifecycle' })}
                      label={t(`command.${NEXT[property.lifecycle]}`)}
                    />
                  ) : null,
                ]}
              />
            }
          />,
        ]}
      />
      {lifecycleKey && url.searchParams.get('dialog') === 'lifecycle'
        ? lifecycleDialog(parts, lifecycleKey)
        : null}
    </>
  )
}
