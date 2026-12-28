import { GuideDrawer } from '../../period/guide-drawer.tsx'
import { productAnalysisHelp } from '../help-content.ts'

// The guide describes ../view.tsx, sale.productSales in ../../../../sale/pricing/product-sales.ts and
// the /admin/sales/analysis route with a product, in ../../analysis/routes.ts; change it with them.

/** The guide's drawer, beside one product's sales in the content slot. */
export const ProductAnalysisHelp = ({ lang }: { lang: 'vi' | 'en' }) => (
  <GuideDrawer id="sale-analysis-help" lang={lang} guide={productAnalysisHelp[lang]} />
)
