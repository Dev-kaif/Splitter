import { Link } from '@tanstack/react-router'
import { Plus, ReceiptText, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useBillPages } from '../../hooks/useHouseholdQueries'
import { useRowReveal } from '../../hooks/useLedgerMotion'
import { useLedgerSearch } from '../../hooks/useLedgerSearch'
import { useLedgerPayments } from '../../hooks/useLedgerPayments'
import { useMobileLayout } from '../../hooks/useMobileLayout'
import type { BillRecord } from '../../lib/api/types'
import { percentage } from '../../lib/ledger'
import { BillDialog } from '../dialogs/BillDialog'
import { Dialog } from '../dialogs/Dialog'
import { useHousehold } from '../HouseholdContext'
import { Avatar, Filters, LoadError, MoneyText, Progress, StatusPill } from '../Ledger'
import { LedgerCheckmark } from '../LedgerCheckmark'
import { LedgerSearch } from '../LedgerSearch'
import { LoadMoreRows } from '../LoadMoreRows'
import { BillDetailSkeleton, BillListSkeleton, SearchPlaceholder } from '../LoadingStates'

const filters = ['All', 'Pending', 'Settled'] as const
const settledCount = (bill: BillRecord) =>
  bill.shares.filter((share) => share.paidAt || share.amountPaise === 0).length

function BillDetails({ bill }: { bill: BillRecord }) {
  const shareList = useRef<HTMLElement>(null)
  useRowReveal(shareList)
  const { homeId, members } = useHousehold()
  const payment = useLedgerPayments(homeId)
  const memberNames = new Map(members.map(({ id, name }) => [id, name]))
  const [selection, setSelection] = useState<{
    paid: boolean
    entries: Map<string, string | undefined>
  }>({
    paid: false,
    entries: new Map(),
  })
  const clearSelection = () => setSelection({ paid: false, entries: new Map() })
  const chosen = bill.shares.filter(
    (share) =>
      selection.entries.has(share.id) &&
      selection.entries.get(share.id) === share.paymentEventId &&
      Boolean(share.paidAt) === selection.paid,
  )
  const undoMode = chosen.length > 0 && selection.paid
  const selectionPaid = selection.paid
  const selectableShares = bill.shares.filter((share) =>
    selectionPaid
      ? Boolean(share.paidAt && share.paymentEventId)
      : !share.paidAt && share.amountPaise > 0,
  )
  const allSelected =
    selectableShares.length > 0 && selectableShares.every((share) => chosen.includes(share))
  const undoSelected = () =>
    payment.undoSelected(
      chosen.flatMap((share) => {
        const eventId = selection.entries.get(share.id)
        return eventId ? [eventId] : []
      }),
      clearSelection,
    )
  const mark = (shares: BillRecord['shares']) =>
    payment.pay(
      shares.map((share) => ({ billId: bill.id, shareId: share.id })),
      clearSelection,
    )
  const amounts = bill.shares.map((share) => share.amountPaise)
  const equal = amounts.every((amount) => amount === amounts[0])
  return (
    <>
      <header className="ledger-bill-summary">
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
          {settledCount(bill)} of {bill.shares.length} settled
        </small>
      </header>
      <div className="ledger-actions ledger-bill-actions">
        <Button
          className="button-primary flex-1"
          data-payment-action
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
              entries: new Map(
                allSelected
                  ? []
                  : selectableShares.map((share) => [share.id, share.paymentEventId]),
              ),
            })
          }
        >
          {allSelected ? 'Deselect all' : 'Select all'}
        </Button>
      </div>
      <section
        ref={shareList}
        className="ledger-scroll-list ledger-share-list"
        aria-label="Bill shares"
      >
        {bill.shares.map((share) => {
          const name = memberNames.get(share.memberId) ?? share.memberName
          const paid = Boolean(share.paidAt)
          const isSelected = chosen.some((item) => item.id === share.id)
          return (
            <div
              data-reveal-row
              className={`ledger-row ledger-share-row${isSelected ? ' is-selected' : ''}`}
              key={share.id}
            >
              <input
                type="checkbox"
                id={`bill-share-${share.id}`}
                aria-label={`Select ${name}’s share`}
                disabled={
                  payment.busy ||
                  (!paid && share.amountPaise === 0) ||
                  (paid && !share.paymentEventId) ||
                  (chosen.length > 0 && paid !== selection.paid)
                }
                checked={chosen.some((item) => item.id === share.id)}
                onChange={(event) => {
                  const entries = new Map(chosen.map((item) => [item.id, item.paymentEventId]))
                  if (event.target.checked) entries.set(share.id, share.paymentEventId)
                  else entries.delete(share.id)
                  setSelection({ paid, entries })
                }}
              />
              <Avatar id={share.memberId} name={name} />
              <label className="ledger-grow font-semibold" htmlFor={`bill-share-${share.id}`}>
                {name}
              </label>
              <StatusPill settled={paid || share.amountPaise === 0}>
                {paid ? 'Paid' : share.amountPaise === 0 ? 'Settled' : 'Pending'}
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
  const [filter, setFilter] = useState<(typeof filters)[number]>('All')
  const [selection, setSelection] = useState<string>()
  const [addOpen, setAddOpen] = useState(false)
  const [sheet, setSheet] = useState(false)
  const mobile = useMobileLayout()
  const search = useLedgerSearch()
  const bills = useBillPages(household.homeId, filter, search.query)
  const filtered = filter !== 'All' || Boolean(search.query)
  const billList = useRef<HTMLElement>(null)
  const loading =
    household.isHomesPending ||
    household.isHomePending ||
    Boolean(household.home && bills.isPending)
  useRowReveal(billList, loading)
  const visible = bills.data?.pages.flatMap((page) => page.bills) ?? []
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
      className={`ledger-page ledger-grid ledger-bills-grid${visible.length || loading ? '' : ' is-empty'}`}
    >
      <section ref={billList} className="ledger-bill-list">
        <div className="ledger-heading">
          <h1>Bills</h1>
          <Filters values={filters} value={filter} onChange={setFilter} />
        </div>
        {household.home ? (
          <LedgerSearch
            label="Search bills"
            resultCount={visible.length}
            hasMore={bills.hasNextPage}
            {...search}
            pending={search.pending || loading}
          />
        ) : loading ? (
          <SearchPlaceholder />
        ) : null}
        {household.homesError || household.homeError || bills.isLoadingError ? (
          <LoadError
            retry={() => {
              void household.refreshHomes()
              if (household.homeId) {
                void household.refreshHome()
                void bills.refetch()
              }
            }}
          />
        ) : loading ? (
          <BillListSkeleton />
        ) : !visible.length && !filtered ? (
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
          <section className="ledger-card ledger-bills-empty" aria-live="polite">
            <div className="ledger-bills-empty-icon" aria-hidden="true">
              {search.query ? (
                <Search size={24} />
              ) : filter === 'Pending' ? (
                <LedgerCheckmark draw />
              ) : (
                <ReceiptText size={24} />
              )}
            </div>
            <h2>
              {search.query
                ? 'No bills found'
                : filter === 'Pending'
                  ? 'All bills are settled'
                  : 'No settled bills yet'}
            </h2>
            <p>
              {search.query
                ? 'Try a different bill title or clear your search.'
                : filter === 'Pending'
                  ? 'There are no outstanding bills in this household.'
                  : 'Bills appear here once every share is settled.'}
            </p>
            <Button
              variant="outline"
              onClick={() => {
                search.update('')
                setFilter('All')
              }}
            >
              Show all bills
            </Button>
          </section>
        ) : (
          [...grouped].map(([month, records]) => (
            <section key={month}>
              <h2 className="ledger-month">{month}</h2>
              {records.map((bill) => {
                const count = settledCount(bill)
                return (
                  <button
                    className="ledger-bill-row ledger-heading"
                    data-reveal-row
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
                      {count} of {bill.shares.length} settled
                    </StatusPill>
                    <MoneyText value={bill.totalPaise} />
                  </button>
                )
              })}
            </section>
          ))
        )}
        {bills.hasNextPage && (
          <LoadMoreRows
            label="Load more bills"
            loading={bills.isFetchingNextPage}
            failed={bills.isFetchNextPageError}
            paused={bills.isFetching && !bills.isFetchingNextPage}
            onLoad={() => void bills.fetchNextPage({ cancelRefetch: false })}
          />
        )}
      </section>
      <BillDialog key={household.homeId} open={addOpen} onClose={() => setAddOpen(false)} />
      {loading && !selected && <BillDetailSkeleton />}
      {selected &&
        (mobile ? (
          <Dialog
            title={`Bill details for ${selected.title}`}
            hideTitle
            open={sheet}
            onClose={() => setSheet(false)}
            className="ledger-sheet"
          >
            <BillDetails key={selected.id} bill={selected} />
          </Dialog>
        ) : (
          <aside className="ledger-card ledger-fill-card">
            <BillDetails key={selected.id} bill={selected} />
          </aside>
        ))}
    </div>
  )
}
