import { RefreshCw } from 'lucide-react'
import { useI18n } from '../preferences-context'
import { Icon } from './icon'

interface BoardToolbarProps {
  title: string
  isLoading: boolean
  onRefresh: () => void
}

export function BoardToolbar({ title, isLoading, onRefresh }: BoardToolbarProps) {
  const { t } = useI18n()
  return (
    <div className="toolbar">
      <div className="stats">
        <span>{title}</span>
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
