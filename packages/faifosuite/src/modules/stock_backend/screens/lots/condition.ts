/** K28: what a lot is fit for today, read when shown and never stored. */
export type LotCondition =
  | 'archived'
  | 'quarantined'
  | 'depleted'
  | 'expired'
  | 'expiring'
  | 'valid'
  | 'noExpiry'
const DAY = 86_400_000
/**
 * A lot's condition at `now`: archived, then quarantined, then depleted (nothing on hand), then by its
 * dates. Its alert date says when it is expiring; without one, 90 days before it expires.
 */
export const lotCondition = (
  lot: { active?: unknown; quarantined?: unknown; expirationDate?: unknown; alertDate?: unknown },
  onHand: number,
  now: number,
): LotCondition => {
  if (lot.active === false) return 'archived'
  if (lot.quarantined === true) return 'quarantined'
  if (onHand <= 0) return 'depleted'
  const expires = lot.expirationDate ? Date.parse(String(lot.expirationDate)) : Number.NaN
  if (Number.isNaN(expires)) return 'noExpiry'
  if (expires <= now) return 'expired'
  const alert = lot.alertDate ? Date.parse(String(lot.alertDate)) : expires - 90 * DAY
  return (Number.isNaN(alert) ? expires - 90 * DAY : alert) <= now ? 'expiring' : 'valid'
}
