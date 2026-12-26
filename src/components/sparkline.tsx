const SPARKLINE_WIDTH = 100
const SPARKLINE_HEIGHT = 28
const SPARKLINE_PAD_X = 1
const SPARKLINE_PAD_Y = 3
const SPARKLINE_BASELINE_Y = SPARKLINE_HEIGHT - SPARKLINE_PAD_Y

interface SparklineProps {
  values: number[]
  tone?: 'cpu' | 'memory' | 'net'
}

export function Sparkline({ values, tone = 'cpu' }: SparklineProps) {
  const finiteValues = values.filter((value) => Number.isFinite(value))
  const hasTrend = finiteValues.length >= 2
  const points = hasTrend ? buildSparklinePoints(finiteValues) : ''
  return (
    <svg
      className={`sparkline sparkline-${tone}${hasTrend ? '' : ' is-empty'}`}
      viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {hasTrend ? (
        <polyline points={points} fill="none" vectorEffect="nonScalingStroke" />
      ) : (
        <line
          x1={SPARKLINE_PAD_X}
          y1={SPARKLINE_BASELINE_Y}
          x2={SPARKLINE_WIDTH - SPARKLINE_PAD_X}
          y2={SPARKLINE_BASELINE_Y}
          vectorEffect="nonScalingStroke"
        />
      )}
    </svg>
  )
}

function buildSparklinePoints(values: number[]): string {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  const innerWidth = SPARKLINE_WIDTH - SPARKLINE_PAD_X * 2
  const innerHeight = SPARKLINE_HEIGHT - SPARKLINE_PAD_Y * 2
  const lastIndex = values.length - 1
  return values
    .map((value, index) => {
      const x = SPARKLINE_PAD_X + (index / lastIndex) * innerWidth
      const ratio = span === 0 ? 0.5 : (value - min) / span
      const y = SPARKLINE_PAD_Y + (1 - ratio) * innerHeight
      return `${roundCoord(x)},${roundCoord(y)}`
    })
    .join(' ')
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}
