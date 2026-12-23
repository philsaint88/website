import { logger } from './logger'

/**
 * Business events whose success rate matters. A closed set, so dashboards and
 * alerts can rely on stable names.
 */
export type BusinessMetric = 'signup' | 'publish' | 'checkout'
export type MetricOutcome = 'success' | 'failure'

/**
 * Record the outcome of a business event. Emits a single `metric` log line
 * (`{"event":"metric","metric":"signup","outcome":"success",…}`) that can be
 * counted directly from the log stream.
 */
export function recordMetric(
  metric: BusinessMetric,
  outcome: MetricOutcome,
  meta?: Record<string, unknown>
): void {
  logger.info('metric', { metric, outcome, ...meta })
}
