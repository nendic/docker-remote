interface SkeletonProps {
  className?: string
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />
}

interface SkeletonListProps {
  count?: number
}

const HOST_SKELETON_KEYS = ['host-a', 'host-b', 'host-c'] as const
const CARD_SKELETON_KEYS = ['card-a', 'card-b', 'card-c', 'card-d', 'card-e', 'card-f'] as const
const ROW_SKELETON_KEYS = ['row-a', 'row-b', 'row-c', 'row-d', 'row-e', 'row-f'] as const
const META_SKELETON_KEYS = ['meta-a', 'meta-b', 'meta-c', 'meta-d', 'meta-e', 'meta-f'] as const
const LOG_SKELETON_KEYS = ['log-a', 'log-b', 'log-c', 'log-d', 'log-e', 'log-f', 'log-g'] as const

export function HostListSkeleton({ count = 3 }: SkeletonListProps) {
  return (
    <div className="skeleton-stack" aria-hidden="true">
      {HOST_SKELETON_KEYS.slice(0, count).map((key) => (
        <div key={key} className="host-card skeleton-card">
          <Skeleton className="skeleton-title" />
          <Skeleton className="skeleton-line" />
        </div>
      ))}
    </div>
  )
}

export function CardGridSkeleton({ count = 6 }: SkeletonListProps) {
  return (
    <div className="container-grid" aria-hidden="true">
      {CARD_SKELETON_KEYS.slice(0, count).map((key) => (
        <div key={key} className="container-card skeleton-card">
          <div className="card-top">
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-badge" />
          </div>
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line short" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ columns = 4, rows = 5 }: { columns?: number; rows?: number }) {
  return (
    <div className="table-wrap" aria-hidden="true">
      <table className="data-table">
        <tbody>
          {ROW_SKELETON_KEYS.slice(0, rows).map((rowKey) => (
            <tr key={rowKey}>
              {Array.from({ length: columns }, (_, columnIndex) => (
                <td key={`${rowKey}-${columnIndex}`}>
                  <Skeleton className="skeleton-line" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function MetaSkeleton() {
  return (
    <dl className="meta" aria-hidden="true">
      {META_SKELETON_KEYS.map((key) => (
        <div key={key}>
          <Skeleton className="skeleton-line short" />
          <Skeleton className="skeleton-line" />
        </div>
      ))}
    </dl>
  )
}

export function LogSkeleton() {
  return (
    <div className="logs skeleton-logs" aria-hidden="true">
      {LOG_SKELETON_KEYS.map((key) => (
        <Skeleton key={key} className="skeleton-line" />
      ))}
    </div>
  )
}
