import { scoreRisk } from '../src/domain/risk.js'
import { DEFAULT_SETTINGS } from '../src/domain/risk.js'
import { BadRequest } from '../src/domain/validate.js'
import type { Appointment, Patient } from '../src/domain/types.js'
import { failure, json, readJson } from './_shared.js'

/** POST { appointments, patients } -> a risk score with its factors for each appointment. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as { appointments?: Appointment[]; patients?: Patient[] }
    if (!Array.isArray(body?.appointments) || !Array.isArray(body?.patients)) throw new BadRequest('appointments and patients must be arrays')
    if (body.appointments.length > 500) throw new BadRequest('send at most 500 appointments')
    const byId = new Map(body.patients.map((p) => [p.id, p]))
    const scores = body.appointments.map((a) => {
      const p = byId.get(a.patientId)
      if (!p) throw new BadRequest(`unknown patient ${a.patientId}`)
      return { appointmentId: a.id, ...scoreRisk(a, p, DEFAULT_SETTINGS) }
    })
    return json({ scores })
  } catch (err) {
    return failure(err)
  }
}
