import type { APIRoute } from 'astro';
import { json } from '../../../lib/http.server';

export const prerender = false;

// Temporary: is a failed first request cached by Vercel ISR?
// GET /api/cachetest/<ms timestamp>.json fails like /api/photos until that time, then works.
// `made` shows when the response was made, so a cached one can be told from a new one.
export const GET: APIRoute = ({ params }) => {
  const made = Date.now();
  if (made < Number(params.until)) return json({ error: 'Test', made }, { status: 502 });
  return json({ ok: true, made });
};
