// The addresses and the record kind of the payment methods screen, in one place.

export const PAYMENT_METHOD_PATH = '/admin/accounting/payment-methods'
/** Where the screen stood before it moved to accounting; it redirects, so saved links keep working. */
export const FORMER_PAYMENT_METHOD_PATH = '/admin/sales/payment-methods'
export const PAYMENT_METHOD_KIND = 'sale.paymentMethod'
export const PAYMENT_METHODS = ['cash', 'transfer', 'cod', 'card'] as const
