import type { Db } from 'mongodb'

// Rename legacy amount fields without changing their numeric values.
// Re-running this migration leaves already migrated bills untouched.
export async function migrateBillAmountsToINR(db: Db) {
  return db.collection('bills').updateMany(
    {
      $or: [{ totalCents: { $exists: true } }, { 'shares.amountCents': { $exists: true } }],
    },
    [
      {
        $set: {
          totalPaise: { $ifNull: ['$totalPaise', '$totalCents'] },
          shares: {
            $map: {
              input: '$shares',
              as: 'share',
              in: {
                $unsetField: {
                  field: 'amountCents',
                  input: {
                    $mergeObjects: [
                      '$$share',
                      { amountPaise: { $ifNull: ['$$share.amountPaise', '$$share.amountCents'] } },
                    ],
                  },
                },
              },
            },
          },
        },
      },
      { $unset: 'totalCents' },
    ],
    { writeConcern: { w: 'majority' } },
  )
}
