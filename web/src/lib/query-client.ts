import { QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

// Cache callbacks notify once per failed query, even if several components use it.
export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      toast.error(error.message || 'Could not load your data. Please try again.', {
        id: query.queryHash,
      })
    },
    onSuccess: (_data, query) => {
      toast.dismiss(query.queryHash)
    },
  }),
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})
