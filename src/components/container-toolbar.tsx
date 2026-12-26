import { RefreshCw } from 'lucide-react'
import { useI18n } from '../preferences-context'
import type { StateFilter } from '../types'
import { Icon } from './icon'
import { SearchField } from './search-field'

interface ContainerToolbarProps {
  query: string
  filter: StateFilter
  total: number
  runningCount: number
  stoppedCount: number
  unhealthyCount: number
  isLoading: boolean
  onQuery: (value: string) => void
  onFilter: (value: StateFilter) => void
  onRefresh: () => void
}

export function ContainerToolbar({
  query,
  filter,
  total,
  runningCount,
  stoppedCount,
  unhealthyCount,
  isLoading,
  onQuery,
  onFilter,
  onRefresh,
}: ContainerToolbarProps) {
  const { t } = useI18n()
  return (
    <div className="toolbar toolbar-containers">
      <SearchField
        value={query}
        placeholder={t('searchContainersPlaceholder')}
        ariaLabel={t('searchContainers')}
        hiddenLabel={t('search')}
        onChange={onQuery}
      />
      <div className="filter-chips" role="tablist" aria-label={t('containerFilter')}>
        <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => onFilter('all')}>
          {t('all')} <em>{total}</em>
        </button>
        <button type="button" className={filter === 'running' ? 'active' : ''} onClick={() => onFilter('running')}>
          <i className="chip-dot running" aria-hidden="true" />
          {t('runningFilter')} <em>{runningCount}</em>
        </button>
        <button type="button" className={filter === 'exited' ? 'active' : ''} onClick={() => onFilter('exited')}>
          <i className="chip-dot exited" aria-hidden="true" />
          {t('stoppedFilter')} <em>{stoppedCount}</em>
        </button>
        {unhealthyCount > 0 ? (
          <button type="button" className={filter === 'unhealthy' ? 'active' : ''} onClick={() => onFilter('unhealthy')}>
            <i className="chip-dot unhealthy" aria-hidden="true" />
            {t('problems')} <em>{unhealthyCount}</em>
          </button>
        ) : null}
      </div>
      <button type="button" className="ghost refresh-btn" onClick={onRefresh} disabled={isLoading}>
        <span className={isLoading ? 'spin' : undefined}>
          <Icon icon={RefreshCw} />
        </span>
        {isLoading ? t('refreshing') : t('refresh')}
      </button>
    </div>
  )
}
