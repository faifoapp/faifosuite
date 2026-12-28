// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — the upload is a multipart form — needs a kit upload form
import type { Translator } from '@faifoapp/ketjs'
import {
  ActionGroup,
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  FormGrid,
  LinkButton,
  Notice,
  RecordForm,
  Stack,
  Text,
} from 'faifo-design'
import { NativeImageField } from '../../../../../ui/native-image-field.tsx'
import { CONTENT_IMAGE_CATEGORIES } from '../../../types.ts'
import type { ContentImageDraft, PropertyContentData } from '../types.ts'
import { commandFields, commandForm } from './command-form.tsx'

type Words = (key: string, values?: Record<string, string | number>) => string

const imageFields = (t: Words, draft: ContentImageDraft) => [
  {
    id: 'gallery-category',
    layout: 'inline' as const,
    name: 'category',
    type: 'select' as const,
    label: t('category'),
    required: true,
    value: draft.category,
    options: CONTENT_IMAGE_CATEGORIES.map((value) => ({ value, label: t(`category.${value}`) })),
  },
  {
    id: 'gallery-caption',
    layout: 'inline' as const,
    name: 'caption',
    label: t('caption'),
    value: draft.caption,
    maxLength: 120,
    help: t('captionHint'),
  },
]

/** The dialog the address asks for, if this viewer may use it. */
export function contentDialog(_: Translator, { dialog, errors, gallery, href }: PropertyContentData) {
  if (!dialog) return null
  const t: Words = (key, values) => _(`hospitality_core.gallery.${key}`, values)
  const refusal = errors.length ? (
    <Notice tone="danger" title={t('failed')} message={errors.join(' · ')} />
  ) : null

  if (dialog.kind === 'locale-remove') {
    const word: Words = (key, values) => _(`hospitality_core.propertyWorkbench.${key}`, values)
    return (
      <>
        {commandForm('property-locale-remove-form', dialog.command)}
        <ConfirmDialog
          id="property-locale-remove-confirm"
          title={word('removeLocale')}
          message={word('removeLocaleHint', { locale: dialog.locale })}
          closeHref={href}
          closeLabel={word('cancel')}
          confirmLabel={word('removeLocale')}
          confirmForm="property-locale-remove-form"
          confirmDisabled={dialog.locale === 'vi'}
        />
      </>
    )
  }

  if (dialog.kind === 'image-remove')
    return (
      <>
        {commandForm('property-image-remove-form', dialog.command)}
        <ConfirmDialog
          id="property-image-remove-confirm"
          title={t('remove')}
          message={t(dialog.primary ? 'primaryBlocked' : 'removeHint', {
            name: dialog.name || t(`category.${dialog.category}`),
          })}
          closeHref={href}
          closeLabel={t('cancel')}
          confirmLabel={t('remove')}
          confirmForm="property-image-remove-form"
          confirmDisabled={dialog.primary}
          details={<Stack items={[refusal, <Text variant="bodySm">{t('channelHint')}</Text>]} />}
        />
      </>
    )

  if (dialog.kind === 'image-edit')
    return (
      <Dialog
        id="property-image-edit"
        title={t('edit')}
        closeHref={href}
        closeLabel={t('cancel')}
        unsavedPrompt={_('hospitality_core.form.discardDraft')}
        body={
          <RecordForm
            action={dialog.command.action}
            method="post"
            hidden={dialog.command.fields}
            fields={imageFields(t, dialog.draft)}
            errors={errors}
            initialDraft={dialog.draft.kept}
            submitLabel={t('save')}
            cancelHref={href}
            cancelLabel={t('cancel')}
          />
        }
      />
    )

  return (
    <Dialog
      id="property-image-upload"
      title={t('upload')}
      closeHref={href}
      closeLabel={t('cancel')}
      unsavedPrompt={_('hospitality_core.form.discardDraft')}
      body={
        <form
          action={dialog.command.action}
          method="post"
          enctype="multipart/form-data"
          data-initial-draft={dialog.draft.kept ? 'true' : undefined}
        >
          <Stack
            items={[
              refusal,
              <Text variant="bodySm">{gallery.name}</Text>,
              // The command fields come before the file: the server checks them before reading its body.
              ...commandFields(dialog.command),
              <NativeImageField
                id="gallery-upload-file"
                name="file"
                label={t('image')}
                chooseLabel={t('chooseImage')}
                multipleError={t('oneImage')}
                required
                help={t('rules')}
              />,
              <FormGrid items={imageFields(t, dialog.draft).map((field) => <Field {...field} />)} />,
              <ActionGroup
                actions={[
                  <Button type="submit" label={t('upload')} variant="primary" />,
                  <LinkButton href={href} label={t('cancel')} />,
                ]}
              />,
            ]}
          />
        </form>
      }
    />
  )
}
