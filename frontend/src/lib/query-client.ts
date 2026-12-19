import { QueryClient } from '@tanstack/react-query'
import { getStatus } from './errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        const s = getStatus(err)
        return count < 2 && (s === undefined || s >= 500)
      },
    },
  },
})
