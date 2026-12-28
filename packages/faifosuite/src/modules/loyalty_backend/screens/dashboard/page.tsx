import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  CardGrid,
  DashboardPage,
  inFrameScope,
  Metric,
  Notice,
  shell,
  stack,
} from '../../../../ui/page-kit.ts'
import { helpFrame, loyaltyHelp } from '../help.tsx'
import { figure } from '../shared.tsx'

/** A total is absent for a reader who may not list those records, and null when only its count is closed. */
export type DashboardPageData = {
  programs?: number | null
  wallets?: number | null
  members?: number | null
  ledger?: number | null
}

export const dashboardPageView: ClientPageView<DashboardPageData> = (_, frame, stats) => {
  type DashboardCard = { id: string; title: string; value: number | null; href: string }
  const cards = [
    Object.hasOwn(stats, 'programs')
      ? {
          id: 'programs',
          title: _('loyalty_backend.menu.programs'),
          value: stats.programs ?? null,
          href: inFrameScope(frame, '/admin/loyalty/programs'),
        }
      : null,
    Object.hasOwn(stats, 'wallets')
      ? {
          id: 'wallets',
          title: _('loyalty_backend.menu.wallets'),
          value: stats.wallets ?? null,
          href: inFrameScope(frame, '/admin/loyalty/wallets'),
        }
      : null,
    Object.hasOwn(stats, 'members')
      ? {
          id: 'members',
          title: _('loyalty_backend.menu.memberships'),
          value: stats.members ?? null,
          href: inFrameScope(frame, '/admin/loyalty/memberships'),
        }
      : null,
    Object.hasOwn(stats, 'ledger')
      ? {
          id: 'ledger',
          title: _('loyalty_backend.menu.ledger'),
          value: stats.ledger ?? null,
          href: inFrameScope(frame, '/admin/loyalty/ledger'),
        }
      : null,
  ].filter((card): card is DashboardCard => card !== null)
  return shell(
    _,
    _('loyalty_backend.dashboard.title'),
    <DashboardPage
      variant="operational"
      frame={frame}
      title={_('loyalty_backend.dashboard.title')}
      body={
        <>
          {stack([
            <CardGrid
              items={cards}
              id={(item) => item.id}
              card={(item) => (
                <Metric
                  label={item.title}
                  value={item.value === null ? '—' : figure(item.value)}
                  href={item.href}
                />
              )}
            />,
            <Notice
              title={_('loyalty_backend.dashboard.ledgerTitle')}
              message={_('loyalty_backend.dashboard.ledgerHint')}
              tone="info"
            />,
          ])}
          {loyaltyHelp(_, 'dashboard')}
        </>
      }
    />,
    { ...helpFrame(_, frame), topbar: false },
  )
}
