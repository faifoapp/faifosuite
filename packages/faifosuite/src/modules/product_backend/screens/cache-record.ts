import { createRecordPageRuntime } from '../../../ui/client/record-page-runtime.ts'
import { recordContextRequestHref, type RecordPageRuntime } from '../../../ui/client/record-runtime.tsx'
import { createProductCache, productCacheChanged, productReadRefused } from './cache.ts'

export function createProductRecordRuntime<Data, Projection>(
  kind: 'product.template' | 'product.variant',
  sourceHref: string | undefined,
  access: { source: 'template' | 'variant'; id: string; templateId?: string },
  project: (data: Data) => Projection,
): RecordPageRuntime<Data> {
  const contextBase = () => new URL(sourceHref ?? location.href, location.href).href
  const runtime = createRecordPageRuntime<Data>({ kind, contextBase })
  let cache: ReturnType<typeof createProductCache> | undefined
  return {
    ...runtime,
    attach(lifetime, clearContext) {
      runtime.attach(lifetime)
      if (typeof document === 'undefined') return
      const source = new URL(contextBase())
      const locale = source.searchParams.get('lang') ?? document.documentElement.lang
      cache = createProductCache(lifetime, source, locale, (reason) => {
        if (reason !== 'mutation') clearContext?.(reason === 'scope')
        else
          document.dispatchEvent(
            new CustomEvent('faifo:records-changed', {
              detail: { kind: productCacheChanged, page: true },
              cancelable: true,
            }),
          )
      })
    },
    async read(route, signal, query, preview) {
      if (cache?.ended()) return { ok: false, status: 403, issues: [], message: null }
      const href = recordContextRequestHref(route, contextBase(), query)
      const response = runtime.read(href, signal)
      const ticket =
        access.id === 'new'
          ? undefined
          : cache?.read<Projection>(access, href, signal, (data) => {
              // Header preview consumes only the permitted identity and status fields.
              preview?.({ data: data as unknown as Data, messages: {} })
            })
      try {
        const result = await response
        signal.throwIfAborted()
        if (ticket?.current() === false) return { ok: false, status: 409, issues: [], message: null }
        if (result.ok && result.value) ticket?.finish(project(result.value.data))
        else if (result.ok || productReadRefused(result.status)) cache?.invalidate(false)
        return result
      } finally {
        ticket?.finish()
      }
    },
  }
}
