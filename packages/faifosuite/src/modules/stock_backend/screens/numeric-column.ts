/** Quantities and money line up on their last digit; every other column starts at its edge. */
export const numericAlign = (kind: string | undefined) =>
  kind === 'number' || kind === 'currency' ? { align: 'end' as const } : {}
