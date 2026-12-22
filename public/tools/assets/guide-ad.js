// Only explicitly configured placements. No tool inputs, storage or analytics.
;(() => {
  const home = location.pathname === '/'
  const box = document.querySelector(home ? '.lf-site main > .lf-home-unit' : 'article.reading > .lf-promotion')
  const choices = document.getElementById('lf-choices')
  if (!box || !choices || box.dataset.started || (!home && document.body.dataset.tool !== 'guide')) return
  box.dataset.started = '1'
  const { client, slot, cbid } = box.dataset
  const allowed = () => window.top === window && location.origin === 'https://www.xiaoiluo.com' &&
    box.isConnected && !location.search && (!location.hash || (home && ['#saved', '#guides', '#tools'].includes(location.hash))) &&
    (home ? location.pathname === '/' : document.querySelector('link[rel=canonical]')?.href === location.href) &&
    !navigator.globalPrivacyControl && !document.querySelector('#work,main textarea,main input:not(#search),main [contenteditable]') &&
    (home || !document.querySelector('#search'))
  const clear = () => {
    // Don't move a visible footer when a request fails or there is no fill.
    box.querySelector('small').hidden = true
    if (box.getBoundingClientRect().top > innerHeight) box.hidden = true
  }
  if (!allowed() || document.getElementById('Cookiebot') || window.Cookiebot) return clear()

  let sent = false
  let subscribed = false
  let stopped = false
  let tc = null
  const vendor = 755
  function approved () {
    const cmp = window.Cookiebot
    if (cmp?.hasResponse !== true || cmp.consent?.marketing !== true ||
        cmp.consent?.method !== 'explicit' || typeof cmp.renew !== 'function' ||
        tc?.cmpId !== 134 || tc.cmpStatus !== 'loaded' || !tc.tcString ||
        !['tcloaded', 'useractioncomplete'].includes(tc.eventStatus) ||
        tc.vendor?.consents?.[vendor] !== true) return false
    // Require explicit consent for storage and personalization. Do not try
    // to resolve non-default publisher restrictions or missing signals.
    const rules = tc.publisher?.restrictions
    if ([1, 2, 3, 4, 7, 9, 10].some(p => rules?.[p]?.[vendor] != null)) return false
    return [1, 3, 4].every(p => tc.purpose?.consents?.[p] === true) &&
      [2, 7, 9, 10].every(p => tc.purpose?.consents?.[p] === true ||
        (tc.vendor?.legitimateInterests?.[vendor] === true && tc.purpose?.legitimateInterests?.[p] === true))
  }
  function stop () {
    clear()
    if (!sent || stopped) return
    stopped = true
    // A script already executed cannot be uninstalled. Discard this document.
    location.reload()
  }
  function update () {
    if (stopped || !box.isConnected) return
    if (!allowed()) return stop()
    if (!approved()) {
      if (tc?.eventStatus === 'cmpuishown' && window.Cookiebot?.consent?.marketing === true) return
      if (sent || (window.Cookiebot?.hasResponse && (tc || !window.Cookiebot?.consent?.marketing))) stop()
      return
    }
    if (sent || innerWidth < 350 || document.visibilityState !== 'visible') return
    if (window.adsbygoogle || document.querySelector('script[src*="adsbygoogle"],ins.adsbygoogle')) return clear()
    box.hidden = false
    if (box.clientWidth < (innerWidth >= 850 ? 728 : 300)) return clear()
    sent = true
    const script = document.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client
    script.onerror = clear
    script.onload = () => {
      if (stopped || !approved() || !allowed()) return stop()
      const unit = document.createElement('ins')
      unit.className = 'adsbygoogle lf-guide-unit'
      unit.dataset.adClient = client
      unit.dataset.adSlot = slot
      const observer = new MutationObserver(() => {
        if (unit.dataset.adStatus === 'unfilled') clear()
        if (unit.dataset.adStatus) observer.disconnect()
      })
      observer.observe(unit, { attributes: true, attributeFilter: ['data-ad-status'] })
      box.querySelector('small').hidden = false
      box.append(unit)
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}) } catch { clear() }
    }
    document.head.append(script)
  }
  function ready () {
    if (typeof window.Cookiebot?.renew === 'function') {
      choices.hidden = false
      choices.onclick = () => window.Cookiebot.renew()
    }
    if (!subscribed && typeof window.__tcfapi === 'function') {
      subscribed = true
      try {
        window.__tcfapi('addEventListener', 2, (data, ok) => {
          tc = ok === true ? data : null
          update()
        })
      } catch { tc = null; stop() }
    }
    update()
  }
  for (const event of ['CookiebotOnConsentReady', 'CookiebotOnAccept', 'CookiebotOnDialogInit']) {
    window.addEventListener(event, ready)
  }
  window.addEventListener('CookiebotOnDecline', () => { tc = null; stop() })
  if (!home) window.addEventListener('hashchange', update)
  window.addEventListener('pageshow', e => { if (e.persisted && sent) stop() })
  document.addEventListener('visibilitychange', update)
  const cmp = document.createElement('script')
  cmp.id = 'Cookiebot'
  cmp.src = 'https://consent.cookiebot.com/uc.js'
  cmp.async = true
  cmp.dataset.cbid = cbid
  cmp.dataset.framework = 'TCF'
  cmp.onload = ready
  cmp.onerror = () => { tc = null; stop() }
  // Long-running network requests must not leave an empty panel indefinitely.
  setTimeout(() => { if (!sent) clear() }, 10000)
  document.head.append(cmp)
})()
