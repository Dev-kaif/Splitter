import '@fontsource-variable/inter'
import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from './components/ui/sonner'
import { queryClient } from './lib/query-client'
import { routeTree } from './routeTree.gen'
import './styles.css'
import './ledger.css'
import './motion.css'

const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('root element missing')

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        theme="dark"
        position="bottom-right"
        offset={{ right: 24, bottom: 24 }}
        mobileOffset={{ right: 24, bottom: 24 }}
        gap={8}
        closeButton
      />
    </QueryClientProvider>
  </StrictMode>,
)
