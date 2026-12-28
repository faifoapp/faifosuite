import type { TemplateResult } from '@faifoapp/ketjs-view'

/** The choice a menu shows on its trigger while it changes on its own: short values keep one width. */
export const MenuValue = ({ text }: { text: string }): TemplateResult => (
  <span style="display: inline-block; min-inline-size: 3.5rem; font-variant-numeric: tabular-nums">
    {text}
  </span>
)
