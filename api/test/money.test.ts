import { describe, expect, it } from 'vitest'
import { formatINRPaise, parseRupeesToPaise } from '../../web/src/lib/money'

describe('INR amounts', () => {
  it.each([
    ['1', 100],
    ['0.01', 1],
    ['1250.50', 125050],
    [' 12.3 ', 1230],
    ['90071992547409.91', Number.MAX_SAFE_INTEGER],
  ])('parses ₹%s into %i paise without rounding', (input, expected) => {
    expect(parseRupeesToPaise(input)).toBe(expected)
  })

  it.each(['', '0', '-1', '1.001', '1e3', 'NaN', 'Infinity', '90071992547409.92'])(
    'rejects invalid rupee input %j',
    (input) => {
      expect(parseRupeesToPaise(input)).toBeNull()
    },
  )

  it('formats rupees with the INR symbol and Indian digit grouping', () => {
    expect(formatINRPaise(123456789)).toBe('₹12,34,567.89')
    expect(formatINRPaise(1)).toBe('₹0.01')
    expect(formatINRPaise(0)).toBe('₹0.00')
  })

  it('formats bigint totals without losing precision', () => {
    expect(formatINRPaise(12345678901234567890n)).toBe('₹1,23,45,67,89,01,23,45,678.90')
  })
})
