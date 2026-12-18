;(() => {
  const $ = selector => document.querySelector(selector)
  const zh = document.documentElement.lang.startsWith('zh')
  const lang = zh ? 'zh' : 'en'
  const toast = $('#toast')
  const timers = new WeakMap()
  let hideToast

  async function copy(button, text) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Browsers may disallow clipboard access in an embedded preview.
      $('#manual textarea').value = text
      $('#manual').showModal()
      $('#manual textarea').select()
      return
    }
    const icon = button.querySelector('.copy use')
    clearTimeout(timers.get(button))
    clearTimeout(hideToast)
    icon.setAttribute('href', '/pianpan/icons.svg#check')
    button.classList.add('copied')
    toast.textContent = zh ? '已复制到剪贴板' : 'Copied to clipboard'
    toast.classList.add('visible')
    timers.set(
      button,
      setTimeout(() => {
        icon.setAttribute('href', '/pianpan/icons.svg#copy')
        button.classList.remove('copied')
      }, 1600)
    )
    hideToast = setTimeout(() => toast.classList.remove('visible'), 1700)
  }

  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('click', () =>
      copy(card, card.querySelector('.body').textContent)
    )
  })

  const person = $('#person')
  const updateName = () => {
    $('#recipient').textContent =
      person.value.trim() || (zh ? '{{姓名}}' : '{{Name}}')
  }
  person.addEventListener('input', updateName)
  updateName()
  $('.copy-reply').addEventListener('click', event => {
    copy(event.currentTarget, $('#message').textContent)
  })

  const notes = {
    mac: $('figcaption').textContent,
    iphone: zh
      ? '在 iPhone 上，用可选的片盘键盘插入收藏的文字，无需开启「完全访问」。'
      : 'Insert favorites on iPhone with the optional offline keyboard. No Full Access required.',
    ipad: zh
      ? '在 iPad 上，拖动卡片调整顺序，或用多个关键词查找片段。'
      : 'Drag cards into place on iPad, or search by title, text and group to narrow the list.'
  }
  const screen = $('.screen')
  const shot = $('#screenshot')
  const zoom = $('#zoom')
  const devices = { mac: 'Mac', iphone: 'iPhone', ipad: 'iPad' }

  function changeShot() {
    const device = $('.devices [aria-pressed=true]').dataset.device
    const view = $('.styles [aria-pressed=true]').dataset.view
    const label = $('.styles [aria-pressed=true]').textContent
    const image = '/pianpan/' + lang + '-' + device + '-' + view + '.webp'
    screen.dataset.frame = device
    screen.href = image
    shot.src = image
    shot.alt = [devices[device], zh ? '片盘' : 'PianPan', label].join(' · ')
    $('figcaption').textContent = notes[device]
  }

  document.querySelectorAll('.segments').forEach(group => {
    const options = group.querySelectorAll('button')
    options.forEach(button => {
      button.addEventListener('click', () => {
        options.forEach(option =>
          option.setAttribute('aria-pressed', String(button === option))
        )
        if (button.dataset.layout)
          $('.cards').dataset.layout = button.dataset.layout
        else changeShot()
      })
    })
  })

  screen.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    $('#zoom img').alt = shot.alt
    $('#zoom img').src = shot.src
    zoom.showModal()
  })
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('button'))
        dialog.close()
    })
  })

  // Use a country-neutral link only after Apple lists this exact app.
  fetch('/api/pianpan', { credentials: 'omit', referrerPolicy: 'no-referrer' })
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data?.available !== true) return
      const link = $('#primary')
      link.href = 'https://apps.apple.com/app/id6848228675'
      link.firstChild.textContent = zh
        ? '在 App Store 查看'
        : 'View on App Store'
      link.querySelector('use').setAttribute('href', '/pianpan/icons.svg#out')
      $('#status').textContent = zh
        ? '已登陆 App Store'
        : 'Available on the App Store'
      $('#status').classList.add('live')
    })
    .catch(() => {}) // The demo and gallery remain usable offline.
})()
