// Measure each encoded file. Quality is only a hint and encoders differ by browser.
window.fitImage = async function fitImage(w, h, limit, allowResize, encode) {
  const width = w, height = h
  if (!Number.isInteger(limit) || limit < 1000 || limit > 20000000) {
    throw Error('Enter a whole number from 1 to 20,000 KB.')
  }
  for (;;) {
    const sample = async quality => ({ blob: await encode(w, h, quality), w, h, quality })
    let best = await sample(42)
    let low = 43, high = 96
    if (best.blob.size >= limit) {
      // Preserve pixel dimensions when a lower encoder quality can meet the cap.
      const lowest = await sample(0)
      if (lowest.blob.size < limit) {
        best = lowest
        low = 1
        high = 41
      }
    }
    if (best.blob.size < limit) {
      while (low <= high) {
        const mid = Math.floor((low + high) / 2)
        const next = await sample(mid)
        if (next.blob.size < limit) {
          best = next
          low = mid + 1
        } else high = mid - 1
      }
      return best
    }
    if (!allowResize || (w === 1 && h === 1)) {
      throw Error('Cannot fit at this size. Increase the limit, change format or allow resizing.')
    }
    // Always scale from the original aspect ratio, never from another encoded frame.
    const scale = Math.min(w / width, h / height) * Math.min(0.85, Math.sqrt(limit / best.blob.size))
    w = Math.max(1, Math.floor(width * scale))
    h = Math.max(1, Math.floor(height * scale))
  }
}
