interface Props {
  label: string
  checked: boolean
  onChange: () => void
  /** Nom lu à la place du libellé, quand celui-ci ne suffit pas. */
  name?: string
}

export function Switch({ label, checked, onChange, name }: Props) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={name ?? label.replace(' 🦵', '')} onClick={onChange}>
      <span>{label}</span>
      <span className="track" aria-hidden="true" />
    </button>
  )
}
