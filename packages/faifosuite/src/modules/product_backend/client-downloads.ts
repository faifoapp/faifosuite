import { IMPORT_EXPORT_PATH } from './screens/imports/paths.ts'
import { PRODUCT_LIST_PATH } from './screens/list/paths.ts'
import { VARIANT_EXPORT_PATH } from './screens/variants/paths.ts'

/** The Product addresses that answer a file; the shell knows them before the pages arrive. */
export const downloads = [`${PRODUCT_LIST_PATH}/export`, VARIANT_EXPORT_PATH, IMPORT_EXPORT_PATH]
