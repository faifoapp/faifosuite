/** What a search bar asks for besides its text. */
type SearchInput = {
  filters: readonly string[]
  groupBy: readonly string[]
  customFilters: ReadonlyArray<{ field: string; operator: string; value: string }>
  favoriteId: string | null
}
type Move = (history: 'push' | 'replace') => boolean
/** What made the bar ask, as Faifo Design's SearchFilter names it. */
export type SearchSource = 'typing' | 'submit' | 'filter'

/**
 * One history entry for one run of typing in a list's search bar. The run's first new address adds the
 * entry and its later ones replace it; Enter, a filter, a link of the list or a move through history ends
 * the run, so Back returns to the search that was shown.
 */
export function typedHistory() {
  let run = 0
  /** The run whose entry is on top of history; null when no typing added it. */
  let owner: number | null = null
  let shape: string | null = null
  /** How many times the reader has moved on by a link or through history. */
  let left = 0
  return {
    /**
     * Call as the bar asks, before waiting for the answer: a submit ends its run even when its request is
     * dropped. The result takes the move to make once the answer is in, and drops it when the
     * reader has moved on since; `go` answers whether it added an entry.
     */
    ask: (input: SearchInput, source: SearchSource) => {
      const mine = run
      const from = left
      const byText = source !== 'filter'
      if (source === 'submit') run++
      const next = JSON.stringify([
        input.filters,
        input.groupBy,
        input.customFilters.map((rule) => [rule.field, rule.operator, rule.value]),
        input.favoriteId,
      ])
      return (go: Move) => {
        // Asked of the list as it was before the reader moved on: the answer would undo that move.
        if (left !== from) return
        const textOnly = byText && (shape === null || shape === next)
        shape = next
        if (go(textOnly && owner === mine ? 'replace' : 'push')) owner = textOnly ? mine : null
      }
    },
    /** The reader followed a link of the list or moved through history: what is typed next is a search of its own. */
    end: () => {
      left++
      run++
      owner = null
      shape = null
    },
  }
}
