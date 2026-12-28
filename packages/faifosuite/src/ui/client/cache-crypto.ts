// AES-GCM for what the browser keeps on the machine: the app cache and the drafts of an account. The key
// comes from the server with a live session and stays in memory.
const encoder = new TextEncoder()
const decoder = new TextDecoder()

function decodeBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]{16,128}$/u.test(input)) return null
  const padded = input
    .replace(/-/gu, '+')
    .replace(/_/gu, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=')
  try {
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
    return bytes.byteLength === 32 ? bytes : null
  } catch {
    return null
  }
}

export async function importCacheKey(rawBase64Url: string, subtle: SubtleCrypto): Promise<CryptoKey | null> {
  const bytes = decodeBase64Url(rawBase64Url)
  if (!bytes) return null
  try {
    return await subtle.importKey('raw', bytes as BufferSource, { name: 'AES-GCM' }, false, [
      'encrypt',
      'decrypt',
    ])
  } catch {
    return null
  } finally {
    bytes.fill(0)
  }
}

export async function encryptPayload(
  key: CryptoKey,
  aad: string,
  value: unknown,
  cryptoApi: Crypto,
): Promise<{ iv: Uint8Array; ct: ArrayBuffer }> {
  const iv = cryptoApi.getRandomValues(new Uint8Array(12))
  const plaintext = encoder.encode(JSON.stringify(value))
  const ct = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: encoder.encode(aad) as BufferSource },
    key,
    plaintext as BufferSource,
  )
  return { iv, ct }
}

export async function decryptPayload<T>(
  key: CryptoKey,
  aad: string,
  record: { iv: Uint8Array; ct: ArrayBuffer },
  cryptoApi: Crypto,
): Promise<T> {
  const iv = record.iv instanceof Uint8Array ? record.iv : new Uint8Array(record.iv)
  const plaintext = await cryptoApi.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: encoder.encode(aad) as BufferSource },
    key,
    record.ct,
  )
  return JSON.parse(decoder.decode(plaintext)) as T
}
