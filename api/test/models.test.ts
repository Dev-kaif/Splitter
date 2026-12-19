import { describe, expect, it } from 'vitest'

async function validBill() {
  const { BillModel } = await import('../src/models/bill.js')

  return new BillModel({
    homeId: 'home-id',
    ownerId: 'owner-id',
    title: 'Electricity',
    totalCents: 1001,
    shares: [
      { id: 'first', memberId: 'a', memberName: 'Asha', amountCents: 501 },
      { id: 'second', memberId: 'b', memberName: 'Ben', amountCents: 500 },
    ],
  })
}

describe('Mongoose model validation', () => {
  it('requires a household name and supplies defaults', async () => {
    const { HomeModel } = await import('../src/models/home.js')
    const home = new HomeModel({ ownerId: 'owner-id' })

    expect(home._id).toEqual(expect.any(String))
    expect(home.members).toEqual([])
    expect(home.archivedAt).toBeNull()
    await expect(home.validate()).rejects.toThrow('name')
  })

  it('rejects non-integer cents even for writes outside the API', async () => {
    const bill = await validBill()
    bill.totalCents = 1000.5

    await expect(bill.save()).rejects.toThrow('totalCents')
  })

  it('requires shares to add up to the bill total', async () => {
    const bill = await validBill()
    bill.totalCents = 1200

    await expect(bill.validate()).rejects.toThrow('add up')
  })

  it('rejects duplicate members in a bill', async () => {
    const bill = await validBill()
    const firstShare = bill.shares[0]
    const secondShare = bill.shares[1]
    if (!firstShare || !secondShare) throw new Error('Missing test shares')
    secondShare.memberId = firstShare.memberId

    await expect(bill.validate()).rejects.toThrow('unique')
  })

  it('requires a payment key when a share is marked paid', async () => {
    const bill = await validBill()
    const share = bill.shares[0]
    if (!share) throw new Error('Missing test share')
    share.paidAt = new Date().toISOString()

    await expect(bill.validate()).rejects.toThrow('idempotency key')
  })

  it('rejects duplicate positions in a home', async () => {
    const { HomeModel } = await import('../src/models/home.js')
    const home = new HomeModel({
      ownerId: 'owner-id',
      name: 'Test Home',
      members: [
        { id: 'a', name: 'Asha', position: 0 },
        { id: 'b', name: 'Ben', position: 0 },
      ],
    })

    await expect(home.validate()).rejects.toThrow('unique')
  })
})
