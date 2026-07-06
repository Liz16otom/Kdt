import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    res.status(500).json({ error: 'Supabase env not configured' })
    return
  }

  const table = Array.isArray(req.query.table) ? req.query.table[0] : req.query.table
  if (!table) {
    res.status(400).json({ error: 'Missing table name' })
    return
  }

  const targetUrl = new URL(`${url}/rest/v1/${table}`)

  const searchParams = new URL(req.url ?? '/', 'http://localhost').searchParams
  for (const [name, value] of searchParams.entries()) {
    if (name === 'table') continue
    targetUrl.searchParams.set(name, value)
  }

  try {
    const response = await fetch(targetUrl.toString(), {
      method: req.method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: (req.headers.prefer as string) ?? 'return=representation',
        Accept: (req.headers.accept as string) ?? 'application/json',
      },
      body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined,
    })

    const text = await response.text()
    res.status(response.status)
    res.setHeader('Content-Type', response.headers.get('content-type') ?? 'application/json')
    res.send(text)
  } catch (error: any) {
    res.status(502).json({ error: error?.message ?? 'Supabase proxy failed' })
  }
}
