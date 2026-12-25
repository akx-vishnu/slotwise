import { BadRequest } from '../src/domain/validate.js'

export const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    throw new BadRequest('body is not valid JSON')
  }
}

export function failure(err: unknown): Response {
  if (err instanceof BadRequest) return json({ error: err.message }, 400)
  return json({ error: 'internal error' }, 500)
}
