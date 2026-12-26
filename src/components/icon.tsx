import type { LucideIcon } from 'lucide-react'

interface IconProps {
  icon: LucideIcon
  size?: number
}

export function Icon({ icon: IconComponent, size = 16 }: IconProps) {
  return <IconComponent size={size} strokeWidth={2} aria-hidden="true" />
}
