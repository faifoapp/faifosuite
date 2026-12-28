import type { Adapter } from '@faifoapp/ketjs'

export type Statement = { sql: string; bound: number; rows: number; ms: number }

/** The same adapter, telling `seen` of every read through it and through its transactions. */
export const observed = (adapter: Adapter, seen: (statement: Statement) => void): Adapter =>
  new Proxy(adapter, {
    get(target, key) {
      const value = Reflect.get(target, key, target) as unknown
      if (typeof value !== 'function') return value
      if (key === 'all')
        return async (...args: Parameters<Adapter['all']>) => {
          const started = performance.now()
          const rows = await target.all(...args)
          seen({
            sql: args[0],
            bound: args[1]?.length ?? 0,
            rows: rows.length,
            ms: performance.now() - started,
          })
          return rows
        }
      if (key === 'tx')
        return (work: (inner: Adapter) => Promise<unknown>, ...rest: unknown[]) =>
          (value as (...args: unknown[]) => unknown).call(
            target,
            (inner: Adapter) => work(observed(inner, seen)),
            ...rest,
          )
      return (value as (...args: unknown[]) => unknown).bind(target)
    },
  })
