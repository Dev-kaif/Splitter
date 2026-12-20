import { expect, it } from 'vitest'
import { normalizeOrigin } from '../src/utils/origin.js'

it('normalizes configured origins to match browser Origin headers', () => {
  expect(normalizeOrigin(' https://hearth.devkaif.in/ ')).toBe('https://hearth.devkaif.in')
  expect(normalizeOrigin('http://localhost:5173/')).toBe('http://localhost:5173')
})

it.each([
  'https://example.com/path',
  'https://user:password@example.com',
  'https://example.com?query=value',
  'https://example.com#fragment',
  'file:///tmp',
  'invalid',
])('rejects invalid origin configuration: %s', (value) => {
  expect(() => normalizeOrigin(value)).toThrow()
})
