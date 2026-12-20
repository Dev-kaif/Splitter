export function hasInvalidNameStart(value: string) {
  const name = value.trim()
  return name.length > 0 && !/^\p{L}/u.test(name)
}
