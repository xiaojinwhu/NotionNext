// One public lookup per cache interval. Never forward visitor input to Apple.
const id = 6848228675
const lookup = `https://itunes.apple.com/lookup?id=${id}&country=us`

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }
  try {
    const response = await fetch(lookup, { signal: AbortSignal.timeout(4000) })
    if (!response.ok) throw new Error('Store unavailable')
    const { results } = await response.json()
    const available = results.some(
      app => app.trackId === id && app.bundleId === 'app.pianpan.PianPan'
    )
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=1800, stale-while-revalidate=3600'
    )
    return res.status(200).json({ available })
  } catch {
    res.setHeader('Cache-Control', 'public, s-maxage=120')
    return res.status(200).json({ available: null })
  }
}
