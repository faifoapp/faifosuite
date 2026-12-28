// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — the gallery shows its images by hand — needs a kit image tile
import type { Translator } from '@faifoapp/ketjs'
import {
  ActionGroup,
  ActionMenu,
  Badge,
  CardGrid,
  ContentCard,
  EmptyState,
  LinkButton,
  Notice,
  Section,
  Stack,
  Text,
} from 'faifo-design'
import type { ContentImageCard, PropertyContentData } from '../types.ts'
import { commandForm } from './command-form.tsx'

const imageCard = (t: (key: string) => string, image: ContentImageCard, index: number) => {
  const label = image.caption || t(`category.${image.category}`)
  const commands = (
    [
      ['primary', 'makePrimary', image.makePrimary],
      ['up', 'up', image.moveUp],
      ['down', 'down', image.moveDown],
    ] as const
  ).flatMap(([id, key, command]) =>
    command ? [{ id, label: t(key), form: `gallery-${id}-${index}`, command }] : [],
  )
  const items = [
    ...commands.map(({ id, label, form }) => ({ id, label, form })),
    ...(image.editHref ? [{ id: 'edit', label: t('edit'), href: image.editHref }] : []),
    ...(image.removeHref
      ? [
          {
            id: 'remove',
            label: t('remove'),
            href: image.removeHref,
            destructive: true,
            disabled: image.primary,
            description: image.primary ? t('primaryBlocked') : undefined,
          },
        ]
      : []),
  ]
  return (
    <ContentCard
      title={label}
      media={<img src={image.src} alt={label} loading="lazy" />}
      status={image.primary ? <Badge label={t('primary')} tone="info" /> : undefined}
      meta={<Text variant="bodySm">{t(`category.${image.category}`)}</Text>}
      actions={
        <>
          {commands.map(({ form, command }) => commandForm(form, command))}
          {items.length ? (
            <ActionMenu
              id={`gallery-actions-${index}`}
              label={t('actions')}
              triggerLabel={t('actions')}
              items={items}
            />
          ) : null}
        </>
      }
    />
  )
}

/** The images of the property or of one room type, with the switch between them. */
export function contentGallery(_: Translator, { gallery }: PropertyContentData) {
  const t = (key: string, values?: Record<string, string | number>) =>
    _(`hospitality_core.gallery.${key}`, values)
  const { images } = gallery
  return (
    <Section
      title={t('title', { name: gallery.name })}
      actions={gallery.uploadHref ? <LinkButton href={gallery.uploadHref} label={t('upload')} /> : undefined}
      body={
        <Stack
          items={[
            <ActionGroup
              actions={gallery.targets.map((target) => (
                <LinkButton
                  href={target.href}
                  label={target.name === null ? t('property') : `${target.name} (${target.images}/3)`}
                />
              ))}
            />,
            <Text variant="bodySm">{t('rules')}</Text>,
            <Text variant="bodySm">{t('count', { count: images.length, required: gallery.required })}</Text>,
            !gallery.readable ? (
              <Notice title={t('denied')} message={t('deniedHint')} />
            ) : images.length ? (
              <CardGrid
                items={images}
                id={(image) => image.id}
                minimum="compact"
                card={(image) => imageCard(t, image, images.indexOf(image))}
              />
            ) : (
              <EmptyState title={t('empty')} message={t('emptyHint')} />
            ),
            <Text variant="bodySm">{t('channelHint')}</Text>,
          ]}
        />
      }
    />
  )
}
