import { describe, expect, it } from 'vitest'
import { call, createHome, type Member } from './helpers'

describe('unique member names within a household', () => {
  it.each(['Asha', 'asha', ' ASHA '])('rejects the duplicate name %j', async (name) => {
    const { homeId, members } = await createHome(['Asha'])

    const duplicate = await call<{ error: string }>('POST', `/api/homes/${homeId}/members`, {
      body: { name },
    })

    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error).toBe('A member with this name already exists in this household')

    const detail = await call<{ members: Member[] }>('GET', `/api/homes/${homeId}`)
    expect(detail.body.members).toHaveLength(1)
    expect(detail.body.members[0]?.id).toBe(members[0]?.id)
  })

  it('allows the same name in different households', async () => {
    await createHome(['Asha'])
    const { homeId } = await createHome([])

    const added = await call<Member>('POST', `/api/homes/${homeId}/members`, {
      body: { name: 'Asha' },
    })

    expect(added.status).toBe(201)
    expect(added.body.name).toBe('Asha')
  })

  it('accepts only one concurrent request for the same name', async () => {
    const { homeId } = await createHome([])

    const results = await Promise.all(
      ['Asha', ' ASHA '].map((name) =>
        call('POST', `/api/homes/${homeId}/members`, {
          body: { name },
        }),
      ),
    )

    expect(results.map((result) => result.status).sort()).toEqual([201, 409])

    const detail = await call<{ members: { id: string; position: number }[] }>(
      'GET',
      `/api/homes/${homeId}`,
    )
    expect(detail.body.members).toHaveLength(1)
    expect(detail.body.members[0]?.position).toBe(0)

    const next = await call<{ position: number }>('POST', `/api/homes/${homeId}/members`, {
      body: { name: 'Ben' },
    })
    expect(next.status).toBe(201)
    expect(next.body.position).toBe(1)
  })
})
