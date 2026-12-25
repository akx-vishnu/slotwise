import { buildReport } from '../src/domain/report.js'
import { buildClinic, DEMO_TODAY } from '../src/domain/seed.js'
import { DEFAULT_SETTINGS } from '../src/domain/risk.js'
import { json } from './_shared.js'

/** GET -> the weekly summary for the demo clinic. */
export function GET(): Response {
  const clinic = buildClinic()
  return json(buildReport(clinic.history, clinic.upcoming, clinic.patients, DEFAULT_SETTINGS, DEMO_TODAY))
}
