const PATHS = {
  up: 'M3 10l5-5 5 5',
  down: 'M3 6l5 5 5-5',
  remove: 'M4 4l8 8M12 4l-8 8',
}

type Props = {
  icon: keyof typeof PATHS
  label: string
  onClick: () => void
  disabled?: boolean
}

export function IconButton({ icon, label, onClick, disabled = false }: Props) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d={PATHS[icon]} />
      </svg>
    </button>
  )
}
