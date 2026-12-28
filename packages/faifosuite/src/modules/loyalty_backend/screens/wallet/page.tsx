import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  actionGroup,
  badge,
  DefinitionList,
  icon,
  inFrameScope,
  linkButton,
  RecordForm,
  RecordWorkspace,
  Section,
  stack,
  Surface,
  Tabs,
  type FormField,
} from '../../../../ui/page-kit.ts'
import { FormScreenFrame } from '../page-frame.tsx'
import { empty, figure, labelOf, ledgerTable, type AnyRow, walletStateBadge } from '../shared.tsx'

export type WalletPageData = { wallet: AnyRow; adjustFields: FormField[]; tab: string; errors: string[] }

/**
 * One wallet, as the person holding a support ticket about it needs to see it.
 *
 * The balance is three numbers, not one, and the difference between them is
 * usually the reason somebody is looking: `reserved` is points already promised
 * to an order in flight, so a guest told they have a balance and refused at the
 * till is being told about `available`. All three sit in the identity strip.
 *
 * The history is a tab rather than a third section down the page, because for a
 * wallet with a year of activity the adjustment form would otherwise sit below
 * hundreds of rows, out of reach of the person who came here to use it.
 */
export const walletPageView: ClientPageView<WalletPageData> = (
  _,
  frame,
  { wallet, adjustFields, tab, errors },
) => {
  const ledger = (wallet.ledger as AnyRow[] | undefined) ?? []
  const at = (query = '') => inFrameScope(frame, `/admin/loyalty/wallets/${String(wallet.id)}${query}`)
  const showLedger = tab === 'ledger'
  return (
    <FormScreenFrame
      translator={_}
      title={String(wallet.code)}
      help="wallet"
      frame={frame}
      body={
        <RecordWorkspace
          kicker={_('loyalty_backend.menu.wallets')}
          title={String(wallet.code)}
          subtitle={wallet.partnerName ? String(wallet.partnerName) : null}
          imageFallback={icon('wallet')}
          status={walletStateBadge(_, wallet)}
          badges={[
            badge(labelOf(_, 'walletUnit', wallet.unit), 'neutral', String(wallet.unit)),
            ...(wallet.programName ? [badge(String(wallet.programName), 'info')] : []),
          ]}
          summary={[
            {
              id: 'balance',
              label: _('loyalty_backend.field.balance'),
              value: figure(wallet.balance),
            },
            {
              id: 'available',
              label: _('loyalty_backend.field.available'),
              value: figure(wallet.available),
            },
            {
              id: 'reserved',
              label: _('loyalty_backend.field.reserved'),
              value: figure(wallet.reserved),
            },
          ]}
          navigation={
            <Tabs
              label={_('loyalty_backend.wallets.title')}
              items={[
                {
                  id: 'overview',
                  label: _('loyalty_backend.tab.overview'),
                  href: at(),
                  active: !showLedger,
                },
                {
                  id: 'ledger',
                  label: _('loyalty_backend.tab.ledger'),
                  href: at('?tab=ledger'),
                  active: showLedger,
                  count: ledger.length,
                },
              ]}
            />
          }
          body={
            showLedger
              ? ledger.length
                ? ledgerTable(_, ledger, { wallet: false, frame })
                : empty(_)
              : stack([
                  <Section
                    title={_('loyalty_backend.wallet.adjust')}
                    description={_('loyalty_backend.wallet.adjustHint')}
                    body={
                      <Surface
                        body={
                          <RecordForm
                            action={at()}
                            fields={adjustFields}
                            errors={errors}
                            submit={_('loyalty_backend.action.adjust')}
                            submitVariant="primary"
                          />
                        }
                      />
                    }
                  />,
                  // The last few entries, so the overview says what just
                  // happened without making anyone change tab to find out.
                  <Section
                    title={_('loyalty_backend.wallet.recent')}
                    body={
                      ledger.length ? ledgerTable(_, ledger.slice(0, 5), { wallet: false, frame }) : empty(_)
                    }
                  />,
                ])
          }
          asideLabel={_('loyalty_backend.wallet.about')}
          aside={stack([
            <Section
              title={_('loyalty_backend.wallet.about')}
              body={
                <DefinitionList
                  title={String(wallet.code)}
                  items={[
                    {
                      key: 'program',
                      term: _('loyalty_backend.field.program'),
                      value: String(wallet.programName ?? wallet.programId ?? '—'),
                    },
                    {
                      key: 'partner',
                      term: _('loyalty_backend.field.partner'),
                      value: String(wallet.partnerName ?? '—'),
                    },
                    {
                      key: 'unit',
                      term: _('loyalty_backend.field.unit'),
                      value: labelOf(_, 'walletUnit', wallet.unit),
                    },
                    {
                      key: 'entries',
                      term: _('loyalty_backend.wallet.entries'),
                      value: figure(ledger.length),
                    },
                    {
                      key: 'expires',
                      term: _('loyalty_backend.field.expiresAt'),
                      value: wallet.expiresAt
                        ? String(wallet.expiresAt).slice(0, 10)
                        : _('loyalty_backend.period.always'),
                    },
                  ]}
                />
              }
            />,
            <Section
              title={_('loyalty_backend.wallet.quickActions')}
              body={
                <Surface
                  body={actionGroup({
                    actions: [
                      linkButton({
                        label: _('loyalty_backend.tab.ledger'),
                        href: at('?tab=ledger'),
                        variant: 'secondary',
                      }),
                      // The same wallet's entries beside everyone else's, which is
                      // where a reconciliation question gets answered.
                      linkButton({
                        label: _('loyalty_backend.wallet.inLedger'),
                        href: inFrameScope(
                          frame,
                          `/admin/loyalty/ledger?wallet=${encodeURIComponent(String(wallet.id))}&period=all`,
                        ),
                        variant: 'tertiary',
                      }),
                    ],
                  })}
                />
              }
            />,
          ])}
        />
      }
    />
  )
}
