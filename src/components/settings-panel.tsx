import { Download, Upload } from 'lucide-react'
import { ChangeEvent, useState } from 'react'
import { displayError } from '../error-i18n'
import { useI18n } from '../preferences-context'
import type { SettingsInfo } from '../types'
import { Icon } from './icon'
import { Skeleton } from './skeleton'

interface SettingsPanelProps {
  info: SettingsInfo | null
  appVersion: string
  isBusy: boolean
  onExport: () => Promise<void>
  onImport: (content: string, replace: boolean) => Promise<void>
}

export function SettingsPanel({ info, appVersion, isBusy, onExport, onImport }: SettingsPanelProps) {
  const { t, theme, locale, setTheme, setLocale } = useI18n()
  const [replace, setReplace] = useState(false)
  const [error, setError] = useState('')
  const showSkeleton = !info

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    try {
      const content = await file.text()
      await onImport(content, replace)
    } catch (err) {
      setError(displayError(err))
    }
  }

  return (
    <section className="board settings-panel" aria-busy={showSkeleton || isBusy}>
      <div className="toolbar">
        <div className="stats">
          <span>{t('settings')}</span>
        </div>
      </div>
      <div className="preference-block">
        <h3>{t('appearance')}</h3>
        <div className="segmented" role="group" aria-label={t('theme')}>
          <button type="button" className={theme === 'dark' ? 'active' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
            {t('themeDark')}
          </button>
          <button type="button" className={theme === 'light' ? 'active' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
            {t('themeLight')}
          </button>
        </div>
      </div>
      <div className="preference-block">
        <h3>{t('language')}</h3>
        <div className="segmented" role="group" aria-label={t('language')}>
          <button type="button" className={locale === 'ru' ? 'active' : ''} aria-pressed={locale === 'ru'} onClick={() => setLocale('ru')}>
            {t('languageRu')}
          </button>
          <button type="button" className={locale === 'en' ? 'active' : ''} aria-pressed={locale === 'en'} onClick={() => setLocale('en')}>
            {t('languageEn')}
          </button>
        </div>
      </div>
      {showSkeleton ? (
        <dl className="meta" aria-hidden="true">
          <div>
            <Skeleton className="skeleton-line short" />
            <Skeleton className="skeleton-line" />
          </div>
          <div>
            <Skeleton className="skeleton-line short" />
            <Skeleton className="skeleton-line" />
          </div>
          <div>
            <Skeleton className="skeleton-line short" />
            <Skeleton className="skeleton-line" />
          </div>
        </dl>
      ) : (
        <dl className="meta">
          <div>
            <dt>{t('version')}</dt>
            <dd>{info.appVersion || appVersion}</dd>
          </div>
          <div>
            <dt>{t('catalog')}</dt>
            <dd>{info.configDir}</dd>
          </div>
          <div>
            <dt>{t('hostsCount')}</dt>
            <dd>{info.hostsCount}</dd>
          </div>
        </dl>
      )}
      <p className="hint">{t('exportHint')}</p>
      <div className="row-actions">
        <button type="button" className="primary" onClick={() => void onExport()} disabled={isBusy}>
          <Icon icon={Download} />
          {isBusy ? t('wait') : t('exportSettings')}
        </button>
      </div>
      <label className="remember-row">
        <input type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} />
        <span>{t('replaceOnImport')}</span>
      </label>
      <label className="search-label">
        <span className="row-actions">
          <Icon icon={Upload} />
          {t('importSettings')}
        </span>
        <input className="file-input" type="file" accept="application/json,.json" onChange={(event) => void handleFile(event)} disabled={isBusy} />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
    </section>
  )
}
