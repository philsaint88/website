type Level = 'info' | 'warn' | 'error'
type Meta = Record<string, unknown>

/**
 * Structured logger. Every call emits one JSON line:
 *
 *   {"level":"error","time":"…","event":"register_failed","requestId":"…","error":{…}}
 *
 * `event` is a stable `snake_case` name and any `meta` fields land at the top
 * level of the record, so both event counts and the business metrics in
 * `src/lib/metrics.ts` are queryable straight from the log stream. Pass a
 * `requestId` (see `src/lib/request-id.ts`) to correlate every event of one
 * request. `Error` values are flattened to `name`/`message`/`stack` — a bare
 * `JSON.stringify` would drop them to `{}`.
 */
function serialize(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack }
  }
  return value
}

function emit(level: Level, event: string, meta?: Meta) {
  const record: Record<string, unknown> = {
    level,
    time: new Date().toISOString(),
    event
  }
  for (const [key, value] of Object.entries(meta ?? {})) {
    record[key] = serialize(value)
  }

  const line = JSON.stringify(record)
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.info(line)
}

export const logger = {
  info(event: string, meta?: Meta) {
    emit('info', event, meta)
  },
  warn(event: string, meta?: Meta) {
    emit('warn', event, meta)
  },
  error(event: string, meta?: Meta) {
    emit('error', event, meta)
  }
}
