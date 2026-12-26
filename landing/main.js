const toggle = document.querySelector('[data-nav-toggle]')
const nav = document.querySelector('[data-nav]')

if (toggle && nav) {
  const closeNav = () => {
    nav.classList.remove('is-open')
    toggle.setAttribute('aria-expanded', 'false')
  }

  toggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open')
    toggle.setAttribute('aria-expanded', String(isOpen))
  })

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeNav)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !nav.classList.contains('is-open')) return
    closeNav()
    toggle.focus()
  })
}

const GITHUB_REPO = 'nendic/docker-remoute'
const RELEASES_LATEST_URL = `https://github.com/${GITHUB_REPO}/releases/latest`
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`
const STABLE_ASSETS = {
  linux: 'docker-remote-linux-amd64.deb',
  windows: 'docker-remote-windows-x64.exe',
}

const COPY = {
  ru: {
    detectLinux: 'Похоже, у вас Linux. Предлагаем пакет deb для Ubuntu.',
    detectWindows: 'Похоже, у вас Windows. Предлагаем установщик.',
    detectOther: 'Программа рассчитана на Ubuntu и Windows. Выберите систему вручную.',
    versionPending: 'Проверяем последнюю версию на GitHub…',
    versionReady: (version) => `Последняя версия: ${version}`,
    versionMissing: 'Опубликованного релиза пока нет. Файлы появятся на странице релизов после первой публикации.',
    versionFallback: 'Не удалось получить номер версии. Откройте страницу последнего релиза на GitHub.',
    downloadLinux: 'Скачать deb для Ubuntu',
    downloadWindows: 'Скачать установщик Windows',
    chooseSystem: 'Выберите систему',
    openRelease: 'Открыть последний релиз',
    otherLinux: 'Нужен пакет для Ubuntu',
    otherWindows: 'Нужен установщик Windows',
    noteReady: 'Ссылка ведёт на файл из последнего релиза GitHub. Систему можно сменить кнопками выше.',
    noteMissing: 'Пока релиза нет, кнопки открывают страницу релизов и сборки Actions, а не отсутствующий файл.',
    linuxLabel: 'Ubuntu / Linux',
    windowsLabel: 'Windows',
  },
  en: {
    detectLinux: 'This looks like Linux. The page offers the Ubuntu deb package.',
    detectWindows: 'This looks like Windows. The page offers the installer.',
    detectOther: 'The app is built for Ubuntu and Windows. Choose a system manually.',
    versionPending: 'Checking the latest GitHub version…',
    versionReady: (version) => `Latest version: ${version}`,
    versionMissing: 'No release is published yet. Files will appear on the releases page after the first publish.',
    versionFallback: 'The version number could not be loaded. Open the latest release page on GitHub.',
    downloadLinux: 'Download Ubuntu deb',
    downloadWindows: 'Download Windows installer',
    chooseSystem: 'Choose a system',
    openRelease: 'Open the latest release',
    otherLinux: 'Need the Ubuntu package',
    otherWindows: 'Need the Windows installer',
    noteReady: 'The link points to a file from the latest GitHub release. Use the buttons above to switch systems.',
    noteMissing: 'Until a release exists, the buttons open the releases page and Actions builds instead of a missing file.',
    linuxLabel: 'Ubuntu / Linux',
    windowsLabel: 'Windows',
  },
}

const panel = document.querySelector('[data-download-panel]')

if (panel) {
  const locale = document.documentElement.lang === 'en' ? 'en' : 'ru'
  const copy = COPY[locale]
  const detectNode = panel.querySelector('[data-download-detect]')
  const versionNode = panel.querySelector('[data-download-version]')
  const noteNode = panel.querySelector('[data-download-note]')
  const primaryLink = panel.querySelector('[data-download-primary]')
  const otherLink = panel.querySelector('[data-download-other]')
  const linuxChoice = panel.querySelector('[data-os-choice="linux"]')
  const windowsChoice = panel.querySelector('[data-os-choice="windows"]')
  const heroLinks = document.querySelectorAll('[data-download-hero]')

  const detectedOs = detectVisitorOs()
  let selectedOs = detectedOs === 'other' ? null : detectedOs
  let releaseState = {
    status: 'pending',
    version: '',
    linuxUrl: RELEASES_LATEST_URL,
    windowsUrl: RELEASES_LATEST_URL,
    hasLinux: false,
    hasWindows: false,
  }

  if (linuxChoice) linuxChoice.textContent = copy.linuxLabel
  if (windowsChoice) windowsChoice.textContent = copy.windowsLabel
  if (detectNode) detectNode.textContent = detectMessage(detectedOs, copy)
  if (versionNode) versionNode.textContent = copy.versionPending

  const render = () => {
    const canDownload = selectedOs === 'linux'
      ? releaseState.hasLinux
      : selectedOs === 'windows'
        ? releaseState.hasWindows
        : false
    const primaryUrl = selectedOs === 'linux'
      ? releaseState.linuxUrl
      : selectedOs === 'windows'
        ? releaseState.windowsUrl
        : RELEASES_LATEST_URL
    const otherOs = selectedOs === 'windows' ? 'linux' : 'windows'
    const otherUrl = otherOs === 'linux' ? releaseState.linuxUrl : releaseState.windowsUrl
    const otherReady = otherOs === 'linux' ? releaseState.hasLinux : releaseState.hasWindows

    setChoiceState(linuxChoice, selectedOs === 'linux')
    setChoiceState(windowsChoice, selectedOs === 'windows')

    if (primaryLink) {
      primaryLink.href = canDownload || selectedOs === null ? primaryUrl : RELEASES_LATEST_URL
      if (selectedOs === null) primaryLink.textContent = copy.chooseSystem
      else if (!canDownload) primaryLink.textContent = copy.openRelease
      else primaryLink.textContent = selectedOs === 'linux' ? copy.downloadLinux : copy.downloadWindows
    }

    if (otherLink) {
      if (selectedOs === null) {
        otherLink.hidden = true
      } else {
        otherLink.hidden = false
        otherLink.href = otherReady ? otherUrl : RELEASES_LATEST_URL
        otherLink.textContent = otherOs === 'linux' ? copy.otherLinux : copy.otherWindows
      }
    }

    heroLinks.forEach((link) => {
      if (canDownload) {
        link.href = primaryUrl
        link.textContent = selectedOs === 'linux' ? copy.downloadLinux : copy.downloadWindows
        return
      }
      link.href = '#get'
    })

    if (noteNode) {
      noteNode.textContent = releaseState.status === 'ready' && (releaseState.hasLinux || releaseState.hasWindows)
        ? copy.noteReady
        : copy.noteMissing
    }
  }

  const chooseOs = (os) => {
    selectedOs = os
    render()
  }

  if (linuxChoice) linuxChoice.addEventListener('click', () => chooseOs('linux'))
  if (windowsChoice) windowsChoice.addEventListener('click', () => chooseOs('windows'))

  render()
  loadLatestRelease().then((nextState) => {
    releaseState = nextState
    if (versionNode) versionNode.textContent = versionMessage(nextState, copy)
    render()
  })
}

function detectVisitorOs() {
  const uaData = navigator.userAgentData
  const platform = `${uaData && uaData.platform ? uaData.platform : ''} ${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase()
  if (platform.includes('android')) return 'other'
  if (platform.includes('windows') || platform.includes('win32') || platform.includes('win64')) return 'windows'
  if (platform.includes('ubuntu') || platform.includes('linux') || platform.includes('x11')) return 'linux'
  return 'other'
}

function detectMessage(os, copy) {
  if (os === 'linux') return copy.detectLinux
  if (os === 'windows') return copy.detectWindows
  return copy.detectOther
}

function setChoiceState(button, isSelected) {
  if (!button) return
  button.setAttribute('aria-pressed', String(isSelected))
}

function versionMessage(state, copy) {
  if (state.status === 'ready' && state.version) return copy.versionReady(state.version)
  if (state.status === 'missing') return copy.versionMissing
  return copy.versionFallback
}

function latestDownloadUrl(fileName) {
  return `https://github.com/${GITHUB_REPO}/releases/latest/download/${fileName}`
}

function findAsset(assets, os) {
  const stableName = STABLE_ASSETS[os]
  const exact = assets.find((asset) => asset && asset.name === stableName)
  if (exact) return exact
  if (os === 'linux') {
    return assets.find((asset) => typeof asset?.name === 'string' && asset.name.endsWith('.deb'))
  }
  return assets.find((asset) => typeof asset?.name === 'string' && asset.name.toLowerCase().endsWith('.exe'))
}

function assetUrl(asset, os) {
  if (asset && asset.name === STABLE_ASSETS[os]) return latestDownloadUrl(STABLE_ASSETS[os])
  if (asset && asset.browser_download_url) return asset.browser_download_url
  return RELEASES_LATEST_URL
}

async function loadLatestRelease() {
  try {
    const response = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (response.status === 404) {
      return {
        status: 'missing',
        version: '',
        linuxUrl: RELEASES_LATEST_URL,
        windowsUrl: RELEASES_LATEST_URL,
        hasLinux: false,
        hasWindows: false,
      }
    }
    if (!response.ok) throw new Error('release lookup failed')
    const release = await response.json()
    const assets = Array.isArray(release.assets) ? release.assets : []
    const linuxAsset = findAsset(assets, 'linux')
    const windowsAsset = findAsset(assets, 'windows')
    const version = String(release.tag_name || release.name || '').replace(/^v/i, '')
    return {
      status: 'ready',
      version,
      linuxUrl: linuxAsset ? assetUrl(linuxAsset, 'linux') : RELEASES_LATEST_URL,
      windowsUrl: windowsAsset ? assetUrl(windowsAsset, 'windows') : RELEASES_LATEST_URL,
      hasLinux: Boolean(linuxAsset),
      hasWindows: Boolean(windowsAsset),
    }
  } catch {
    return {
      status: 'fallback',
      version: '',
      linuxUrl: RELEASES_LATEST_URL,
      windowsUrl: RELEASES_LATEST_URL,
      hasLinux: false,
      hasWindows: false,
    }
  }
}
