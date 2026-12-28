import type { Translator } from '@faifoapp/ketjs'
import { CardGrid, ContentCard, DefinitionList, RecordForm } from '../../../../../ui/page-kit.ts'
import { labelOf, type AnyRow } from '../../shared.tsx'

/** The rewards one program offers on the order, each with the button that redeems it. */
export const RewardCards = ({
  _,
  action,
  programId,
  rewards,
}: {
  _: Translator
  action: string
  programId: unknown
  rewards: AnyRow[]
}) => (
  <CardGrid
    items={rewards}
    id={(reward) => String(reward.rewardId)}
    card={(reward) => (
      <ContentCard
        title={String(reward.description)}
        summary={labelOf(_, 'rewardType', reward.rewardType)}
        body={
          <DefinitionList
            title={_('loyalty_backend.order.rewardDetails')}
            items={[
              {
                key: 'points',
                term: _('loyalty_backend.field.requiredPoints'),
                value: String(reward.requiredPoints),
              },
              {
                key: 'discount',
                term: _('loyalty_backend.field.discount'),
                value: String(reward.discountAmount),
              },
            ]}
          />
        }
        actions={
          <RecordForm
            action={action}
            hidden={{
              action: 'reward',
              programId: String(programId),
              rewardId: String(reward.rewardId),
            }}
            fields={[]}
            layout="inline"
            submit={_('loyalty_backend.action.applyReward')}
            submitVariant="primary"
          />
        }
      />
    )}
  />
)
