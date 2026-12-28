import { randomUUID } from 'node:crypto'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import type { PropertyWorkbench } from '../property/data.ts'
import { hospitalityScopedHref } from '../scoped-href.ts'
import type { PropertyDetail } from '../shared/property.tsx'
import type { ContentCommand, ContentDialog, ContentImageCard, PropertyContentData } from './types.ts'

const IMAGE_LIMIT = 30
/** How many images the sales channels ask for. */
const REQUIRED = { property: 5, roomType: 3 }

type Row = Record<string, unknown>

/** Build the Content tab from what the server has read for this viewer. */
export function preparePropertyContent({
  property,
  data,
  url,
  can,
  errors = [],
  draft,
}: {
  property: PropertyDetail
  data: PropertyWorkbench
  url: URL
  can: Record<string, boolean>
  errors?: readonly string[]
  draft?: Record<string, string>
}): PropertyContentData {
  const base = new URL(url)
  for (const key of ['dialog', 'item', 'locale', 'image', 'status', 'record', 'roomType'])
    base.searchParams.delete(key)
  const hrefWith = (values: Record<string, string> = {}) => {
    const next = new URL(base)
    for (const [key, value] of Object.entries(values))
      value ? next.searchParams.set(key, value) : next.searchParams.delete(key)
    return next.pathname + next.search
  }
  const href = hrefWith()
  const roomType = data.roomTypes.find((row) => row.id === data.photoTarget)
  const roomTypeId = roomType ? String(roomType.id) : null
  const name = String(roomType?.name ?? property.name)
  const version = String(property.version ?? 0)

  const localeHref = (id: string, extra: Record<string, string> = {}) =>
    recordModalHref(
      hrefWith({ property: property.id, ...(roomTypeId ? { roomType: roomTypeId } : {}), ...extra }),
      { kind: 'hospitality.locale', id },
    )
  const locales = data.locales.filter((row) => (row.roomTypeId ?? null) === roomTypeId)

  const imageCommand = (
    operation: string,
    fields: Record<string, string> = {},
    action = href,
  ): ContentCommand => ({
    action,
    fields: {
      operation,
      ...fields,
      ...(roomTypeId ? { roomTypeId } : {}),
      expectedPropertyVersion: version,
      requestKey: randomUUID(),
    },
  })
  const images = data.images ?? []
  const ids = images.map((row) => String(row.id))
  const move = (index: number, delta: number) => {
    if (!can.reorderContentImages || !ids[index + delta]) return undefined
    const order = [...ids]
    ;[order[index], order[index + delta]] = [order[index + delta]!, order[index]!]
    return imageCommand('image-reorder', { ids: JSON.stringify(order) })
  }
  const card = (row: Row, index: number): ContentImageCard => {
    const id = String(row.id)
    return {
      id,
      src: `/files/${encodeURIComponent(String(row.attachmentId))}`,
      category: String(row.category),
      caption: String(row.caption ?? ''),
      primary: Boolean(row.primary),
      makePrimary:
        can.setPrimaryContentImage && !row.primary
          ? imageCommand('image-primary', { imageId: id })
          : undefined,
      moveUp: move(index, -1),
      moveDown: move(index, 1),
      editHref: can.updateContentImage ? hrefWith({ dialog: 'image-edit', image: id }) : undefined,
      removeHref: can.removeContentImage ? hrefWith({ dialog: 'image-remove', image: id }) : undefined,
    }
  }

  const dialog = (): ContentDialog | null => {
    const asked = url.searchParams.get('dialog')
    const image = images.find((row) => row.id === url.searchParams.get('image'))
    const imageDraft = (row?: Row) => ({
      category: draft?.category ?? String(row?.category ?? (roomTypeId ? 'room' : 'exterior')),
      caption: draft?.caption ?? String(row?.caption ?? ''),
      kept: Boolean(draft),
    })
    if (asked === 'locale-remove' && can.removeContentLocale) {
      const row = locales.find((item) => item.id === url.searchParams.get('item'))
      if (!row) return null
      return {
        kind: asked,
        locale: String(row.locale),
        command: {
          action: hrefWith({ dialog: asked, item: String(row.id) }),
          fields: {
            operation: 'remove-locale',
            propertyId: property.id,
            roomTypeId: roomTypeId ?? '',
            locale: String(row.locale),
            expectedPropertyVersion: version,
            expectedVersion: String(row.version ?? 0),
            requestKey: randomUUID(),
          },
        },
      }
    }
    if (asked === 'image-upload' && can.attachContentImage) {
      const back = url.searchParams.get('returnTo')
      const query = new URLSearchParams({
        property: property.id,
        target: roomTypeId ? `room_type:${roomTypeId}` : 'property',
        ...(back ? { returnTo: back } : {}),
      })
      return {
        kind: asked,
        draft: imageDraft(),
        command: {
          action: hospitalityScopedHref(url, `/admin/hospitality/content/upload?${query.toString()}`),
          // A refused upload keeps its key: sending the same file again is still the same command.
          fields: { expectedPropertyVersion: version, requestKey: draft?.requestKey ?? randomUUID() },
        },
      }
    }
    if (!image) return null
    const imageId = String(image.id)
    if (asked === 'image-edit' && can.updateContentImage)
      return {
        kind: asked,
        draft: imageDraft(image),
        command: imageCommand('image-update', { imageId }, hrefWith({ dialog: asked, image: imageId })),
      }
    if (asked === 'image-remove' && can.removeContentImage)
      return {
        kind: asked,
        name: String(image.caption ?? ''),
        category: String(image.category),
        primary: Boolean(image.primary),
        command: imageCommand('image-remove', { imageId }),
      }
    return null
  }

  return {
    href,
    missing: data.missingContent,
    locales: locales.map((row) => ({
      id: String(row.id),
      locale: String(row.locale),
      title: String(row.title),
      description: String(row.description),
      editHref: can.saveContentLocale ? localeHref(String(row.id)) : undefined,
      removeHref:
        can.removeContentLocale && row.locale !== 'vi'
          ? hrefWith({ dialog: 'locale-remove', item: String(row.id) })
          : undefined,
    })),
    newLocaleHref: can.saveContentLocale ? localeHref('new') : undefined,
    defaultLocaleHref:
      can.saveContentLocale && !locales.some((row) => row.locale === 'vi')
        ? localeHref('new', { locale: 'vi' })
        : undefined,
    gallery: {
      name,
      readable: Boolean(can.listContentImages),
      required: roomTypeId ? REQUIRED.roomType : REQUIRED.property,
      uploadHref:
        can.attachContentImage && images.length < IMAGE_LIMIT
          ? hrefWith({ dialog: 'image-upload' })
          : undefined,
      targets: [
        { href: hrefWith({ photos: '' }), name: null, images: data.imageCount },
        ...data.roomTypes.map((row) => ({
          href: hrefWith({ photos: String(row.id) }),
          name: String(row.name),
          images: Number(row.imageCount ?? 0),
        })),
      ],
      images: images.map(card),
    },
    dialog: dialog(),
    errors,
  }
}
