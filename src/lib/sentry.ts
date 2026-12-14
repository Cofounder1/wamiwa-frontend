/**
 * Sentry for the browser. Off unless VITE_SENTRY_DSN is set (`.env.local` locally, the Render dashboard in production).
 *
 * What reaches Sentry: crashes in the app (render errors caught by the error boundary, uncaught errors and
 * unhandled promise rejections). API failures are not sent: 4xx are expected, and 5xx are already reported by the
 * backend's own Sentry, which the `request_id` tag links to. What does not: user details, cookies, headers, request
 * and response bodies, query strings or URL fragments (sign-in emails and tokens travel there). Email addresses and
 * phone, bank, ID and card numbers are removed from messages and breadcrumbs, matching the backend's
 * app/core/pii.py.
 */
import * as Sentry from '@sentry/react'
import { ApiError } from '@/api/client'

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// A run of 10 to 19 digits, allowing spaces, dots, dashes and brackets between them, optionally starting with +.
const NUMBER = /(?<![\w/])\+?\d(?:[\s().-]?\d){9,18}(?![\w/])/g

const redactText = (s: string) => s.replace(EMAIL, '[email]').replace(NUMBER, '[number]')

/** Drop the query string and fragment, which can hold emails and tokens. */
const stripUrl = (u: string) => u.split(/[?#]/)[0]

function redact<T>(value: T): T {
  if (typeof value === 'string') return redactText(value) as T
  if (Array.isArray(value)) return value.map(redact) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /url|^to$|^from$/i.test(k) && typeof v === 'string' ? redactText(stripUrl(v)) : redact(v)])) as T
  }
  return value
}

function beforeSend(event: Sentry.ErrorEvent, hint: Sentry.EventHint): Sentry.ErrorEvent | null {
  const err = hint.originalException
  if (err instanceof ApiError) {
    if (err.status < 500) return null // validation, auth, not found, offline: expected, not bugs
    if (err.requestId) event.tags = { ...event.tags, request_id: err.requestId }
  }
  if (event.message) event.message = redactText(event.message)
  for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = redactText(ex.value)
  if (event.extra) event.extra = redact(event.extra)
  if (event.request) event.request = { url: event.request.url && stripUrl(event.request.url) }
  delete event.user
  return event
}

function beforeBreadcrumb(crumb: Sentry.Breadcrumb): Sentry.Breadcrumb | null {
  if (crumb.message) crumb.message = redactText(crumb.message)
  if (crumb.data) crumb.data = redact(crumb.data)
  return crumb
}

export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: (import.meta.env.VITE_SENTRY_ENVIRONMENT as string | undefined) || import.meta.env.MODE,
    release: (import.meta.env.VITE_SENTRY_RELEASE as string | undefined) || undefined,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    // Errors only. No tracing, so no sentry-trace/baggage headers on API calls (the API's CORS doesn't allow them).
    tracesSampleRate: 0,
    tracePropagationTargets: [],
    ignoreErrors: ['AbortError', 'ResizeObserver loop limit exceeded', 'ResizeObserver loop completed with undelivered notifications'],
    beforeSend,
    beforeBreadcrumb,
  })
}

export { Sentry }
