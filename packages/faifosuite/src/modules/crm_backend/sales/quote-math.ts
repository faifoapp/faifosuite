// A quote line's money, as the dialogs show it while the line is typed and as the server computes it.
export type QuoteAmounts = {
  quantity: number | string
  price: number | string
  discount?: number | string
  tax?: number | string
}
export type TaxMode = 'included' | 'excluded'

const entered = (line: QuoteAmounts) =>
  Math.round(
    (Number(line.quantity) || 0) * (Number(line.price) || 0) * (1 - (Number(line.discount) || 0) / 100),
  )
export const quoteNet = (line: QuoteAmounts, mode: TaxMode = 'excluded'): number =>
  mode === 'included' ? Math.round(entered(line) / (1 + (Number(line.tax) || 0) / 100)) : entered(line)
export const quoteTax = (line: QuoteAmounts, mode: TaxMode = 'excluded'): number =>
  mode === 'included'
    ? entered(line) - quoteNet(line, mode)
    : Math.round((quoteNet(line, mode) * (Number(line.tax) || 0)) / 100)
