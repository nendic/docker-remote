import { ScrollText } from 'lucide-react'
import { auditActionLabel, auditResultLabel, dateLocale } from '../i18n'
import { useI18n } from '../preferences-context'
import type { AuditEntry } from '../types'
import { BoardToolbar } from './board-toolbar'
import { Icon } from './icon'
import { TableSkeleton } from './skeleton'

interface JournalPanelProps {
  items: AuditEntry[]
  isLoading: boolean
  onRefresh: () => void
}

export function JournalPanel({ items, isLoading, onRefresh }: JournalPanelProps) {
  const { t } = useI18n()
  const showSkeleton = isLoading && items.length === 0
  return (
    <section className={`board ${isLoading && items.length > 0 ? 'is-refreshing' : ''}`} aria-busy={isLoading}>
      <BoardToolbar title={t('actionJournal')} isLoading={isLoading} onRefresh={onRefresh} />
      {showSkeleton ? <TableSkeleton columns={5} /> : null}
      {!showSkeleton && items.length === 0 ? (
        <div className="empty-state">
          <Icon icon={ScrollText} size={22} />
          <p className="empty">{t('noJournalEntries')}</p>
        </div>
      ) : null}
      {!showSkeleton && items.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table resource-table">
            <thead>
              <tr>
                <th>{t('time')}</th>
                <th>{t('server')}</th>
                <th>{t('action')}</th>
                <th>{t('target')}</th>
                <th>{t('result')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{formatStamp(item.at)}</td>
                  <td>{item.hostName}</td>
                  <td>{auditActionLabel(item.action)}</td>
                  <td>{item.target}</td>
                  <td>
                    <span className={`badge ${item.result === 'ok' ? 'running' : 'exited'}`}>
                      <i className="badge-dot" aria-hidden="true" />
                      {auditResultLabel(item.result)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}

function formatStamp(value: string): string {
  const seconds = Number.parseInt(value, 10)
  if (Number.isNaN(seconds)) return value
  return new Date(seconds * 1000).toLocaleString(dateLocale())
}
