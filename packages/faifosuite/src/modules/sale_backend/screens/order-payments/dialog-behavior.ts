import { moneyMinor, scaleOf } from '../../../account/money.ts'
import { recordRequestHref } from '../../../../ui/client/record-runtime.tsx'
import { formatPaymentInput, parsePaymentAmount } from './amount.ts'
import { orderPaymentProofUploadHref } from './paths.ts'

export type UploadedProofState = {
  id: string
  name: string
  mimetype: string
  previewUrl: string | null
  uploading?: boolean
  error?: string | null
  /** The proof to go back to when the upload in flight fails. */
  fallback?: UploadedProofState | null
}

const PROOF_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
const MAX_PROOF_BYTES = 5 * 1024 * 1024
const STORAGE_PREFIX = 'ket.sale.orderPayment.lastMethod:'

const uploadedByOrder = new Map<string, UploadedProofState>()
const staleRemainingByOrder = new Map<string, { opened: bigint; current: bigint }>()

// The latest upload of each order; a response that no longer holds it is ignored.
const uploadTickets = new Map<string, number>()
let uploadTicketSeq = 0
const claimUpload = (orderId: string): number => {
  uploadTicketSeq += 1
  uploadTickets.set(orderId, uploadTicketSeq)
  return uploadTicketSeq
}

export function getUploadedProof(orderId: string): UploadedProofState | null {
  return uploadedByOrder.get(orderId) ?? null
}

export function clearUploadedProof(orderId: string): void {
  uploadTickets.delete(orderId)
  const existing = uploadedByOrder.get(orderId)
  if (existing?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(existing.previewUrl)
  uploadedByOrder.delete(orderId)
  staleRemainingByOrder.delete(orderId)
}

export function getStaleRemaining(orderId: string): bigint | null {
  const entry = staleRemainingByOrder.get(orderId)
  if (!entry || entry.current >= entry.opened) return null
  return entry.current
}

export function rememberedPaymentMethod(scopeKey: string | undefined): string {
  if (!scopeKey || typeof localStorage === 'undefined') return ''
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${scopeKey}`) ?? ''
  } catch {
    return ''
  }
}

export function rememberPaymentMethod(scopeKey: string | undefined, method: string): void {
  if (!scopeKey || !method || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${scopeKey}`, method)
  } catch {
    // Ignore storage quota or private-browsing refusals.
  }
}

const triggerDraftSync = (control: HTMLInputElement | HTMLTextAreaElement): void => {
  control.dispatchEvent(new Event('change', { bubbles: true }))
}

let proofTickSeq = 0
const bumpProofTick = (form: HTMLFormElement): void => {
  const tickInput = form.querySelector<HTMLInputElement>('input[name="proofTick"]')
  if (!tickInput) return
  proofTickSeq += 1
  tickInput.value = String(proofTickSeq)
  triggerDraftSync(tickInput)
}

const formatLiveAmount = (input: HTMLInputElement, currency: string, locale: 'vi' | 'en'): void => {
  if (input.value.includes('%')) return
  const scale = scaleOf(currency)
  if (scale !== 0) return
  const digits = input.value.replace(/\D/gu, '')
  if (!digits) return
  const trimmed = digits.slice(0, 15)
  const formatted = formatPaymentInput(BigInt(trimmed), currency, locale)
  if (formatted === input.value) return
  const end = input.selectionEnd ?? input.value.length
  const tail = input.value.length - end
  input.value = formatted
  const caret = Math.max(0, formatted.length - tail)
  try {
    input.setSelectionRange(caret, caret)
  } catch {
    // Ignore selection errors on non-text input modes.
  }
}

const firstVisibleError = (container: ParentNode): HTMLElement | null => {
  for (const el of container.querySelectorAll<HTMLElement>('[data-sale-pay-error], [aria-invalid="true"]')) {
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') continue
    if (el.offsetParent === null) continue
    return el
  }
  return null
}

const scrollFirstError = (container: ParentNode | null): void => {
  if (!container) return
  requestAnimationFrame(() => {
    const target = firstVisibleError(container)
    if (!target) return
    target.scrollIntoView({ block: 'center' })
  })
}

const setInlineError = (form: HTMLFormElement, name: string, message: string | null): void => {
  const el = form.querySelector<HTMLElement>(`[data-sale-pay-error="${name}"]`)
  if (!el) return
  el.textContent = message ?? ''
  el.hidden = !message
}

const openLightbox = (root: HTMLElement, src: string, alt: string, closeLabel: string): void => {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const existing = document.getElementById('sale-pay-lightbox')
  existing?.remove()
  const overlay = document.createElement('div')
  overlay.id = 'sale-pay-lightbox'
  overlay.className = 'sale-pay-lightbox'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-label', alt)

  const img = document.createElement('img')
  img.className = 'sale-pay-lightbox-img'
  img.src = src
  img.alt = alt

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'sale-pay-chip'
  closeBtn.textContent = closeLabel

  const close = () => {
    document.removeEventListener('keydown', onKey, true)
    overlay.remove()
    if (opener?.isConnected) opener.focus()
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (event.key === 'Tab') {
      event.preventDefault()
      closeBtn.focus()
    }
  }
  closeBtn.addEventListener('click', close)
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close()
  })
  document.addEventListener('keydown', onKey, true)

  overlay.append(img, closeBtn)
  ;(root.closest('[data-faifo-design]') ?? document.body).append(overlay)
  closeBtn.focus()
}

/**
 * Interactive behaviors for the sales order Collect Payment & Refund dialogs and proof viewer.
 * Mounted once for the lifetime of the sales order record page.
 */
export function attachOrderPaymentDialogs(root: HTMLElement, lifetime: AbortSignal): void {
  const activeCollectForm = (): HTMLFormElement | null =>
    root.querySelector<HTMLFormElement>('form[data-sale-pay-dialog="collect"]')
  const activeRefundForm = (): HTMLFormElement | null =>
    root.querySelector<HTMLFormElement>('form[data-sale-pay-dialog="refund"]')

  const syncStaleRemaining = () => {
    const form = activeCollectForm()
    if (!form) return
    const orderId = form.dataset.orderId ?? ''
    const currency = form.dataset.currency ?? 'VND'
    const locale = form.dataset.lang === 'en' ? 'en' : 'vi'
    const rawRemaining = form.dataset.remaining
    if (!orderId || !rawRemaining) return
    const current = moneyMinor(rawRemaining, scaleOf(currency))
    const tracked = staleRemainingByOrder.get(orderId)
    if (!tracked) {
      staleRemainingByOrder.set(orderId, { opened: current, current })
      return
    }
    if (current < tracked.current) {
      tracked.current = current
      const valueInput = form.querySelector<HTMLInputElement>('input[name="value"]')
      const staleInput = form.querySelector<HTMLInputElement>('input[name="staleRemaining"]')
      if (staleInput) staleInput.value = rawRemaining
      if (valueInput) {
        valueInput.value = current > 0n ? formatPaymentInput(current, currency, locale) : '0'
        triggerDraftSync(valueInput)
      }
      if (staleInput) triggerDraftSync(staleInput)
    } else if (current > tracked.current) {
      tracked.opened = current
      tracked.current = current
    }
  }

  const uploadProofFile = async (form: HTMLFormElement, file: File): Promise<void> => {
    const orderId = form.dataset.orderId ?? ''
    if (!orderId) return
    const invalidMsg = form.dataset.proofInvalid ?? ''
    const failedMsg = form.dataset.proofFailed ?? ''
    const pastedName = form.dataset.pastedName ?? 'Pasted image'
    const proofIdInput = form.querySelector<HTMLInputElement>('input[name="proofAttachmentId"]')
    const syncProof = () => {
      if (proofIdInput) triggerDraftSync(proofIdInput)
      bumpProofTick(form)
    }

    if (!PROOF_MIME_TYPES.has(file.type) || file.size <= 0 || file.size > MAX_PROOF_BYTES) {
      const prev = uploadedByOrder.get(orderId)
      uploadedByOrder.set(orderId, {
        id: prev?.id ?? '',
        name: prev?.name ?? '',
        mimetype: prev?.mimetype ?? '',
        previewUrl: prev?.previewUrl ?? null,
        uploading: prev?.uploading ?? false,
        fallback: prev?.fallback ?? null,
        error: invalidMsg,
      })
      setInlineError(form, 'proof', invalidMsg)
      syncProof()
      scrollFirstError(form)
      return
    }

    const displayName = !file.name || file.name === 'image.png' ? pastedName : file.name
    const isImage = file.type.startsWith('image/')
    const previewUrl = isImage ? URL.createObjectURL(file) : null
    const current = uploadedByOrder.get(orderId)
    const previous = current?.uploading ? current.fallback : current
    const ticket = claimUpload(orderId)
    const superseded = (): boolean => {
      if (uploadTickets.get(orderId) === ticket) return false
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      return true
    }
    uploadedByOrder.set(orderId, {
      fallback: previous ?? null,
      id: previous?.id ?? '',
      name: displayName,
      mimetype: file.type,
      previewUrl,
      uploading: true,
      error: null,
    })
    setInlineError(form, 'proof', null)
    syncProof()

    try {
      const body = new FormData()
      body.set('file', file, file.name || 'proof.png')
      const href = recordRequestHref(orderPaymentProofUploadHref(orderId), location.href)
      const response = await fetch(href, {
        method: 'POST',
        credentials: 'same-origin',
        body,
      })
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean
        id?: string
        name?: string
        mimetype?: string
        message?: string
      } | null
      if (superseded()) return
      if (!response.ok || !payload?.ok || !payload.id) {
        if (previewUrl) URL.revokeObjectURL(previewUrl)
        const message = payload?.message || failedMsg
        uploadedByOrder.set(orderId, {
          id: previous?.id ?? '',
          name: previous?.name ?? '',
          mimetype: previous?.mimetype ?? '',
          previewUrl: previous?.previewUrl ?? null,
          uploading: false,
          error: message,
        })
        setInlineError(form, 'proof', message)
        syncProof()
        scrollFirstError(form)
        return
      }
      if (previous?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previous.previewUrl)
      uploadedByOrder.set(orderId, {
        id: payload.id,
        name: displayName,
        mimetype: payload.mimetype ?? file.type,
        previewUrl,
        uploading: false,
        error: null,
      })
      if (proofIdInput) proofIdInput.value = payload.id
      const details = form.querySelector<HTMLDetailsElement>('details.sale-pay-more')
      const chosenMethod = form.querySelector<HTMLInputElement>('input[name="method"]:checked')?.value
      if (details && chosenMethod !== 'transfer') details.open = true
      syncProof()
      const submitBtn = document.querySelector<HTMLButtonElement>(`button[type="submit"][form="${form.id}"]`)
      submitBtn?.focus()
    } catch {
      if (superseded()) return
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      uploadedByOrder.set(orderId, {
        id: previous?.id ?? '',
        name: previous?.name ?? '',
        mimetype: previous?.mimetype ?? '',
        previewUrl: previous?.previewUrl ?? null,
        uploading: false,
        error: failedMsg,
      })
      setInlineError(form, 'proof', failedMsg)
      syncProof()
      scrollFirstError(form)
    }
  }

  // Track dialog mount/unmount and stale remaining updates from refreshOnRefusal.
  let wasCollectOpen = false
  let lastOrderId = ''
  const observer = new MutationObserver(() => {
    const form = activeCollectForm()
    if (form) {
      lastOrderId = form.dataset.orderId ?? lastOrderId
      if (!wasCollectOpen) {
        wasCollectOpen = true
        const currentRemaining = form.dataset.remaining
        const currency = form.dataset.currency ?? 'VND'
        if (lastOrderId && currentRemaining) {
          const minor = moneyMinor(currentRemaining, scaleOf(currency))
          staleRemainingByOrder.set(lastOrderId, { opened: minor, current: minor })
        }
      } else {
        syncStaleRemaining()
      }
    } else if (wasCollectOpen) {
      wasCollectOpen = false
      if (lastOrderId) clearUploadedProof(lastOrderId)
    }
  })
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-remaining'],
  })
  lifetime.addEventListener('abort', () => observer.disconnect(), { once: true })

  // Live formatting for amount inputs and live draft sync for observed payment controls
  root.addEventListener(
    'input',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement)) return
      const form = target.closest<HTMLFormElement>('form[data-sale-pay-dialog]')
      if (!form) return
      if (target.hasAttribute('data-sale-pay-amount')) {
        const currency = form.dataset.currency ?? 'VND'
        const locale = form.dataset.lang === 'en' ? 'en' : 'vi'
        formatLiveAmount(target, currency, locale)
      }
      if (target.hasAttribute('data-sale-pay-live')) {
        const start = target.selectionStart
        const end = target.selectionEnd
        triggerDraftSync(target)
        if (document.activeElement === target && start !== null && end !== null) {
          try {
            target.setSelectionRange(start, end)
          } catch {
            // Ignore on inputs that do not support selection ranges.
          }
        }
      }
    },
    { signal: lifetime, capture: true },
  )

  // Resolve percentage typed on blur
  root.addEventListener(
    'focusout',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement) || !target.hasAttribute('data-sale-pay-amount')) return
      if (!target.value.includes('%')) return
      const form = target.closest<HTMLFormElement>('form[data-sale-pay-dialog]')
      if (!form) return
      const currency = form.dataset.currency ?? 'VND'
      const locale = form.dataset.lang === 'en' ? 'en' : 'vi'
      const base = moneyMinor(form.dataset.percentBase ?? '0', scaleOf(currency))
      const parsed = parsePaymentAmount(target.value, currency, base)
      if (parsed && parsed.minor > 0n) {
        target.value = formatPaymentInput(parsed.minor, currency, locale)
        triggerDraftSync(target)
      }
    },
    { signal: lifetime },
  )

  // File picker change
  root.addEventListener(
    'change',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement)) return
      if (target.hasAttribute('data-sale-pay-proof-file')) {
        const form = target.closest<HTMLFormElement>('form[data-sale-pay-dialog="collect"]')
        const file = target.files?.[0]
        target.value = ''
        if (form && file) void uploadProofFile(form, file)
        return
      }
      if (target.hasAttribute('data-sale-pay-source')) {
        const form = target.closest<HTMLFormElement>('form[data-sale-pay-dialog="refund"]')
        if (!form) return
        const currency = form.dataset.currency ?? 'VND'
        const locale = form.dataset.lang === 'en' ? 'en' : 'vi'
        const scale = scaleOf(currency)
        const checkedBoxes = [
          ...form.querySelectorAll<HTMLInputElement>('input[data-sale-pay-source]:checked'),
        ]
        const ids = checkedBoxes.map((box) => box.value)
        const cap = checkedBoxes.reduce(
          (sum, box) => sum + moneyMinor(box.dataset.available ?? '0', scale),
          0n,
        )
        const selectedInput = form.querySelector<HTMLInputElement>('input[name="selectedSourceIds"]')
        const modeInput = form.querySelector<HTMLInputElement>('input[name="refundMethodMode"]')
        const amountInput = form.querySelector<HTMLInputElement>('input[name="amount"]')
        if (selectedInput) selectedInput.value = ids.join(',')
        if (modeInput) modeInput.value = 'original'
        if (amountInput) {
          amountInput.value = cap > 0n ? formatPaymentInput(cap, currency, locale) : ''
          triggerDraftSync(amountInput)
        }
        // Auto-select customer's original method when all checked sources share one valid non-COD configured method.
        const methods = [...new Set(checkedBoxes.map((box) => box.dataset.method ?? ''))]
        const uniform =
          methods.length === 1 && ['cash', 'transfer', 'card'].includes(methods[0]!) ? methods[0]! : ''
        for (const radio of form.querySelectorAll<HTMLInputElement>('input[type="radio"][name="method"]')) {
          radio.checked = Boolean(uniform && radio.value === uniform && !radio.disabled)
        }
        if (selectedInput) triggerDraftSync(selectedInput)
        if (modeInput) triggerDraftSync(modeInput)
      }
    },
    { signal: lifetime },
  )

  // The amount arrives filled in: select it on focus, so typing replaces it instead of adding digits.
  root.addEventListener(
    'focusin',
    (event) => {
      const target = event.target
      if (target instanceof HTMLInputElement && target.closest('.sale-pay-money')) target.select()
    },
    { signal: lifetime },
  )

  // Click handlers inside order page & dialogs
  root.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return

      // Clicking the big amount box focuses its input
      const moneyBox = target.closest<HTMLElement>('.sale-pay-money')
      if (moneyBox && !(target instanceof HTMLInputElement)) {
        moneyBox.querySelector<HTMLInputElement>('input')?.focus()
        return
      }

      // Quick amount chip (collect or refund)
      const amountChip = target.closest<HTMLButtonElement>('button[data-sale-pay-set-amount]')
      if (amountChip) {
        const form = amountChip.closest<HTMLFormElement>('form[data-sale-pay-dialog]')
        const fieldName = form?.dataset.salePayDialog === 'refund' ? 'amount' : 'value'
        const input = form?.querySelector<HTMLInputElement>(`input[name="${fieldName}"]`)
        if (input) {
          input.value = amountChip.dataset.salePaySetAmount ?? ''
          triggerDraftSync(input)
          input.focus()
        }
        return
      }

      // Refund reason quick chip
      const reasonChip = target.closest<HTMLButtonElement>('button[data-sale-pay-reason]')
      if (reasonChip) {
        const form = reasonChip.closest<HTMLFormElement>('form[data-sale-pay-dialog="refund"]')
        const input = form?.querySelector<HTMLInputElement>('input[name="reason"]')
        if (input) {
          input.value = reasonChip.dataset.salePayReason ?? ''
          triggerDraftSync(input)
        }
        return
      }

      // Toggle single vs original method in multi-source refund
      const modeToggle = target.closest<HTMLButtonElement>('button[data-sale-pay-toggle-mode]')
      if (modeToggle) {
        const form = modeToggle.closest<HTMLFormElement>('form[data-sale-pay-dialog="refund"]')
        const modeInput = form?.querySelector<HTMLInputElement>('input[name="refundMethodMode"]')
        if (modeInput) {
          modeInput.value = modeInput.value === 'single' ? 'original' : 'single'
          triggerDraftSync(modeInput)
        }
        return
      }

      // Proof file picker trigger
      const pickBtn = target.closest<HTMLButtonElement>('button[data-sale-pay-proof-pick]')
      if (pickBtn) {
        const form = pickBtn.closest<HTMLFormElement>('form[data-sale-pay-dialog="collect"]')
        form?.querySelector<HTMLInputElement>('input[data-sale-pay-proof-file]')?.click()
        return
      }

      // Remove uploaded proof
      const removeBtn = target.closest<HTMLButtonElement>('button[data-sale-pay-proof-remove]')
      if (removeBtn) {
        const form = removeBtn.closest<HTMLFormElement>('form[data-sale-pay-dialog="collect"]')
        const orderId = form?.dataset.orderId ?? ''
        if (orderId) {
          clearUploadedProof(orderId)
        }
        const proofInput = form?.querySelector<HTMLInputElement>('input[name="proofAttachmentId"]')
        if (proofInput) {
          proofInput.value = ''
          triggerDraftSync(proofInput)
        }
        if (form) bumpProofTick(form)
        form?.querySelector<HTMLButtonElement>('button[data-sale-pay-proof-pick]')?.focus()
        return
      }

      // Open image proof lightbox (from dialog preview OR from payments table row)
      const viewBtn = target.closest<HTMLButtonElement>('button[data-sale-pay-proof-view]')
      if (viewBtn) {
        const src = viewBtn.dataset.proofSrc
        if (!src) return
        openLightbox(
          root,
          src,
          viewBtn.dataset.proofAlt ?? viewBtn.textContent ?? '',
          viewBtn.dataset.closeLabel ?? 'Đóng',
        )
        return
      }
    },
    { signal: lifetime },
  )

  // Paste anywhere while Collect Payment dialog is open
  document.addEventListener(
    'paste',
    (event) => {
      const form = activeCollectForm()
      if (!form) return
      const clipboard = event.clipboardData
      if (!clipboard) return
      let file: File | null = clipboard.files?.[0] ?? null
      if (!file && clipboard.items) {
        for (const item of clipboard.items) {
          if (item.kind === 'file') {
            file = item.getAsFile()
            if (file) break
          }
        }
      }
      if (!file) return
      event.preventDefault()
      void uploadProofFile(form, file)
    },
    { signal: lifetime },
  )

  // Drag-and-drop onto Collect Payment dialog
  root.addEventListener(
    'dragover',
    (event) => {
      const form = activeCollectForm()
      if (!form) return
      const layer = form.closest('[data-ui="modal-layer"]') ?? form
      if (!layer.contains(event.target as Node | null)) return
      event.preventDefault()
      form.dataset.drag = 'true'
    },
    { signal: lifetime },
  )

  root.addEventListener(
    'dragleave',
    (event) => {
      const form = activeCollectForm()
      if (!form) return
      const layer = form.closest('[data-ui="modal-layer"]') ?? form
      const related = event.relatedTarget as Node | null
      if (!related || !layer.contains(related)) delete form.dataset.drag
    },
    { signal: lifetime },
  )

  root.addEventListener(
    'drop',
    (event) => {
      const form = activeCollectForm()
      if (!form) return
      const layer = form.closest('[data-ui="modal-layer"]') ?? form
      if (!layer.contains(event.target as Node | null)) return
      event.preventDefault()
      delete form.dataset.drag
      const file = event.dataTransfer?.files?.[0]
      if (file) void uploadProofFile(form, file)
    },
    { signal: lifetime },
  )

  // Client-side validation + guaranteed scroll-first-error-into-view before hitting network
  root.addEventListener(
    'submit',
    (event) => {
      const form = event.target instanceof HTMLFormElement ? event.target : null
      const dialogKind = form?.dataset.salePayDialog
      if (!form || !dialogKind) return

      const currency = form.dataset.currency ?? 'VND'
      const scale = scaleOf(currency)

      if (dialogKind === 'collect') {
        const orderId = form.dataset.orderId ?? ''
        const proofState = uploadedByOrder.get(orderId)
        if (proofState?.uploading) {
          event.preventDefault()
          event.stopImmediatePropagation()
          return
        }
        const total = moneyMinor(form.dataset.percentBase ?? '0', scale)
        const remaining = moneyMinor(form.dataset.remaining ?? '0', scale)
        const valueInput = form.querySelector<HTMLInputElement>('input[name="value"]')
        const parsed = parsePaymentAmount(valueInput?.value ?? '', currency, total)
        const chosenMethod = form.querySelector<HTMLInputElement>('input[name="method"]:checked')?.value ?? ''
        const refValue = (form.querySelector<HTMLInputElement>('input[name="reference"]')?.value ?? '').trim()
        const proofId = (
          form.querySelector<HTMLInputElement>('input[name="proofAttachmentId"]')?.value ?? ''
        ).trim()

        let blocked: HTMLElement | null = null
        if (!parsed || parsed.minor <= 0n) {
          setInlineError(form, 'value', form.dataset.errPositive ?? '')
          valueInput?.setAttribute('aria-invalid', 'true')
          blocked ??= valueInput
        } else if (parsed.minor > remaining) {
          setInlineError(form, 'value', form.dataset.errExceeds ?? '')
          valueInput?.setAttribute('aria-invalid', 'true')
          blocked ??= valueInput
        } else {
          setInlineError(form, 'value', null)
          valueInput?.setAttribute('aria-invalid', 'false')
        }

        if (!chosenMethod) {
          setInlineError(form, 'method', form.dataset.errMethod ?? '')
          blocked ??= form.querySelector<HTMLInputElement>('input[name="method"]:not(:disabled)')
        } else {
          setInlineError(form, 'method', null)
        }

        if (chosenMethod === 'transfer' && !refValue && !proofId) {
          setInlineError(form, 'proof', form.dataset.errProofMissing ?? '')
          blocked ??= form.querySelector<HTMLButtonElement>('button[data-sale-pay-proof-pick]')
        } else if (!proofState?.error) {
          setInlineError(form, 'proof', null)
        }

        if (blocked) {
          event.preventDefault()
          event.stopImmediatePropagation()
          blocked.focus({ preventScroll: true })
          scrollFirstError(form)
          return
        }
      }

      if (dialogKind === 'refund') {
        const cap = moneyMinor(form.dataset.percentBase ?? '0', scale)
        const amountInput = form.querySelector<HTMLInputElement>('input[name="amount"]')
        const parsed = parsePaymentAmount(amountInput?.value ?? '', currency, cap)
        const selectedCount = Number(form.dataset.selectedCount ?? '0')
        const needsSingleMethod = form.dataset.needsSingleMethod === 'true'
        const chosenMethod = form.querySelector<HTMLInputElement>('input[name="method"]:checked')?.value ?? ''
        const reasonInput = form.querySelector<HTMLInputElement>('input[name="reason"]')
        const reason = (reasonInput?.value ?? '').trim()

        let blocked: HTMLElement | null = null
        if (selectedCount <= 0 || cap <= 0n) {
          setInlineError(form, 'amount', form.dataset.errSelectSource ?? '')
          blocked ??= form.querySelector<HTMLInputElement>('input[data-sale-pay-source]')
        } else if (!parsed || parsed.minor <= 0n) {
          setInlineError(form, 'amount', form.dataset.errPositive ?? '')
          amountInput?.setAttribute('aria-invalid', 'true')
          blocked ??= amountInput
        } else if (parsed.minor > cap) {
          setInlineError(form, 'amount', form.dataset.errExceeds ?? '')
          amountInput?.setAttribute('aria-invalid', 'true')
          blocked ??= amountInput
        } else {
          setInlineError(form, 'amount', null)
          amountInput?.setAttribute('aria-invalid', 'false')
        }

        if (needsSingleMethod && !chosenMethod) {
          setInlineError(form, 'method', form.dataset.errMethod ?? '')
          blocked ??= form.querySelector<HTMLInputElement>('input[name="method"]:not(:disabled)')
        } else {
          setInlineError(form, 'method', null)
        }

        if (!reason) {
          setInlineError(form, 'reason', form.dataset.errReason ?? '')
          reasonInput?.setAttribute('aria-invalid', 'true')
          blocked ??= form.querySelector<HTMLButtonElement>('button[data-sale-pay-reason]') ?? reasonInput
        } else {
          setInlineError(form, 'reason', null)
          reasonInput?.setAttribute('aria-invalid', 'false')
        }

        if (blocked) {
          event.preventDefault()
          event.stopImmediatePropagation()
          blocked.focus({ preventScroll: true })
          scrollFirstError(form)
          return
        }
      }

      // If server returns an error later, ensure first visible error scrolls into view.
      setTimeout(() => {
        const current = activeCollectForm() ?? activeRefundForm()
        if (current) scrollFirstError(current)
      }, 250)
    },
    { signal: lifetime, capture: true },
  )
}
