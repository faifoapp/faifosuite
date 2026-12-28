// The grid island's browser entry: Faifo Design's grid, and four things it does not do by itself.
import { faifoGrid as designGrid } from 'faifo-design'
import type { FaifoGridApi, FaifoGridIslandConfig } from 'faifo-design'
import { exactGridNumbers, finerMoney, gridEditorText } from '../grid-number.ts'

/** The language of each grid, by the island's id. */
const locales = new Map<string, string>()
/** The settings of each grid with money columns, by the island's id. */
const moneyGrids = new Map<string, FaifoGridIslandConfig>()

/** The grid, with the columns marked `GRID_NUMBER` read and shown digit for digit. */
export const faifoGrid: typeof designGrid = (props, onChange) => {
  const config = props.config as FaifoGridIslandConfig
  locales.set(String(props.id), config.locale ?? 'vi')
  const money = config.columns.some((column) => 'digits' in column)
  if (money) moneyGrids.set(String(props.id), config)
  return designGrid(
    { ...props, config: exactGridNumbers(config) },
    money
      ? (event) => {
          moneyChecks.get(String(props.id))?.(event.cells)
          onChange?.(event)
        }
      : onChange,
  )
}

/** The money check of each mounted grid, by the island's id. */
const moneyChecks = new Map<string, (changed: readonly { id: string; key: string }[]) => void>()

/**
 * Marks money finer than its currency at the cell, typed, pasted or carried back by a refused form. The
 * grid takes no check of its own from an island's columns, so the reason is given as the server's are:
 * the value stays in the cell and the form is not sent. What the server said of a cell stands until the
 * cell changes. Belongs in Faifo Design, as a column's number of decimals.
 */
const checkMoney = (id: string, grid: FaifoGridApi, config: FaifoGridIslandConfig): void => {
  const said = new Map(Object.entries(config.errors ?? {}).map(([row, cells]) => [row, { ...cells }]))
  const check = (changed: readonly { id: string; key: string }[]): void => {
    for (const cell of changed) delete said.get(cell.id)?.[cell.key]
    const errors = finerMoney(config, grid.changes())
    for (const [row, cells] of said) errors[row] = { ...errors[row], ...cells }
    grid.setErrors(errors)
  }
  moneyChecks.set(id, check)
  check([])
}

/**
 * Opens a number held as text in the reader's language. The grid writes a number so by itself, but puts
 * text in the editor as it is held, with a decimal point.
 */
const localizeEditor = (event: FocusEvent): void => {
  if (!(event.target instanceof HTMLInputElement)) return
  if (!event.target.matches('[data-ui="fg-editor"][inputmode="decimal"]')) return
  const locale = locales.get(event.target.closest('[data-ui="faifo-grid-island"]')?.id ?? '')
  if (locale && /^-?\d+\.\d+$/u.test(event.target.value))
    event.target.value = gridEditorText(event.target.value, locale)
}

/**
 * Keeps refused text in its number cell when focus leaves the grid. The grid marks "abc" as no number
 * as the press lands on a save button, then drops it as focus moves there, so the form is sent with the
 * old value and nothing said. With the editor left open, the grid's own check stops the form at that
 * cell. Belongs in Faifo Design; remove this entry once its grid keeps the editor open.
 */
const keepRefusedNumber = (event: FocusEvent): void => {
  if (!(event.target instanceof HTMLInputElement)) return
  if (event.target.matches('[data-ui="fg-editor"][inputmode="decimal"][aria-invalid="true"]'))
    event.stopPropagation()
}
// The document captures ahead of every grid, whichever is mounted when.
document.addEventListener('faifo:grid-ready', (event) => {
  const id = event.target instanceof HTMLElement ? event.target.id : ''
  const config = moneyGrids.get(id)
  if (config) checkMoney(id, (event as CustomEvent<{ grid: FaifoGridApi }>).detail.grid, config)
})
document.addEventListener('focusin', localizeEditor, true)
document.addEventListener('focusout', keepRefusedNumber, true)
