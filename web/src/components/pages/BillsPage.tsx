import { Link } from '@tanstack/react-router'
import { Plus, ReceiptText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useBills } from '../../hooks/useHouseholdQueries'
import { useLedgerPayments } from '../../hooks/useLedgerPayments'
import type { BillRecord } from '../../lib/api/types'
import { BillDialog } from '../dialogs/BillDialog'
import { Dialog } from '../dialogs/Dialog'
import { useHousehold } from '../HouseholdContext'
import { Avatar, Filters, LoadError, MoneyText, Progress, percentage, StatusPill } from '../Ledger'
import { BillListSkeleton } from '../LoadingStates'

const filters = ['All', 'Pending', 'Settled'] as const
const paidCount = (bill: BillRecord) => bill.shares.filter((share) => share.paidAt).length

function BillDetails({ bill }: { bill: BillRecord }) {
  const { homeId, members } = useHousehold()
  const payment = useLedgerPayments(homeId)
  const [selection, setSelection] = useState<{ paid: boolean; ids: string[] }>({
    paid: false,
    ids: [],
  })
  const clearSelection = () => setSelection({ paid: false, ids: [] })
  const chosen = bill.shares.filter(
    (share) => selection.ids.includes(share.id) && Boolean(share.paidAt) === selection.paid,
  )
  const undoMode = chosen.length > 0 && selection.paid
  const pending = bill.shares.filter((share) => !share.paidAt)
  const selectionPaid = chosen.length ? selection.paid : selection.paid || pending.length === 0
  const selectableShares = bill.shares.filter(
    (share) =>
      Boolean(share.paidAt) === selectionPaid && (!selectionPaid || Boolean(share.paymentEventId)),
  )
  const allSelected =
    selectableShares.length > 0 && selectableShares.every((share) => chosen.includes(share))
  const undoSelected = () =>
    payment.undoSelected(
      chosen.flatMap((share) => (share.paymentEventId ? [share.paymentEventId] : [])),
      clearSelection,
    )
  const mark = (shares: typeof pending) =>
    payment.pay(
      shares.map((share) => ({ billId: bill.id, shareId: share.id })),
      clearSelection,
    )
  const amounts = bill.shares.map((share) => share.amountPaise)
  const equal = amounts.every((amount) => amount === amounts[0])
  return (
    <>
      <h2>
        {bill.title} · <MoneyText value={bill.totalPaise} />
      </h2>
      <small>
        {equal && amounts[0] !== undefined ? (
          <>
            <MoneyText value={amounts[0]} /> each ·{' '}
          </>
        ) : (
          'Uneven split · '
        )}
        {paidCount(bill)} of {bill.shares.length} paid
      </small>
      <div className="ledger-actions my-4">
        <Button
          className="button-primary flex-1"
          disabled={!chosen.length || payment.busy}
          onClick={undoMode ? undoSelected : () => mark(chosen)}
        >
          {undoMode ? 'Undo selected' : 'Mark selected paid'}
        </Button>
        <Button
          type="button"
          variant="outline"
          aria-label={
            allSelected
              ? 'Deselect all shares in this selection mode'
              : 'Select all shares in this selection mode'
          }
          disabled={!chosen.length || !selectableShares.length || payment.busy}
          onClick={() =>
            setSelection({
              paid: selectionPaid,
              ids: allSelected ? [] : selectableShares.map((share) => share.id),
            })
          }
        >
          {allSelected ? 'Deselect all' : 'Select all'}
        </Button>
      </div>
      {undoMode && <small role="status">Undo changes only the selected paid shares.</small>}
      <section className="ledger-scroll-list ledger-share-list" aria-label="Bill shares">
        {bill.shares.map((share) => {
          const name =
            members.find((member) => member.id === share.memberId)?.name ?? share.memberName
          const paid = Boolean(share.paidAt)
          const isSelected = chosen.some((item) => item.id === share.id)
          return (
            <div className={`ledger-row${isSelected ? ' is-selected' : ''}`} key={share.id}>
              <input
                type="checkbox"
                id={`bill-share-${share.id}`}
                aria-label={`Select ${name}’s share`}
                disabled={
                  payment.busy ||
                  (paid && !share.paymentEventId) ||
                  (chosen.length > 0 && paid !== selection.paid)
                }
                checked={chosen.some((item) => item.id === share.id)}
                onChange={(event) => {
                  const ids = chosen.map((item) => item.id)
                  setSelection({
                    paid,
                    ids: event.target.checked
                      ? [...ids, share.id]
                      : ids.filter((id) => id !== share.id),
                  })
                }}
              />
              <Avatar id={share.memberId} name={name} />
              <label className="ledger-grow font-semibold" htmlFor={`bill-share-${share.id}`}>
                {name}
              </label>
              <StatusPill settled={Boolean(share.paidAt)}>
                {share.paidAt ? 'Paid' : 'Pending'}
              </StatusPill>
              <MoneyText value={share.amountPaise} />
            </div>
          )
        })}
      </section>
    </>
  )
}

export function BillsPage() {
  const household = useHousehold()
  const bills = useBills(household.homeId)
  const [filter, setFilter] = useState<(typeof filters)[number]>('All')
  const [selection, setSelection] = useState<string>()
  const [addOpen, setAddOpen] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 900px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width: 900px)')
    const update = () => setMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const allBills = bills.data ?? []
  const visible = allBills.filter(
    (bill) =>
      filter === 'All' || (paidCount(bill) === bill.shares.length) === (filter === 'Settled'),
  )
  const selected = visible.find((bill) => bill.id === selection) ?? visible[0]
  const grouped = new Map<string, BillRecord[]>()
  for (const bill of visible) {
    const month = new Date(bill.createdAt).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    })
    grouped.set(month, [...(grouped.get(month) ?? []), bill])
  }
  return (
    <div
      className={`ledger-page ledger-grid ledger-bills-grid${allBills.length ? '' : ' is-empty'}`}
    >
      <section className="ledger-bill-list">
        <div className="ledger-heading">
          <h1>Bills</h1>
          <Filters values={filters} value={filter} onChange={setFilter} />
        </div>
        {household.homesError || household.homeError || bills.isError ? (
          <LoadError
            retry={() => {
              void household.refreshHomes()
              if (household.homeId) {
                void household.refreshHome()
                void bills.refetch()
              }
            }}
          />
        ) : household.isHomesPending ||
          household.isHomePending ||
          (household.home && bills.isPending) ? (
          <BillListSkeleton />
        ) : !allBills.length ? (
          <section className="ledger-card ledger-bills-empty">
            {!household.activeMembers.length ? (
              <>
                <div className="ledger-bills-empty-icon" aria-hidden="true">
                  <ReceiptText size={24} />
                </div>
                <h2>Bills need people to split with</h2>
                <p>
                  Add at least one household member, then your first bill can be split equally in
                  one step.
                </p>
                {household.home?.archivedAt ? (
                  <Button className="button-primary" disabled>
                    Add members
                  </Button>
                ) : (
                  <Button className="button-primary" asChild>
                    <Link to="/people">Add members</Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <div
                  className="ledger-bills-member-stack"
                  role="img"
                  aria-label={`${household.activeMembers.length} members are ready`}
                >
                  {household.activeMembers.slice(0, 5).map((member) => (
                    <Avatar key={member.id} id={member.id} name={member.name} />
                  ))}
                  {household.activeMembers.length > 5 && (
                    <span aria-hidden="true">+{household.activeMembers.length - 5}</span>
                  )}
                </div>
                <h2>Add your first bill</h2>
                <p>
                  {household.activeMembers.length}{' '}
                  {household.activeMembers.length === 1 ? 'member is' : 'members are'} ready. A bill
                  is split equally, for example ₹
                  {(household.activeMembers.length * 200).toLocaleString('en-IN')} becomes ₹200
                  each.
                </p>
                <Button
                  className="button-primary"
                  disabled={Boolean(household.home?.archivedAt)}
                  onClick={() => setAddOpen(true)}
                >
                  <Plus aria-hidden="true" /> Add your first bill
                </Button>
              </>
            )}
          </section>
        ) : !visible.length ? (
          <div className="ledger-card">
            <p>No {filter === 'All' ? '' : filter.toLowerCase()} bills to show.</p>
            {filter !== 'All' ? (
              <Button onClick={() => setFilter('All')}>Show all bills</Button>
            ) : household.activeMembers.length && !household.home?.archivedAt ? (
              <Button onClick={() => setAddOpen(true)}>Add your first bill</Button>
            ) : (
              <Link to="/people">Manage household members</Link>
            )}
          </div>
        ) : (
          [...grouped].map(([month, records]) => (
            <section key={month}>
              <h2 className="ledger-month">{month}</h2>
              {records.map((bill) => {
                const count = paidCount(bill)
                return (
                  <button
                    className="ledger-bill-row ledger-heading"
                    type="button"
                    aria-pressed={selected?.id === bill.id}
                    key={bill.id}
                    onClick={() => {
                      setSelection(bill.id)
                      setSheet(true)
                    }}
                  >
                    <Avatar id={bill.id} name={bill.title} />
                    <span className="ledger-grow">
                      <strong>{bill.title}</strong>
                      <small>
                        {new Date(bill.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        · {bill.shares.length} members
                      </small>
                      <Progress percent={percentage(BigInt(count), BigInt(bill.shares.length))} />
                    </span>
                    <StatusPill settled={count === bill.shares.length}>
                      {count} of {bill.shares.length} paid
                    </StatusPill>
                    <MoneyText value={bill.totalPaise} />
                  </button>
                )
              })}
            </section>
          ))
        )}
      </section>
      {addOpen && <BillDialog key={household.homeId} onClose={() => setAddOpen(false)} />}
      {selected &&
        (mobile ? (
          sheet && (
            <Dialog
              title="Bill details"
              open
              onClose={() => setSheet(false)}
              className="ledger-sheet"
            >
              <BillDetails key={selected.id} bill={selected} />
            </Dialog>
          )
        ) : (
          <aside className="ledger-card ledger-fill-card">
            <BillDetails key={selected.id} bill={selected} />
          </aside>
        ))}
    </div>
  )
}
