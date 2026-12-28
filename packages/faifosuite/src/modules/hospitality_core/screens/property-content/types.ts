/** One form of the tab as plain data: where it posts and the hidden fields its command needs. */
export type ContentCommand = { action: string; fields: Record<string, string> }

export type ContentLocaleRow = {
  id: string
  locale: string
  title: string
  description: string
  editHref?: string
  removeHref?: string
}

export type ContentImageCard = {
  id: string
  src: string
  category: string
  caption: string
  primary: boolean
  /** Present only when this viewer may run the command on this image. */
  makePrimary?: ContentCommand
  moveUp?: ContentCommand
  moveDown?: ContentCommand
  editHref?: string
  removeHref?: string
}

/** What the visitor typed in a refused image form, or the values the form starts from. */
export type ContentImageDraft = { category: string; caption: string; kept: boolean }

export type ContentDialog =
  | { kind: 'locale-remove'; locale: string; command: ContentCommand }
  | { kind: 'image-upload'; draft: ContentImageDraft; command: ContentCommand }
  | { kind: 'image-edit'; draft: ContentImageDraft; command: ContentCommand }
  | { kind: 'image-remove'; name: string; category: string; primary: boolean; command: ContentCommand }

/**
 * The Content tab of a property, or of one of its room types, as JSON. The server decides every address and
 * every command; a command the viewer may not run is absent.
 */
export type PropertyContentData = {
  /** The tab without a dialog open. */
  href: string
  missing: Array<{ code: string; name?: string }>
  locales: ContentLocaleRow[]
  newLocaleHref?: string
  /** Shown while the Vietnamese text is still missing. */
  defaultLocaleHref?: string
  gallery: {
    name: string
    readable: boolean
    required: number
    uploadHref?: string
    targets: Array<{ href: string; name: string | null; images: number }>
    images: ContentImageCard[]
  }
  dialog: ContentDialog | null
  errors: readonly string[]
}
