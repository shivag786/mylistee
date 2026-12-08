/**
 * A drawn cake that follows the customer's choices: flavour colour, cream or
 * fondant, round / square / heart / number / two-tier, and the message.
 * Used as the live preview in the builder and as a stand-in when an order
 * has no photo.
 */
const FLAVOUR_COLOURS: Record<string, [string, string]> = {
  chocolate: ['#6B3E26', '#4A2817'],
  'black forest': ['#3B2218', '#26140D'],
  butterscotch: ['#E7A54B', '#C9822C'],
  pineapple: ['#F6D365', '#E0B53A'],
  vanilla: ['#F6E7C8', '#E5CFA0'],
  'red velvet': ['#B3263E', '#8A1A2E'],
  rasmalai: ['#F4C77A', '#E2A94B'],
  strawberry: ['#F59AB5', '#E06F92'],
  mango: ['#FDB64E', '#F0962A'],
  'blueberry': ['#7C6BC4', '#5B4BA6'],
}

function colours(flavour?: string | null): [string, string] {
  const k = (flavour ?? '').toLowerCase()
  const hit = Object.keys(FLAVOUR_COLOURS).find((n) => k.includes(n))
  return hit ? FLAVOUR_COLOURS[hit] : ['#F7B6C8', '#E8879F']
}

interface Props {
  flavour?: string | null
  style?: string | null
  shape?: string | null
  message?: string
  className?: string
  /** A number for the "Number" shape (e.g. the age). */
  number?: number | null
}

export function CakeArt({ flavour, style, shape, message, className, number }: Props) {
  const [body, dark] = colours(flavour)
  const s = (style ?? '').toLowerCase()
  const fondant = s.includes('fondant')
  const photo = s.includes('photo')
  const sh = (shape ?? 'round').toLowerCase()
  const icing = fondant ? '#FBE3EC' : '#FFF8EE'
  const msg = (message ?? '').trim().slice(0, 22)

  const tier = (x: number, y: number, w: number, h: number, key: string) => (
    <g key={key}>
      {sh === 'square' ? (
        <>
          <rect x={x} y={y} width={w} height={h} rx={4} fill={fondant ? icing : body} />
          <polygon points={`${x},${y} ${x + 14},${y - 12} ${x + w + 14},${y - 12} ${x + w},${y}`} fill={fondant ? '#F7D3E1' : icing} />
          <polygon points={`${x + w},${y} ${x + w + 14},${y - 12} ${x + w + 14},${y + h - 12} ${x + w},${y + h}`} fill={fondant ? '#EFC2D3' : dark} />
        </>
      ) : (
        <>
          <rect x={x} y={y} width={w} height={h} fill={fondant ? icing : body} />
          <ellipse cx={x + w / 2} cy={y + h} rx={w / 2} ry={10} fill={fondant ? '#F2CADA' : dark} />
          <ellipse cx={x + w / 2} cy={y} rx={w / 2} ry={10} fill={fondant ? '#F9DCE7' : icing} />
        </>
      )}
      {!fondant && (
        // Cream drips round the top edge.
        <path
          d={`M${x} ${y} ${Array.from({ length: 7 }, (_, i) => {
            const px = x + ((i + 0.5) * w) / 7
            return `Q${px} ${y + 16 + (i % 2) * 6} ${x + ((i + 1) * w) / 7} ${y}`
          }).join(' ')}`}
          fill={icing}
        />
      )}
      {fondant && (
        <g fill="#E58AAE">
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} cx={x + ((i + 0.5) * w) / 6} cy={y + h - 6} r={3} />
          ))}
        </g>
      )}
    </g>
  )

  return (
    <svg viewBox="0 0 220 190" className={className} role="img" aria-label="Your cake">
      <ellipse cx={110} cy={172} rx={92} ry={12} fill="#E9E1D2" />
      <ellipse cx={110} cy={166} rx={84} ry={10} fill="#FFFFFF" stroke="#E2D9C8" />
      {sh === 'two-tier' ? (
        <>
          {tier(30, 112, 160, 52, 'b')}
          {tier(62, 62, 96, 46, 't')}
        </>
      ) : sh === 'number' ? (
        <text x={110} y={160} textAnchor="middle" fontSize={150} fontWeight={900} fill={body} stroke={dark} strokeWidth={4} fontFamily="Poppins, sans-serif">
          {String(number && number > 0 ? number : 1).slice(0, 2)}
        </text>
      ) : sh === 'heart' ? (
        <g>
          <path d="M110 162 C 40 120, 28 70, 70 56 C 92 49, 106 62, 110 74 C 114 62, 128 49, 150 56 C 192 70, 180 120, 110 162 Z" fill={dark} transform="translate(0 6)" />
          <path d="M110 162 C 40 120, 28 70, 70 56 C 92 49, 106 62, 110 74 C 114 62, 128 49, 150 56 C 192 70, 180 120, 110 162 Z" fill={fondant ? icing : body} />
          {!fondant && <path d="M70 62 C 90 58, 104 68, 110 80 C 116 68, 130 58, 150 62" stroke={icing} strokeWidth={9} fill="none" strokeLinecap="round" />}
        </g>
      ) : (
        tier(34, 96, 152, 68, 'one')
      )}
      {photo && sh !== 'number' && (
        <g>
          <rect x={82} y={sh === 'two-tier' ? 70 : 82} width={56} height={22} rx={4} fill="#DCEFF7" stroke="#8FB8C9" />
          <circle cx={96} cy={sh === 'two-tier' ? 81 : 93} r={5} fill="#F7C873" />
          <path d={`M88 ${sh === 'two-tier' ? 90 : 102} l14 -9 l10 6 l14 -10 l6 13 z`} fill="#7FB58F" />
        </g>
      )}
      {/* Candles */}
      {sh !== 'number' && (
        <g>
          {[96, 110, 124].map((cx, i) => (
            <g key={cx}>
              <rect x={cx - 2.5} y={(sh === 'two-tier' ? 34 : sh === 'heart' ? 34 : 66) - (i === 1 ? 6 : 0)} width={5} height={20} rx={2} fill={['#F28AB2', '#7CC6E8', '#F5C64C'][i]} />
              <ellipse cx={cx} cy={(sh === 'two-tier' ? 30 : sh === 'heart' ? 30 : 62) - (i === 1 ? 6 : 0)} rx={3.5} ry={6} fill="#FFB020" />
            </g>
          ))}
        </g>
      )}
      {msg && sh !== 'number' && (
        <text
          x={110}
          y={sh === 'two-tier' ? 148 : sh === 'heart' ? 112 : 142}
          textAnchor="middle"
          fontSize={msg.length > 16 ? 10 : 12.5}
          fontWeight={700}
          fill={fondant ? '#8A1846' : '#FFFFFF'}
          fontFamily="Poppins, sans-serif"
        >
          {msg}
        </text>
      )}
    </svg>
  )
}
