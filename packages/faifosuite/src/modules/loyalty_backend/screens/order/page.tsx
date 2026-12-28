import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  inFrameScope,
  linkButton,
  Notice,
  RecordForm,
  RecordScreen,
  Section,
  stack,
  Surface,
} from '../../../../ui/page-kit.ts'
import { helpFrame, loyaltyHelp } from '../help.tsx'
import { RewardCards } from './components/reward-cards.tsx'
import { empty, type AnyRow } from '../shared.tsx'

export type OrderLoyaltyPageData = {
  channel: 'sale' | 'pos'
  orderId: string
  orderName: string
  backHref: string
  result: AnyRow
  errors: string[]
}

/** What one order earns and may redeem, and the code box that adds a coupon or a wallet to it. */
export const orderLoyaltyPageView: ClientPageView<OrderLoyaltyPageData> = (_, frame, options) => {
  const programs = (options.result.programs as AnyRow[] | undefined) ?? []
  const action = inFrameScope(frame, `/admin/loyalty/orders/${options.channel}/${options.orderId}`)
  return (
    <RecordScreen
      translator={_}
      title={_('loyalty_backend.order.title', { order: options.orderName })}
      frame={helpFrame(_, frame)}
      body={
        <>
          {stack([
            linkButton({
              label: _('loyalty_backend.action.backOrder'),
              href: options.backHref,
              variant: 'tertiary',
            }),
            ...(options.errors.length
              ? [
                  <Notice
                    title={_('loyalty_backend.validation.title')}
                    message={options.errors.join(' · ')}
                    tone="danger"
                  />,
                ]
              : []),
            <Section
              title={_('loyalty_backend.order.code')}
              body={
                <Surface
                  body={
                    <RecordForm
                      action={action}
                      hidden={{ action: 'code' }}
                      fields={[
                        {
                          name: 'code',
                          label: _('loyalty_backend.field.code'),
                          required: true,
                        },
                      ]}
                      submit={_('loyalty_backend.action.applyCode')}
                      submitVariant="primary"
                    />
                  }
                />
              }
            />,
            ...(programs.length
              ? programs.map((program) => {
                  const rewards = (program.rewards as AnyRow[] | undefined) ?? []
                  return (
                    <Section
                      title={String(program.programName)}
                      description={_('loyalty_backend.order.pointsEarned', {
                        points: String(program.points),
                      })}
                      body={stack([
                        ...(program.ineligibleReasons && (program.ineligibleReasons as unknown[]).length
                          ? [
                              <Notice
                                title={_('loyalty_backend.order.ineligible')}
                                message={(program.ineligibleReasons as unknown[]).map(String).join(' · ')}
                                tone="warning"
                              />,
                            ]
                          : []),
                        ...(rewards.length
                          ? [
                              <RewardCards
                                _={_}
                                action={action}
                                programId={program.programId}
                                rewards={rewards}
                              />,
                            ]
                          : [empty(_)]),
                        <RecordForm
                          action={action}
                          hidden={{
                            action: 'remove',
                            programId: String(program.programId),
                          }}
                          fields={[]}
                          submit={_('loyalty_backend.action.removeReward')}
                          submitVariant="destructive"
                        />,
                      ])}
                    />
                  )
                })
              : [empty(_)]),
          ])}
          {loyaltyHelp(_, 'order')}
        </>
      }
    />
  )
}
