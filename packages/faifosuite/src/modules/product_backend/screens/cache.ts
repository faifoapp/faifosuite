import { createScopedCache, type ScopedCacheLoss } from '../../../ui/client/scoped-cache.ts'
import { productCachePolicy } from './cache-projection.ts'

type Access = { source: string; id?: string; templateId?: string }
export const productCacheChanged = 'product.catalogue-cache'
export const isProductChange = (kind?: string) => kind?.startsWith('product.') && kind !== productCacheChanged
export const productReadRefused = (status?: number) => status === 401 || status === 403 || status === 404

const lookupKey = async (input: string) => {
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

export function createProductCache(
  lifetime: AbortSignal,
  source: URL,
  locale: string,
  changed: (reason: ScopedCacheLoss) => void,
) {
  const cache = createScopedCache({
    policy: productCachePolicy,
    lifetime,
    source,
    locale,
    own: (kind) => isProductChange(kind) === true,
    changed,
  })

  function read<Projection>(
    access: Access,
    input: unknown,
    signal: AbortSignal,
    preview: (value: Projection) => void,
  ) {
    const proof = new URL('/admin/product/cache-session', source)
    for (const name of ['company', 'branch']) {
      const value = source.searchParams.get(name)
      if (value !== null) proof.searchParams.set(name, value)
    }
    for (const [name, value] of Object.entries(access)) proof.searchParams.set(name, value)
    const key = lookupKey(
      JSON.stringify([locale, access, input], (_, value: unknown) =>
        value && typeof value === 'object' && !Array.isArray(value)
          ? Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)))
          : value,
      ),
    )
    return cache.read<Projection>(key, proof, signal, preview)
  }

  return { read, invalidate: cache.invalidate, ended: cache.ended }
}
