import { Search } from 'lucide-react'
import { Icon } from './icon'

interface SearchFieldProps {
  value: string
  placeholder: string
  ariaLabel: string
  hiddenLabel: string
  onChange: (value: string) => void
}

/**
 * Поле поиска с иконкой и скрытой подписью.
 */
export function SearchField({ value, placeholder, ariaLabel, hiddenLabel, onChange }: SearchFieldProps) {
  return (
    <label className="search-label">
      <span className="sr-only">{hiddenLabel}</span>
      <span className="search-field">
        <span className="search-icon">
          <Icon icon={Search} />
        </span>
        <input
          className="search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
        />
      </span>
    </label>
  )
}
