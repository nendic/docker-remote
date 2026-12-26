import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '../i18n'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

/**
 * Ловит сбой отрисовки и даёт перезагрузить интерфейс без закрытия окна.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="crash-screen">
        <h1>{t('crashTitle')}</h1>
        <p>{t('crashHint')}</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          {t('reload')}
        </button>
      </div>
    )
  }
}
