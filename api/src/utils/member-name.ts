// Compare names consistently while preserving the spelling shown to the household.
export function normalizeMemberName(name: string): string {
  return name.trim().toLowerCase()
}
