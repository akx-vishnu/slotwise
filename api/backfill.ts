import { rankCandidates } from '../src/domain/backfill.js'
import { parseBackfillBody } from '../src/domain/validate.js'
import { failure, json, readJson } from './_shared.js'

/** POST { slot, waitlist, patients, now } -> ranked candidates and the entries that were ruled out. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = parseBackfillBody(await readJson(req))
    return json(rankCandidates(body.slot, body.waitlist, body.patients, body.now))
  } catch (err) {
    return failure(err)
  }
}
