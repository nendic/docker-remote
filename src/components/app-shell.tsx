import { useEffect, useRef } from 'react'
import { useI18n } from '../preferences-context'
import { useAppController } from '../use-app-controller'
import { AppDialogsHost } from './app-dialogs-host'
import { AppSidebar } from './app-sidebar'
import { WorkspaceBody } from './workspace-body'
import { WorkspaceTopbar } from './workspace-topbar'

export function AppShell() {
  const { locale } = useI18n()
  const app = useAppController()
  const localeRef = useRef(locale)

  useEffect(() => {
    if (localeRef.current === locale) return
    localeRef.current = locale
    app.setBanner('')
  }, [app, locale])
  return (
    <div className="app-shell">
      <AppSidebar app={app} />
      <main className="workspace">
        <WorkspaceTopbar app={app} />
        <WorkspaceBody app={app} />
      </main>
      <AppDialogsHost app={app} />
    </div>
  )
}
