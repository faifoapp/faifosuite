import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import { missingSetup, rejection } from '../shared.tsx'

export type VendorPricePageData = {
  title: string
  /** The record island's markup: it renders the RecordPage, its title and actions. */
  island: string
  /** The field a refused native save named. */
  invalid: string | null
  /** What a new price still needs configured; null for a saved one. */
  setup: { pickingTypes: number; vendors: number } | null
}

export const vendorPricePageView = (_: Translator, frame: Frame, data: VendorPricePageData) =>
  shell(
    _,
    data.title,
    html`${rejection(_, data.invalid)}${data.setup ? missingSetup(_, data.setup) : null}${trustedMarkup(
      data.island,
    )}`,
    { ...frame, topbar: false, titled: false },
  )
