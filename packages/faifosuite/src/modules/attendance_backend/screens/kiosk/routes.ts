// biome-ignore-all lint/plugin/admin-route-uses-shell: not the backend — the kiosk is answered anonymously on a shared tablet, so it gets no viewer and no menu
import { page, sha256, text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { readForm } from '../../../backend/forms.ts'
import type { Req } from '../../../backend/screen.ts'
import { kioskScreen } from './view.tsx'

/**
 * The kiosk is the one screen here that is not the backend: it is answered
 * anonymously on a shared tablet, so it gets no sidebar, no viewer and no menu —
 * building them would leak who was last signed in on that device.
 */
const kioskPage = async (ctx: ServeContext, url: URL, req: Req, title: string, body: unknown) =>
  page({
    body: ctx.document({
      lang: ctx.localeOf(url, req),
      title,
      head: await ctx.styles(req),
      body: body as never,
    }),
  })

export const kioskRoutes: Record<string, RouteEntry> = {
  '/attendance/kiosk/{secret}': {
    anonymous: true,
    handler:
      (ctx: ServeContext): Route =>
      async (url, req, params) => {
        const _ = ctx.translate(ctx.localeOf(url, req))
        let result: Record<string, unknown> | undefined
        if (req.method === 'POST') {
          const form = await readForm(req)
          result = (await ctx.call(
            'attendance.punch.kiosk',
            {
              kioskSecret: params.secret,
              employeeCode: form.employeeCode,
              pin: form.pin,
              qr: form.qr,
              networkFingerprint: sha256(
                `${req.socket.remoteAddress ?? 'unknown'}\n${String(req.headers['user-agent'] ?? '')}`,
              ),
              userAgent: String(req.headers['user-agent'] ?? ''),
            },
            url,
            req,
          )) as Record<string, unknown>
        } else if (req.method !== 'GET') return text('GET or POST', { status: 405 })
        return kioskPage(
          ctx,
          url,
          req,
          _('attendance_backend.kiosk.title'),
          kioskScreen(_, params.secret, result),
        )
      },
  },
}
