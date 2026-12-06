export function formatUsd(value: number | null): string {
  if (value === null) return '—'
  const abs = Math.abs(value)
  const digits = abs > 0 && abs < 1 ? 4 : 2
  return value.toLocaleString('en-US', {
    currency: 'USD',
    maximumFractionDigits: digits,
    minimumFractionDigits: 2,
    style: 'currency',
  })
}

export function formatSignedUsd(value: number | null): string {
  if (value === null) return '—'
  // Anything that rounds to $0.00 gets no sign.
  if (Math.abs(value) < 0.005) return formatUsd(0)
  return `${value > 0 ? '+' : '−'}${formatUsd(Math.abs(value))}`
}

export function formatPct(value: number | null): string {
  if (value === null) return '—'
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}
