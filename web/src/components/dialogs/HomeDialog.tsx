import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCreateHome } from '../../hooks/useMutations'
import { useHousehold } from '../HouseholdContext'
import { Dialog } from './Dialog'

export function HomeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const { selectHome } = useHousehold()
  const navigate = useNavigate()
  const mutation = useCreateHome()
  const cleanName = name.trim()
  const isNameValid = cleanName.length > 0 && cleanName.length <= 100

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mutation.isPending) return

    if (!isNameValid) {
      toast.error('Enter a household name up to 100 characters.')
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
      title="Create a household"
      description="Start a shared space for the people and bills you live with."
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Household name
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Maple Street Flat"
            maxLength={100}
          />
        </label>
        <Button
          variant="default"
          type="submit"
          className="button button-primary full-width h-auto"
          disabled={!isNameValid || mutation.isPending}
        >
          {mutation.isPending ? 'Creating…' : 'Create household'}
        </Button>
        <p className="form-footnote">You can add household members in the next step.</p>
      </form>
    </Dialog>
  )
}
