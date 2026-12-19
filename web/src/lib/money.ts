const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
})

export function parseRupeesToPaise(raw: string): number | null {
  const value = raw.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null

  const [rupees = '', paise = ''] = value.split('.')
  const totalPaise = BigInt(rupees) * 100n + BigInt(paise.padEnd(2, '0'))

  if (totalPaise <= 0n || totalPaise > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(totalPaise)
}

export function formatINRPaise(paise: number | bigint): string {
  const value =
    typeof paise === 'bigint' ? paise : Number.isSafeInteger(paise) ? BigInt(paise) : null
  if (value === null) return '—'

  const negative = value < 0n
  const absolute = negative ? -value : value
  const wholeRupees = absolute / 100n
  const fraction = String(absolute % 100n).padStart(2, '0')
  const formatted = inrFormatter
    .formatToParts(wholeRupees)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('')

  return negative ? `-${formatted}` : formatted
}
