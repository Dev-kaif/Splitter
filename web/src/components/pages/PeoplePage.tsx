import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MoreHorizontal, Pencil, Plus, ReceiptText, Search, UserRoundX } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { householdKeys, useBills } from '../../hooks/useHouseholdQueries'
import { useRowReveal } from '../../hooks/useLedgerMotion'
import { matchesLedgerSearch, useLedgerSearch } from '../../hooks/useLedgerSearch'
import { useMobileLayout } from '../../hooks/useMobileLayout'
import { useCreateHome, useCreateMember } from '../../hooks/useMutations'
import { request } from '../../lib/api/client'
import type { HomeMember } from '../../lib/api/types'
import { authClient } from '../../lib/auth/client'
import { totalsByMember } from '../../lib/ledger'
import { formatINRPaise } from '../../lib/money'
import { hasInvalidNameStart } from '../../lib/name-validation'
import { BillDialog } from '../dialogs/BillDialog'
import { Dialog } from '../dialogs/Dialog'
import { HouseholdNameSuggestions } from '../HouseholdNameSuggestions'
import { useHousehold } from '../HouseholdContext'
import { Avatar, Filters, LoadError, MoneyText, StatusPill } from '../Ledger'
import { LedgerSearch } from '../LedgerSearch'
import { LoadMoreRows, useVisibleRows } from '../LoadMoreRows'
import { MemberListSkeleton } from '../LoadingStates'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'

const filters = ['All', 'Owes', 'Settled'] as const
type PeopleFilter = (typeof filters)[number]

function normalizeMemberName(name: string) {
  return name.trim().toLowerCase()
}

function NoHouseholdSetup({ userName }: { userName: string }) {
  const household = useHousehold()
  const navigate = useNavigate()
  const createHome = useCreateHome()
  const [name, setName] = useState('')
  const cleanName = name.trim()
  const invalidStart = hasInvalidNameStart(name)
  const validName = cleanName.length > 0 && cleanName.length <= 100 && !invalidStart

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validName || createHome.isPending) return

    try {
      const home = await createHome.mutateAsync({ name: cleanName })
      household.selectHome(home.id)
      toast.success('Household created')
      await navigate({ to: '/dashboard' })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create household')
    }
  }

  return (
    <section className="ledger-no-household-setup">
      <div className="ledger-no-household-illustration" aria-hidden="true">
        <span className="illustration-sun" />
        <div className="illustration-house">
          <i />
          <b />
          <em />
        </div>
      </div>
      <h1>Welcome, {userName}</h1>
      <p>Set up your first household. It’s the home you’ll split bills in.</p>

      <form className="ledger-card ledger-create-house-form" onSubmit={submit}>
        <label htmlFor="household-name">Household name</label>
        <input
          id="household-name"
          autoComplete="organization"
          maxLength={100}
          placeholder="e.g. Flat 4B"
          value={name}
          aria-invalid={invalidStart || undefined}
          aria-describedby={invalidStart ? 'household-name-error' : undefined}
          onChange={(event) => setName(event.target.value)}
        />
        {invalidStart && (
          <small id="household-name-error" className="ledger-rename-error" role="alert">
            Household names must start with a letter.
          </small>
        )}
        <HouseholdNameSuggestions name={name} onSelect={setName} disabled={createHome.isPending} />
        <Button
          type="submit"
          className="ledger-create-house-submit"
          disabled={!validName || createHome.isPending}
        >
          {createHome.isPending ? 'Creating…' : 'Create household'}
        </Button>
      </form>

      <ol className="ledger-setup-progress" aria-label="Setup progress">
        <li aria-current="step">
          <span /> Household
        </li>
        <li>
          <span /> Members
        </li>
        <li>
          <span /> First bill
        </li>
      </ol>
    </section>
  )
}

export function PeoplePage() {
  const household = useHousehold()
  const session = authClient.useSession()
  const bills = useBills(household.homeId)
  const client = useQueryClient()
  const people = useRef<HTMLElement>(null)
  const search = useLedgerSearch()
  const loading =
    household.isHomesPending ||
    household.isHomePending ||
    Boolean(household.home && bills.isPending)
  useRowReveal(people, loading)
  const addMember = useCreateMember(household.homeId ?? '')
  const [name, setName] = useState('')
  const [isAddingNames, setIsAddingNames] = useState(false)
  const [selected, setSelected] = useState<string>()
  const memberDetail = useRef<HTMLElement>(null)
  const mobile = useMobileLayout()
  const [filter, setFilter] = useState<PeopleFilter>('All')
  const [rename, setRename] = useState<{ id: string; name: string }>()
  const [remove, setRemove] = useState<HomeMember>()
  const [addBillOpen, setAddBillOpen] = useState(false)
  const homeId = household.homeId
  const selfName =
    session.data?.user.name?.trim() || session.data?.user.email?.split('@')[0] || 'You'
  const updateMember = useMutation({
    mutationFn: ({ id, ...update }: { id: string; name?: string; archive?: boolean }) =>
      request(`/homes/${encodeURIComponent(homeId ?? '')}/members/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(update),
      }),
    onSuccess: async (_data, update) => {
      setRename(undefined)
      setRemove(undefined)
      await client.invalidateQueries({ queryKey: householdKeys.home(homeId ?? '') })
      toast.success(update.archive ? 'Member removed from future bills' : 'Member renamed')
    },
    onError: (error) => toast.error(error.message),
  })
  const cleanNames = name
    .split(',')
    .map((memberName) => memberName.trim())
    .filter(Boolean)
  const knownNames = new Set(household.members.map((member) => normalizeMemberName(member.name)))
  const enteredNames = new Set<string>()
  const duplicate = cleanNames.some((memberName) => {
    const normalizedName = normalizeMemberName(memberName)
    if (knownNames.has(normalizedName) || enteredNames.has(normalizedName)) return true
    enteredNames.add(normalizedName)
    return false
  })
  const invalidStart = cleanNames.some(hasInvalidNameStart)
  const validName =
    cleanNames.length > 0 &&
    !invalidStart &&
    cleanNames.every((memberName) => memberName.length <= 100)
  const invalidRenameStart = rename ? hasInvalidNameStart(rename.name) : false
  const duplicateRename = Boolean(
    rename &&
    household.members.some(
      (member) =>
        member.id !== rename.id &&
        normalizeMemberName(member.name) === normalizeMemberName(rename.name),
    ),
  )
  const billsData = bills.data ?? []
  const memberTotals = totalsByMember(billsData)
  const members = household.members.map((member) => ({
    member,
    ...(memberTotals.get(member.id) ?? { paid: 0n, pending: 0n }),
  }))
  const totalPending = members.reduce((total, entry) => total + entry.pending, 0n)
  const visibleMembers = members.filter(({ member, pending }) => {
    if (!matchesLedgerSearch(member.name, search.query)) return false
    if (filter === 'Owes') return pending > 0n
    if (filter === 'Settled') return pending === 0n
    return true
  })
  const memberRows = useVisibleRows(
    visibleMembers.length,
    25,
    JSON.stringify([homeId, filter, search.query]),
  )
  const selectedEntry =
    visibleMembers.find(({ member }) => member.id === selected) ?? visibleMembers[0]
  const memberHistory = selectedEntry
    ? billsData.flatMap((bill) => {
        const share = bill.shares.find((item) => item.memberId === selectedEntry.member.id)
        return share ? [{ bill, share }] : []
      })
    : []
  const selectedMemberHasBills = memberHistory.length > 0
  const nameCounts = new Map<string, number>()
  for (const { member } of members) {
    const key = normalizeMemberName(member.name)
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
  }

  function openMember(memberId: string) {
    setSelected(memberId)
    if (mobile) requestAnimationFrame(() => memberDetail.current?.scrollIntoView())
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validName || duplicate || isAddingNames || addMember.isPending || !homeId) return
    const added: string[] = []
    setIsAddingNames(true)
    try {
      for (const [index, memberName] of cleanNames.entries()) {
        try {
          await addMember.mutateAsync({ name: memberName })
          added.push(memberName)
        } catch (error) {
          setName(cleanNames.slice(index).join(', '))
          if (added.length) {
            toast.success(
              added.length === 1 ? `${added[0]} added` : `${added.length} members added`,
            )
          }
          toast.error(error instanceof Error ? error.message : 'Could not add member')
          return
        }
      }
      setName('')
      toast.success(added.length === 1 ? `${added[0]} added` : `${added.length} members added`)
    } finally {
      setIsAddingNames(false)
    }
  }

  async function addYourself() {
    if (!homeId || household.home?.archivedAt || isAddingNames || addMember.isPending) return
    if (hasInvalidNameStart(selfName)) {
      toast.error('Member names must start with a letter. Enter a name in the member form.')
      return
    }
    setIsAddingNames(true)
    try {
      const member = await addMember.mutateAsync({ name: selfName })
      setSelected(member.id)
      toast.success(`${member.name} added`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not add you')
    } finally {
      setIsAddingNames(false)
    }
  }

  return (
    <main ref={people} className="ledger-page ledger-people-page">
      {household.homesError || household.homeError || bills.isError ? (
        <LoadError
          retry={() => {
            void household.refreshHomes()
            if (homeId) {
              void household.refreshHome()
              void bills.refetch()
            }
          }}
        />
      ) : loading ? (
        <MemberListSkeleton />
      ) : !household.home ? (
        <NoHouseholdSetup userName={selfName} />
      ) : (
        <>
          <header className="ledger-people-heading">
            <div>
              <h1>People</h1>
              <p>
                {members.length === 0
                  ? 'No members yet'
                  : `${members.length} ${members.length === 1 ? 'member' : 'members'} · ${
                      totalPending > 0n
                        ? `${formatINRPaise(totalPending)} pending in total`
                        : 'Household settled'
                    }`}
              </p>
            </div>
            {members.length > 0 && <Filters values={filters} value={filter} onChange={setFilter} />}
          </header>

          {!household.home.archivedAt && (
            <form
              className={`ledger-card ledger-member-form${members.length === 0 ? ' is-empty' : ''}`}
              onSubmit={submit}
            >
              <label
                className={members.length === 0 ? 'ledger-member-form-label' : 'sr-only'}
                htmlFor="add-member"
              >
                {members.length === 0 ? 'Who do you split bills with?' : 'Add a household member'}
              </label>
              <input
                id="add-member"
                value={name}
                maxLength={1000}
                placeholder="Type a name, e.g. “Riya”"
                onChange={(event) => setName(event.target.value)}
                aria-describedby={
                  invalidStart
                    ? 'member-name-error'
                    : duplicate && !isAddingNames
                      ? 'duplicate-name'
                      : undefined
                }
                aria-invalid={invalidStart || duplicate || undefined}
              />
              <Button
                type="submit"
                className="button-primary"
                disabled={!validName || duplicate || isAddingNames || addMember.isPending}
              >
                {isAddingNames || addMember.isPending ? (
                  'Adding…'
                ) : (
                  <>
                    <Plus aria-hidden="true" /> Add member
                  </>
                )}
              </Button>
              {invalidStart ? (
                <p id="member-name-error" role="alert">
                  Each member name must start with a letter.
                </p>
              ) : (
                duplicate &&
                !isAddingNames && (
                  <p id="duplicate-name" role="alert">
                    Each member name must be unique within this household.
                  </p>
                )
              )}
              {members.length === 0 && (
                <small className="ledger-member-form-tip">
                  Tip: paste several names separated by commas to add everyone at once.
                </small>
              )}
            </form>
          )}

          {members.length > 0 && (
            <LedgerSearch label="Search people" resultCount={visibleMembers.length} {...search} />
          )}

          {!household.members.length ? (
            <section className="ledger-card ledger-people-empty">
              <div className="aside-illustration" aria-hidden="true">
                <span className="illustration-sun" />
                <div className="illustration-house">
                  <i />
                  <b />
                  <em />
                </div>
              </div>
              <h2>Make room for everyone</h2>
              <p>
                Start with yourself, then add the people who share your costs. Each member keeps
                their own payment history.
              </p>
              <Button
                variant="outline"
                disabled={isAddingNames || addMember.isPending}
                onClick={() => void addYourself()}
              >
                {isAddingNames ? 'Adding you…' : `Add yourself (${selfName})`}
              </Button>
            </section>
          ) : (
            <div className="ledger-people-layout">
              <section
                className="ledger-card ledger-member-table-card"
                aria-label="Household members"
              >
                {!visibleMembers.length ? (
                  <div className="ledger-people-filter-empty">
                    <span className="ledger-bills-empty-icon" aria-hidden="true">
                      <Search size={24} />
                    </span>
                    <h2>{search.query ? 'No people found' : 'No members match this filter'}</h2>
                    {search.query && <p>Try a different name or clear your search.</p>}
                    <Button
                      variant="outline"
                      onClick={() => {
                        search.update('')
                        setFilter('All')
                      }}
                    >
                      Show everyone
                    </Button>
                  </div>
                ) : (
                  <div className="ledger-member-table-scroll">
                    <table className="ledger-member-table">
                      <thead>
                        <tr>
                          <th scope="col">Member</th>
                          <th scope="col">Paid</th>
                          <th scope="col">Pending</th>
                          <th scope="col" className="ledger-member-status">
                            Status
                          </th>
                          <th scope="col">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMembers
                          .slice(0, memberRows.count)
                          .map(({ member, paid, pending }) => {
                            const isSelected = selectedEntry?.member.id === member.id
                            const hasDuplicateName =
                              (nameCounts.get(normalizeMemberName(member.name)) ?? 0) > 1

                            return (
                              <tr
                                data-reveal-row
                                className={isSelected ? 'is-selected' : ''}
                                key={member.id}
                              >
                                <td>
                                  <button
                                    type="button"
                                    className="ledger-person-select"
                                    aria-pressed={isSelected}
                                    onClick={() => {
                                      openMember(member.id)
                                      setRename(undefined)
                                    }}
                                  >
                                    <Avatar id={member.id} name={member.name} />
                                    <span className="ledger-person-name">{member.name}</span>
                                    {hasDuplicateName && (
                                      <span className="ledger-duplicate-pill">Same name</span>
                                    )}
                                    {member.archivedAt && (
                                      <span className="ledger-archived-label">Removed</span>
                                    )}
                                  </button>
                                </td>
                                <td>{paid > 0n ? <MoneyText value={paid} /> : '—'}</td>
                                <td className={pending > 0n ? 'has-pending' : ''}>
                                  {pending > 0n ? <MoneyText value={pending} /> : '—'}
                                </td>
                                <td className="ledger-member-status">
                                  <StatusPill settled={pending === 0n}>
                                    {pending > 0n ? 'Pending' : 'Settled'}
                                  </StatusPill>
                                </td>
                                <td className="ledger-person-actions">
                                  {!member.archivedAt && !household.home?.archivedAt && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="icon-sm"
                                          className="ledger-member-action-trigger"
                                          aria-label={`Actions for ${member.name}`}
                                        >
                                          <MoreHorizontal aria-hidden="true" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="w-40">
                                        <DropdownMenuItem
                                          onSelect={() => {
                                            openMember(member.id)
                                            setRename({ id: member.id, name: member.name })
                                          }}
                                        >
                                          <Pencil aria-hidden="true" /> Rename
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          variant="destructive"
                                          onSelect={() => {
                                            setSelected(member.id)
                                            setRemove(member)
                                          }}
                                        >
                                          <UserRoundX aria-hidden="true" /> Remove
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                      </tbody>
                    </table>
                    {memberRows.hasMore && (
                      <LoadMoreRows label="Load more members" onLoad={memberRows.loadMore} />
                    )}
                  </div>
                )}
              </section>

              {selectedEntry && (
                <aside ref={memberDetail} className="ledger-card ledger-member-detail">
                  <header className="ledger-member-detail-heading">
                    <Avatar id={selectedEntry.member.id} name={selectedEntry.member.name} />
                    <div className="ledger-grow">
                      <h2>{selectedEntry.member.name}</h2>
                      <small>Payment history</small>
                    </div>
                  </header>

                  <div
                    className={`ledger-member-stats${selectedMemberHasBills ? '' : ' is-empty'}`}
                  >
                    <div className="ledger-person-stat is-collected">
                      <span>Paid</span>
                      <strong>
                        {selectedEntry.paid > 0n || !selectedMemberHasBills
                          ? formatINRPaise(selectedEntry.paid)
                          : '—'}
                      </strong>
                    </div>
                    <div className="ledger-person-stat is-outstanding">
                      <span>Pending</span>
                      <strong>
                        {selectedEntry.pending > 0n
                          ? formatINRPaise(selectedEntry.pending)
                          : selectedMemberHasBills
                            ? 'Settled'
                            : formatINRPaise(selectedEntry.pending)}
                      </strong>
                    </div>
                  </div>

                  <section
                    className={`ledger-member-history${selectedMemberHasBills ? '' : ' is-empty'}`}
                    aria-label={`${selectedEntry.member.name} payment history`}
                  >
                    {selectedMemberHasBills ? (
                      memberHistory.map(({ bill, share }) => (
                        <div data-reveal-row className="ledger-member-history-row" key={bill.id}>
                          <div className="ledger-grow">
                            <strong>Bill “{bill.title}”</strong>
                            <small>
                              {new Date(bill.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </small>
                          </div>
                          <StatusPill settled={Boolean(share.paidAt) || share.amountPaise === 0}>
                            {share.amountPaise === 0
                              ? 'Settled'
                              : share.paidAt
                                ? 'Paid'
                                : 'Pending'}
                          </StatusPill>
                          <MoneyText value={share.amountPaise} />
                        </div>
                      ))
                    ) : (
                      <div className="ledger-member-no-bills">
                        <span className="ledger-member-no-bills-icon" aria-hidden="true">
                          <ReceiptText />
                        </span>
                        <h3>No bills for {selectedEntry.member.name} yet</h3>
                        <p>
                          Their share will appear here the next time you include them in a bill.
                        </p>
                        {!selectedEntry.member.archivedAt &&
                          !household.home.archivedAt &&
                          household.activeMembers.length > 0 && (
                            <Button
                              className="button-primary ledger-member-no-bills-action"
                              onClick={() => setAddBillOpen(true)}
                            >
                              <Plus aria-hidden="true" /> Add a bill
                            </Button>
                          )}
                      </div>
                    )}
                  </section>

                  <div className="ledger-member-controls">
                    {rename?.id === selectedEntry.member.id ? (
                      <form
                        className="ledger-rename-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          if (
                            rename.name.trim() &&
                            !invalidRenameStart &&
                            !duplicateRename &&
                            !updateMember.isPending
                          ) {
                            updateMember.mutate({
                              id: selectedEntry.member.id,
                              name: rename.name.trim(),
                            })
                          }
                        }}
                      >
                        <label htmlFor="rename-member">Member name</label>
                        <input
                          id="rename-member"
                          value={rename.name}
                          maxLength={100}
                          aria-invalid={invalidRenameStart || duplicateRename || undefined}
                          aria-describedby={
                            invalidRenameStart || duplicateRename
                              ? 'rename-member-error'
                              : undefined
                          }
                          onChange={(event) =>
                            setRename({ id: selectedEntry.member.id, name: event.target.value })
                          }
                        />
                        {(invalidRenameStart || duplicateRename) && (
                          <p id="rename-member-error" className="ledger-rename-error" role="alert">
                            {invalidRenameStart
                              ? 'Member names must start with a letter.'
                              : 'A member with this name already exists in this household.'}
                          </p>
                        )}
                        <div className="ledger-actions">
                          <Button
                            type="submit"
                            className="ledger-member-control-button ledger-member-control-primary"
                            disabled={
                              !rename.name.trim() ||
                              invalidRenameStart ||
                              duplicateRename ||
                              updateMember.isPending
                            }
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="ledger-member-control-button"
                            onClick={() => setRename(undefined)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : !selectedEntry.member.archivedAt && !household.home.archivedAt ? (
                      <div className="ledger-actions">
                        <Button
                          variant="outline"
                          className="ledger-member-control-button"
                          onClick={() =>
                            setRename({
                              id: selectedEntry.member.id,
                              name: selectedEntry.member.name,
                            })
                          }
                        >
                          Rename
                        </Button>
                        <Button
                          variant="outline"
                          className="ledger-member-control-button ledger-member-control-remove"
                          onClick={() => setRemove(selectedEntry.member)}
                        >
                          Remove
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </aside>
              )}
            </div>
          )}
        </>
      )}

      {remove && (
        <Dialog
          title={`Remove ${remove.name}?`}
          description="Their bill history and outstanding shares will stay in the household."
          open
          onClose={() => setRemove(undefined)}
        >
          <div className="ledger-actions">
            <Button variant="outline" onClick={() => setRemove(undefined)}>
              Cancel
            </Button>
            <Button
              disabled={updateMember.isPending}
              onClick={() => updateMember.mutate({ id: remove.id, archive: true })}
            >
              Remove member
            </Button>
          </div>
        </Dialog>
      )}
      <BillDialog key={homeId} open={addBillOpen} onClose={() => setAddBillOpen(false)} />
    </main>
  )
}
