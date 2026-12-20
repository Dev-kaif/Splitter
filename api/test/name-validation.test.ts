import { expect, it } from 'vitest'
import { call, createHome } from './helpers'

it('requires new ledger names to start with a letter after trimming', async () => {
  const { homeId, members } = await createHome(['Asha'])
  const [member] = members
  expect(member).toBeDefined()
  if (!member) throw new Error('Expected a member in the test household')
  const memberPath = `/api/homes/${homeId}/members`
  const billPath = `/api/homes/${homeId}/bills`

  expect((await call('POST', '/api/homes', { body: { name: ' 5r ' } })).status).toBe(422)
  expect((await call('POST', memberPath, { body: { name: ' 5r ' } })).status).toBe(400)
  expect(
    (await call('PATCH', `${memberPath}/${member.id}`, { body: { name: ' 5r ' } })).status,
  ).toBe(400)
  expect((await call('POST', billPath, { body: { title: ' 5r ', totalPaise: 100 } })).status).toBe(
    422,
  )

  expect((await call('POST', '/api/homes', { body: { name: ' r5 ' } })).status).toBe(201)
  expect((await call('POST', memberPath, { body: { name: ' É5 ' } })).status).toBe(201)
  expect((await call('POST', billPath, { body: { title: ' r5 ', totalPaise: 100 } })).status).toBe(
    201,
  )
})
