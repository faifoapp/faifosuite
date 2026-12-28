import { DescriptionList, Link, Notice, Stack, Surface } from 'faifo-design'
import type { Context } from '../shared.ts'
import { t, money } from '../shared.ts'

export function aside(c: Context) {
  const entry = c.data.entry
  return (
    <Stack
      items={[
        c.data.warnings.length ? (
          <Notice
            tone="warning"
            title={t(c, 'warnings')}
            message={c.data.warnings.map((row) => t(c, `warning_${row.code}`, row.params)).join(' ')}
          />
        ) : null,
        !c.data.configured ? <Notice tone="warning" title={t(c, 'notConfigured')} message="" /> : null,
        <Surface
          title={entry ? t(c, 'entry') : t(c, 'posting')}
          body={
            <Stack
              items={[
                entry ? entry.href ? <Link href={entry.href} label={entry.name} /> : entry.name : null,
                // The aside is narrow: each line reads as its account, then the side and amount.
                c.data.lines.length ? (
                  <DescriptionList
                    items={c.data.lines.map((line, index) => ({
                      id: String(index),
                      label: String(line.account || '—'),
                      value: Number(line.debit)
                        ? `${t(c, 'debit')} ${money(c, line.debit)}`
                        : `${t(c, 'credit')} ${money(c, line.credit)}`,
                    }))}
                  />
                ) : null,
              ]}
            />
          }
        />,
      ]}
    />
  )
}
