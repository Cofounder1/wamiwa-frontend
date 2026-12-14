import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { SessionProvider } from '@/context/session'
import { ApiError, errMsg } from '@/api/client'
import { toast } from '@/components/ui/primitives'
import { CrashScreen } from '@/components/ui/states'
import { initSentry, Sentry } from '@/lib/sentry'
import App from './App'
import './index.css'

initSentry()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={({ eventId }) => <CrashScreen eventId={eventId || undefined} />}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SessionProvider onError={(e) => toast('Something went wrong', e instanceof ApiError ? errMsg(e) : undefined, 'danger')}>
        <App />
      </SessionProvider>
    </BrowserRouter>
    </Sentry.ErrorBoundary>
  </StrictMode>,
)
