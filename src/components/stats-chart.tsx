import { useId } from 'react'
import { useI18n } from '../preferences-context'

const CHART_WIDTH = 320
const CHART_HEIGHT = 160
const CHART_PAD_X = 8
const CHART_PAD_Y = 10

export type StatsChartSeries = { id: string; label: string; values: number[]; color: string }

interface StatsChartProps {
  title: string
  series: StatsChartSeries[]
  formatValue: (value: number) => string
  emptyLabel?: string
}

interface ChartScale {
  min: number
  max: number
}

interface PreparedSeries {
  id: string
  label: string
  color: string
  values: number[]
  lastValue: number
}

export function StatsChart({ title, series, formatValue, emptyLabel }: StatsChartProps) {
  const { t } = useI18n()
  const prepared = series.map(prepareSeries).filter((item): item is PreparedSeries => item !== null)
  const drawable = prepared.filter((item) => item.values.length >= 2)
  const isEmpty = drawable.length === 0
  const emptyText = emptyLabel ?? t('chartNotEnough')
  const lastSummary = prepared.map((item) => `${item.label} ${formatValue(item.lastValue)}`).join(', ')
  const ariaLabel = isEmpty ? `${title}. ${emptyText}` : `${title}. ${lastSummary}`
  const scale = buildChartScale(drawable.flatMap((item) => item.values))
  const dataMin = drawable.length > 0 ? Math.min(...drawable.flatMap((item) => item.values)) : 0
  const dataMax = drawable.length > 0 ? Math.max(...drawable.flatMap((item) => item.values)) : 0
  const primary = prepared[0]
  const chartId = useId().replace(/:/g, '')
  return (
    <article className="stats-chart" role="img" aria-label={ariaLabel}>
      <div className="stats-chart-head">
        <strong className="stats-chart-title">{title}</strong>
        {primary ? <span className="stats-chart-last">{formatValue(primary.lastValue)}</span> : null}
        {!isEmpty ? (
          <span className="stats-chart-range">
            {t('chartMinMax', { min: formatValue(dataMin), max: formatValue(dataMax) })}
          </span>
        ) : null}
      </div>
      {prepared.length > 1 ? (
        <ul className="stats-chart-legend">
          {prepared.map((item) => (
            <li key={item.id}>
              <span className="stats-chart-swatch" style={{ background: item.color }} />
              <span>{item.label}</span>
              <em>{formatValue(item.lastValue)}</em>
            </li>
          ))}
        </ul>
      ) : null}
      {isEmpty ? (
        <p className="stats-chart-empty">{emptyText}</p>
      ) : (
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            {drawable.map((item, index) => (
              <linearGradient
                key={item.id}
                id={gradientId(chartId, item.id, index)}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={item.color} stopOpacity="0.32" />
                <stop offset="100%" stopColor={item.color} stopOpacity="0.02" />
              </linearGradient>
            ))}
          </defs>
          {drawable.map((item, index) => {
            const linePoints = buildChartPoints(item.values, scale)
            return (
              <g key={item.id}>
                <polygon points={buildAreaPoints(linePoints)} fill={`url(#${gradientId(chartId, item.id, index)})`} />
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke={item.color}
                  vectorEffect="nonScalingStroke"
                />
              </g>
            )
          })}
        </svg>
      )}
    </article>
  )
}

function prepareSeries(item: StatsChartSeries): PreparedSeries | null {
  const values = item.values.filter((value) => Number.isFinite(value))
  const lastValue = values[values.length - 1]
  if (lastValue === undefined) return null
  return {
    id: item.id,
    label: item.label,
    color: item.color,
    values,
    lastValue,
  }
}

function buildChartScale(values: number[]): ChartScale {
  if (values.length === 0) return { min: 0, max: 1 }
  const dataMin = Math.min(...values)
  const dataMax = Math.max(...values)
  const min = dataMin >= 0 ? 0 : dataMin
  const max = dataMax === min ? min + 1 : dataMax
  return { min, max }
}

function buildChartPoints(values: number[], scale: ChartScale): string {
  const innerWidth = CHART_WIDTH - CHART_PAD_X * 2
  const innerHeight = CHART_HEIGHT - CHART_PAD_Y * 2
  const span = scale.max - scale.min || 1
  const lastIndex = Math.max(values.length - 1, 1)
  return values
    .map((value, index) => {
      const x = CHART_PAD_X + (index / lastIndex) * innerWidth
      const ratio = (value - scale.min) / span
      const y = CHART_PAD_Y + (1 - clampRatio(ratio)) * innerHeight
      return `${roundCoord(x)},${roundCoord(y)}`
    })
    .join(' ')
}

function buildAreaPoints(linePoints: string): string {
  const points = linePoints.split(' ')
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return ''
  const firstX = first.split(',')[0] ?? String(CHART_PAD_X)
  const lastX = last.split(',')[0] ?? String(CHART_WIDTH - CHART_PAD_X)
  const baseline = CHART_HEIGHT - CHART_PAD_Y
  return `${linePoints} ${lastX},${baseline} ${firstX},${baseline}`
}

function gradientId(chartId: string, id: string, index: number): string {
  return `stats-chart-fill-${chartId}-${index}-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

function clampRatio(value: number): number {
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}
