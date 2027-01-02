// Les petits graphiques communs aux écrans de stats. Chaque valeur est aussi écrite en clair.

export const ORANGE = '#ff6a2b'
export const KNEE = '#ffd0b8'
export const BLUE = '#6faef5'
export const GREY = '#6b7079'

export function Tiles({ items }: { items: [string | number, string][] }) {
  return (
    <div className={items.length === 2 ? 'tiles pair' : 'tiles'}>
      {items.map(([value, label]) => (
        <div key={label} className="card"><b>{value}</b>{label}</div>
      ))}
    </div>
  )
}

export function Legend({ items }: { items: { label: string; color?: string; mark?: 'missed' | 'pending' }[] }) {
  return (
    <ul className="legend">
      {items.map(({ label, color, mark }) => (
        <li key={label}>
          <span className={mark ? `swatch ${mark}` : 'swatch'} style={color ? { background: color } : undefined} />
          {label}
        </li>
      ))}
    </ul>
  )
}

/** Barres horizontales, la plus grande valeur prenant toute la place. */
export function Bars({ rows }: { rows: { label: string; value: number; color?: string }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="bars">
      {rows.map((r, i) => (
        <li key={i}>
          <span className="bar-label">{r.label}</span>
          <span className="bar-track" aria-hidden="true">
            <span style={{ width: `${(r.value / top) * 100}%`, background: r.color ?? ORANGE }} />
          </span>
          <strong>{r.value.toLocaleString('fr-FR')}</strong>
        </li>
      ))}
    </ul>
  )
}

/** Deux parts d'un tout. */
export function Split({ parts }: { parts: { value: number; color: string; label: string }[] }) {
  return (
    <>
      <div className="split" aria-hidden="true">
        {parts.filter((p) => p.value > 0).map((p) => (
          <span key={p.label} style={{ flexGrow: p.value, background: p.color }} />
        ))}
      </div>
      <Legend items={parts} />
    </>
  )
}
