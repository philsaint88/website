type Meta = Record<string, unknown>

export const logger = {
  info(event: string, meta?: Meta) {
    console.info(event, meta)
  },
  warn(event: string, meta?: Meta) {
    console.warn(event, meta)
  },
  error(event: string, meta?: Meta) {
    console.error(event, meta)
  }
}

