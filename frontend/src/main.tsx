import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { queryClient } from '@/lib/query-client'
import { router, routes } from '@/app/router'
import { bootstrapSession } from '@/features/auth/bootstrap'
import './styles/tokens.css'

const PREVIEW = import.meta.env.VITE_PREVIEW === '1'
if (PREVIEW) {
  // Clickable demo with sample data: no backend is contacted. Never enabled in a normal build.
  const { installPreviewApi } = await import('@/preview/mock-api')
  installPreviewApi()
}
const appRouter = PREVIEW ? createMemoryRouter(routes) : router
bootstrapSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {PREVIEW && <div role="note" className="bg-warning/20 px-4 py-1.5 text-center text-xs font-medium text-[#6b4705]">Preview with sample data. Sign in as any name (a name starting with "org" is an organizer). Test card: 4242 4242 4242 4242.</div>}
      <RouterProvider router={appRouter} />
    </QueryClientProvider>
  </StrictMode>,
)
