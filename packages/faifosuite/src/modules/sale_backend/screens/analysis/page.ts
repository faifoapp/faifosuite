import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import { productAnalysisShell } from '../product-analysis/shell.tsx'
import { analysisShell } from './shell.tsx'

export type AnalysisPageData = { href: string; product: { href: string | null } | null }

/** One address, two pages: the company's analysis, or one product's (`?templateId=`). */
export const analysisPageView = (_: Translator, frame: Frame, { href, product }: AnalysisPageData) =>
  product
    ? productAnalysisShell(_, frame, new URL(href), product.href)
    : analysisShell(_, frame, new URL(href))
