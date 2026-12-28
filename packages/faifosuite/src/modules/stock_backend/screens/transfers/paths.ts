import { stockRecordHref } from '../../record-navigation.ts'

export const TRANSFERS_PATH = '/admin/stock/transfers'

/** A transfer's page; `null` creates one. */
export const transferHref = (url: URL, id: string | null): string => stockRecordHref(url, TRANSFERS_PATH, id)
