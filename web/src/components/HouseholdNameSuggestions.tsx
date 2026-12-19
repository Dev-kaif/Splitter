import { Button } from '@/components/ui/button'

const suggestions = ['Home', 'Flat', 'Roommates', 'Family']

export function HouseholdNameSuggestions({
  name,
  onSelect,
  disabled = false,
}: {
  name: string
  onSelect: (name: string) => void
  disabled?: boolean
}) {
  return (
    <>
      <span className="ledger-house-suggestions-label">Or start with a suggestion</span>
      <div className="ledger-house-suggestions">
        {suggestions.map((suggestion) => (
          <Button
            key={suggestion}
            type="button"
            variant="outline"
            aria-pressed={name === suggestion}
            disabled={disabled}
            onClick={() => onSelect(suggestion)}
          >
            {suggestion}
          </Button>
        ))}
      </div>
    </>
  )
}
