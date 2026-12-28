import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { ActionGroup, LinkButton, Section, Stack, Text } from 'faifo-design'
import type { PropertyContentData } from '../types.ts'

/** The text of each language, with the images closing the same divided stack. */
export function contentLocales(_: Translator, data: PropertyContentData, gallery: JSXChild): JSXChild[] {
  const t = (key: string) => _(`hospitality_core.propertyWorkbench.${key}`)
  return [
    data.newLocaleHref ? (
      <ActionGroup actions={[<LinkButton href={data.newLocaleHref} label={t('newLocale')} />]} />
    ) : null,
    <Stack
      divided
      items={[
        ...data.locales.map((row) => (
          <Section
            id={`property-locale-${row.id}`}
            title={row.locale}
            body={
              <Stack
                items={[
                  <Text variant="bodyMd">{row.title}</Text>,
                  <Text variant="bodySm">{row.description}</Text>,
                  <ActionGroup
                    actions={[
                      row.editHref ? <LinkButton href={row.editHref} label={t('edit')} /> : null,
                      row.removeHref ? <LinkButton href={row.removeHref} label={t('removeLocale')} /> : null,
                    ]}
                  />,
                ]}
              />
            }
          />
        )),
        data.defaultLocaleHref ? (
          <LinkButton href={data.defaultLocaleHref} label={t('defaultLocale')} />
        ) : null,
        gallery,
      ]}
    />,
  ]
}
