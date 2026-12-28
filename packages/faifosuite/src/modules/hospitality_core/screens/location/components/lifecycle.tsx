import { ConfirmDialog } from 'faifo-design'
import { ConfirmForm } from '../../../../../ui/confirm-form.tsx'
import { linkButton, Section } from '../../../../../ui/page-kit.ts'
import type { LocationParts } from '../page.tsx'

/** Archive or restore. One still holding floors or rooms in use shows the question but cannot be confirmed. */
export const LocationLifecycle = ({
  _,
  t,
  url,
  href,
  page,
  requestKey,
}: LocationParts & { requestKey: string }) => {
  const { kind, active, property } = page
  const decision = active ? 'archive' : 'restore'
  const label = t(`action.${decision}`)
  const form = `${kind}-lifecycle-form`
  // A refused submit is drawn at the command's address; the dialog belongs to the record's own.
  const path = url.pathname.replace(/\/archive$/u, '')
  const address = (confirm?: string) => {
    const query = new URLSearchParams(url.search)
    query.delete('confirm')
    if (confirm) query.set('confirm', confirm)
    return query.size ? `${path}?${query}` : path
  }
  return (
    <>
      <Section
        title={t('section.lifecycle')}
        description={t('section.lifecycleHint')}
        body={linkButton({
          label,
          href: address(decision),
          variant: active ? 'destructive' : 'secondary',
        })}
      />
      {url.searchParams.get('confirm') === decision ? (
        <>
          <ConfirmForm
            id={form}
            action={href(`${path}/archive`, {})}
            fields={{
              action: decision,
              propertyId: property.id,
              expectedVersion: String(page.version),
              expectedPropertyVersion: String(property.version),
              requestKey,
            }}
          />
          <ConfirmDialog
            id={`${kind}-lifecycle-confirm`}
            title={label}
            message={
              active ? t('section.lifecycleHint') : _('hospitality_core.propertyWorkbench.restoreHint')
            }
            closeHref={address()}
            closeLabel={_('hospitality_core.action.cancel')}
            confirmLabel={label}
            confirmForm={form}
            confirmDisabled={active && page.activeFloors + page.activeRooms > 0}
          />
        </>
      ) : null}
    </>
  )
}
