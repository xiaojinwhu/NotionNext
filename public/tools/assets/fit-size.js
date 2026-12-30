// Compare encoded bytes. Quality is only a hint and encoders differ by browser.
;(() => {
  const noSavings = () => Error('This export would be larger than the original. Try another format or turn off the original size limit.')

  async function search(w, h, cap, encode, start, ceiling) {
    const sample = async quality => ({ blob: await encode(w, h, quality), w, h, quality })
    const first = await sample(start)
    let best = first, low = start + 1, high = ceiling
    if (first.blob.size >= cap) {
      // Keep the pixel dimensions whenever a lower quality fits.
      best = await sample(0)
      if (best.blob.size >= cap) return { missedAt: first.blob.size }
      low = 1
      high = start - 1
    }
    while (low <= high) {
      const mid = Math.floor((low + high) / 2)
      const next = await sample(mid)
      if (next.blob.size < cap) {
        best = next
        low = mid + 1
      } else high = mid - 1
    }
    return best
  }

  // The slider is a ceiling. A successful first encode costs no extra work.
  window.fitQuality = async function fitQuality(w, h, quality, sourceBytes, encode) {
    const result = await search(w, h, sourceBytes + 1, encode, quality, quality)
    if (!result.blob) throw noSavings()
    return result
  }

  window.fitImage = async function fitImage(w, h, limit, allowResize, encode, sourceBytes = Infinity) {
    if (!Number.isInteger(limit) || limit < 1000 || limit > 20000000) {
      throw Error('Enter a whole number from 1 to 20,000 KB.')
    }
    // KB is exclusive, the original byte count is inclusive (even below 1 KB).
    const cap = Math.min(limit, sourceBytes + 1)
    const width = w, height = h
    for (;;) {
      const result = await search(w, h, cap, encode, 42, 96)
      if (result.blob) return result
      // Do not discard pixels just to re-encode a file already under the KB limit.
      if (sourceBytes < limit) throw noSavings()
      if (!allowResize || (w === 1 && h === 1)) {
        throw Error('Cannot fit at this size. Increase the limit, change format or allow resizing.')
      }
      const scale = Math.min(w / width, h / height) * Math.min(0.85, Math.sqrt(limit / result.missedAt))
      w = Math.max(1, Math.floor(width * scale))
      h = Math.max(1, Math.floor(height * scale))
    }
  }
})()
