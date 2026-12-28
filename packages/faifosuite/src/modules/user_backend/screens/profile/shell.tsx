import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import { Badge, DescriptionList, EmptyState, FaifoTable, Notice, Section, Stack, Surface } from 'faifo-design'
import { formatDateTime } from '../../../../ui/format.ts'
import {
  inPlaceFormNotice,
  RecordActions,
  RecordForm,
  shell,
  WorkspacePage,
  type Frame,
} from '../../../../ui/page-kit.ts'
import { tableLabels } from '../../../../ui/table-labels.ts'
import { guidedFrame, listHelpDrawer } from '../list-help.tsx'
import { profileGuide } from './help-content.ts'
import type { ProfilePageData, ProfileSession } from './types.ts'

const word = (key: string) => `user_backend.profile.${key}`

const account = (_: Translator, { account }: ProfilePageData): TemplateResult => (
  <Section
    title={_(word('account'))}
    body={
      <Surface
        body={
          <DescriptionList
            columns={2}
            items={[
              { id: 'name', label: _(word('name')), value: account.name },
              { id: 'login', label: _(word('login')), value: account.login },
              { id: 'email', label: _(word('email')), value: account.email || '—' },
              {
                id: 'access',
                label: _(word('access')),
                value: _(`user_backend.access.${account.accessKind}`),
              },
            ]}
          />
        }
      />
    }
  />
)

// Every form posts in the shell: its answer never becomes an address or a history entry of its own.
const timezone = (_: Translator, { timezone }: ProfilePageData): TemplateResult => (
  <Section
    title={_(word('timezone'))}
    body={
      <Surface
        body={
          <RecordForm
            id="profile-timezone"
            scope="profile-timezone"
            action={timezone.action}
            submit={_(word('saveTimezone'))}
            submitVariant="secondary"
            hidden={{ action: 'save' }}
            fields={[
              {
                name: 'timezone',
                label: _(word('timezone')),
                type: 'select',
                value: timezone.value,
                required: true,
                error: timezone.error,
                options: [
                  ...(timezone.value ? [] : [{ value: '', label: _(word('timezoneChoose')) }]),
                  ...timezone.choices.map((value) => ({ value, label: value })),
                ],
              },
            ]}
          />
        }
      />
    }
  />
)

const password = (_: Translator, { password }: ProfilePageData): TemplateResult => (
  <Section
    title={_(word('password'))}
    body={
      <Surface
        body={
          password ? (
            <RecordForm
              id="profile-password"
              scope="profile-password"
              action={password.action}
              submit={_(word('changePassword'))}
              submitVariant="primary"
              hidden={{ action: 'change' }}
              errors={password.errors?.form}
              errorTitle={_(word('failed'))}
              fields={[
                {
                  name: 'currentPassword',
                  label: _(word('currentPassword')),
                  type: 'password',
                  required: true,
                  error: password.errors?.currentPassword,
                },
                {
                  name: 'newPassword',
                  label: _(word('newPassword')),
                  type: 'password',
                  required: true,
                  help: _(word('passwordHint')),
                  error: password.errors?.newPassword,
                },
              ]}
            />
          ) : (
            _(word('passwordExternal'))
          )
        }
      />
    }
  />
)

const sessions = (_: Translator, { sessions }: ProfilePageData): TemplateResult => (
  <Section
    title={_('user_backend.sessions.title')}
    body={
      sessions.length ? (
        <FaifoTable<ProfileSession>
          rows={sessions}
          id={(row) => row.id}
          responsive="stack"
          labels={tableLabels(
            { t: _ },
            {
              loading: 'backend.relation.loading',
              empty: 'user_backend.sessions.empty',
              emptyHint: 'user_backend.sessions.emptyHint',
            },
          )}
          columns={[
            {
              key: 'created',
              label: _('user_backend.sessions.created'),
              priority: 'primary',
              cell: (row) =>
                formatDateTime(_.locale, new Date(row.startedAt), { dateStyle: 'short', timeStyle: 'short' }),
            },
            {
              key: 'context',
              label: _('user_backend.sessions.context'),
              width: 'wide',
              cell: (row) => [row.company, row.branch].filter(Boolean).join(' · ') || '—',
            },
            {
              key: 'state',
              label: _('user_backend.field.state'),
              cell: (row) =>
                row.revokeAction ? (
                  <RecordActions
                    action={row.revokeAction}
                    size="compact"
                    actions={[
                      { value: 'revoke', label: _('user_backend.sessions.revoke'), variant: 'destructive' },
                    ]}
                  />
                ) : (
                  <Badge label={_('user_backend.sessions.current')} tone="positive" />
                ),
            },
          ]}
        />
      ) : (
        <EmptyState title={_('user_backend.sessions.empty')} message={_('user_backend.sessions.emptyHint')} />
      )
    }
  />
)

/** A person's own page: who they are here, their timezone and password, and where they are signed in. */
export const profilePageView = (_: Translator, frame: Frame, data: ProfilePageData): TemplateResult => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _(word('title'))
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={title}
        actions={data.integration ? html`${trustedMarkup(data.integration)}` : undefined}
        body={
          <Stack
            items={[
              ...(data.result
                ? [
                    <Notice
                      title={_(word('saved'))}
                      message={_(word(`saved.${data.result}`))}
                      tone="positive"
                    />,
                  ]
                : []),
              account(_, data),
              timezone(_, data),
              password(_, data),
              sessions(_, data),
            ]}
          />
        }
      />
      {listHelpDrawer('user-profile-help', profileGuide[lang], lang)}
    </>,
    {
      ...guidedFrame(frame, lang),
      extras: {
        ...frame.extras,
        'screen.form-notice': inPlaceFormNotice(_(word('unknownResult')), 'screen'),
      },
    },
  )
}
