import { useNavigate } from '@tanstack/react-router'
import { House } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCreateHome } from '../../hooks/useMutations'
import { hasInvalidNameStart } from '../../lib/name-validation'
import { HouseholdNameSuggestions } from '../HouseholdNameSuggestions'
import { useHousehold } from '../HouseholdContext'
import { Dialog } from './Dialog'

export function HomeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const { selectHome } = useHousehold()
  const navigate = useNavigate()
  const mutation = useCreateHome()
  const cleanName = name.trim()
  const invalidStart = hasInvalidNameStart(name)
  const isNameValid = cleanName.length > 0 && cleanName.length <= 100 && !invalidStart

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mutation.isPending) return

    if (!isNameValid) {
      toast.error('Enter a household name that starts with a letter and has up to 100 characters.')
      return
    }
    try {
      const home = await mutation.mutateAsync({ name: cleanName })
      toast.success('Household created. Add the people who share expenses with you.')
      selectHome(home.id)
      setName('')
      onClose()
      await navigate({ to: '/people' })
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Could not create household.')
    }
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="ledger-house-dialog"
      title="Create a household"
      description="Give your household a name. You can add the people you split bills with next."
      icon={<House size={24} />}
    >
      <form className="ledger-house-dialog-form" onSubmit={submit}>
        <label htmlFor="new-household-name">Household name</label>
        <input
          id="new-household-name"
          autoComplete="organization"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Maple Street Flat"
          maxLength={100}
          required
          aria-invalid={invalidStart || undefined}
          aria-describedby={invalidStart ? 'new-household-name-error' : undefined}
        />
        {invalidStart && (
          <small id="new-household-name-error" className="ledger-rename-error" role="alert">
            Household names must start with a letter.
          </small>
        )}
        <HouseholdNameSuggestions name={name} onSelect={setName} disabled={mutation.isPending} />
        <Button
          type="submit"
          className="ledger-create-house-submit"
          disabled={!isNameValid || mutation.isPending}
        >
          {mutation.isPending ? 'Creating…' : 'Create household'}
        </Button>
      </form>
    </Dialog>
  )
}
