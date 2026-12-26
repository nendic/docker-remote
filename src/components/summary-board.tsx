import { Server } from 'lucide-react'
import { useI18n } from '../preferences-context'
import type { HostSummary } from '../types'
import { BoardToolbar } from './board-toolbar'
import { Icon } from './icon'
import { TableSkeleton } from './skeleton'

interface SummaryBoardProps {
  items: HostSummary[]
  isLoading: boolean
  onRefresh: () => void
}

export function SummaryBoard({ items, isLoading, onRefresh }: SummaryBoardProps) {
  const { t } = useI18n()
  const connectedCount = items.filter((item) => item.connected).length
  const runningCount = items.reduce((sum, item) => sum + item.running, 0)
  const downCount = items.reduce((sum, item) => sum + item.exited + item.unhealthy, 0)
  const showSkeleton = isLoading && items.length === 0
  return (
    <section className={`board ${isLoading && items.length > 0 ? 'is-refreshing' : ''}`} aria-busy={isLoading}>
      <div className="kpi-grid kpi-grid-3">
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">
              <Icon icon={Server} />
              {t('serversKpi')}
            </span>
          </div>
          <strong>{items.length}</strong>
          <small>{t('activeSessionCount', { count: connectedCount })}</small>
        </article>
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">{t('runningKpi')}</span>
          </div>
          <strong>{runningCount}</strong>
          <small>{t('containersOnAllServers')}</small>
        </article>
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">{t('problems')}</span>
          </div>
          <strong>{downCount}</strong>
          <small>{t('stoppedOrUnhealthy')}</small>
        </article>
      </div>
      <BoardToolbar title={t('serverSummary')} isLoading={isLoading} onRefresh={onRefresh} />
      {showSkeleton ? <TableSkeleton columns={3} rows={3} /> : null}
      {!showSkeleton && items.length === 0 ? (
        <div className="empty-state">
          <Icon icon={Server} size={22} />
          <p className="empty">{t('noServersYet')}</p>
        </div>
      ) : null}
      {!showSkeleton ? (
        <div className="kpi-grid summary-grid">
          {items.map((item) => {
            const runningShare = item.total > 0 ? (item.running / item.total) * 100 : 0
            return (
              <article key={item.hostId} className="kpi-card">
                <div className="kpi-head">
                  <strong title={item.hostName}>{item.hostName}</strong>
                  <span className={`badge ${item.connected ? 'running' : 'exited'}`}>
                    <i className="badge-dot" aria-hidden="true" />
                    {item.connected ? t('connectedShort') : t('noSession')}
                  </span>
                </div>
                <strong>{item.total}</strong>
                <div className="meter" aria-hidden="true">
                  <span style={{ width: `${runningShare}%` }} />
                </div>
                <small>
                  {t('summaryLine', { running: item.running, exited: item.exited, unhealthy: item.unhealthy })}
                </small>
              </article>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
