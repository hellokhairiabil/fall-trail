type Props = {
  name: string
  on: boolean
  onToggle: () => void
}

/** Switches a service off and on again. */
export function Breaker({ name, on, onToggle }: Props) {
  return (
    <button
      type="button"
      role="switch"
      className="breaker"
      aria-checked={on}
      aria-label={`${name} is running`}
      title={on ? `Take ${name} down` : `Bring ${name} back`}
      onClick={onToggle}
    />
  )
}
