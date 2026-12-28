import type { Translator } from '@faifoapp/ketjs'
import { ModalSheet, RecordForm, stack } from '../../../../../ui/page-kit.ts'
import type { TiersPageData } from '../page.tsx'

/** Adds or edits one tier; archiving it is a form of its own. */
export const TierDialog = ({ _, data }: { _: Translator; data: TiersPageData }) => (
  <ModalSheet
    title={_(data.tier ? 'loyalty_backend.action.editTier' : 'loyalty_backend.action.addTier')}
    closeHref={data.closeHref}
    closeLabel={_('loyalty_backend.action.cancel')}
    presentation="dialog"
    body={stack([
      <RecordForm
        action={data.action}
        hidden={{
          action: 'tier',
          ...(data.tier ? { id: String(data.tier.id) } : {}),
        }}
        fields={data.tierFields ?? []}
        errors={data.tierErrors}
        submit={_('loyalty_backend.action.save')}
        submitVariant="primary"
        cancelHref={data.closeHref}
        cancelLabel={_('loyalty_backend.action.cancel')}
      />,
      ...(data.tier
        ? [
            <RecordForm
              action={data.action}
              hidden={{ action: 'toggle', id: String(data.tier.id) }}
              fields={[]}
              submit={_(
                data.tier.active ? 'loyalty_backend.action.archive' : 'loyalty_backend.action.restore',
              )}
              submitVariant="secondary"
            />,
          ]
        : []),
    ])}
  />
)
