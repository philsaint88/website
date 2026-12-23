/**
 * Request correlation ids.
 *
 * `src/proxy.ts` guarantees every API and protected request carries this header
 * — reusing the inbound value when a caller or upstream proxy supplied one,
 * otherwise minting a fresh id — and echoes it back on the response. Handlers
 * read it back explicitly and attach it to their structured log lines, so every
 * event for a single request can be correlated end to end.
 */
export const REQUEST_ID_HEADER = 'x-request-id'

/** A fresh, collision-resistant id for one request. */
export function newRequestId(): string {
  return crypto.randomUUID()
}

/** Read the id `proxy.ts` forwarded onto the request, if any. */
export function requestIdFromHeaders(headers: Headers): string | undefined {
  return headers.get(REQUEST_ID_HEADER) ?? undefined
}
