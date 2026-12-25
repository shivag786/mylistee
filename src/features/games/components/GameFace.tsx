import { useEffect, useRef } from 'react'
import { cn } from '@/utils/cn'

/** Two eyes and a smile. Awake, the eyes blink and follow the finger. */
export function GameFace({
  asleep = false,
  mouth = true,
  className,
}: {
  asleep?: boolean
  mouth?: boolean
  className?: string
}) {
  const svg = useRef<SVGSVGElement>(null)
  const pupils = useRef<SVGGElement>(null)

  useEffect(() => {
    if (asleep) return
    const look = (e: PointerEvent) => {
      const box = svg.current?.getBoundingClientRect()
      if (!box || !pupils.current || box.bottom < 0) return
      const dx = e.clientX - box.x - box.width / 2
      const dy = e.clientY - box.y - box.height / 2
      const far = Math.hypot(dx, dy) || 1
      pupils.current.style.transform = `translate(${(dx / far) * 4}px, ${(dy / far) * 4}px)`
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => window.removeEventListener('pointermove', look)
  }, [asleep])

  return (
    <svg
      ref={svg}
      viewBox="-35 -23 70 46"
      aria-hidden
      className={cn('block overflow-visible', className)}
    >
      {asleep ? (
        <path
          d="M-26 0q9 7 18 0M8 0q9 7 18 0"
          fill="none"
          stroke="#2a0a12"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      ) : (
        <g className="front-blink">
          <circle cx="-17" r="10.5" fill="#fff" />
          <circle cx="17" r="10.5" fill="#fff" />
          <g ref={pupils} className="transition-transform duration-200">
            <circle cx="-17" r="5.3" fill="#2a0a12" />
            <circle cx="17" r="5.3" fill="#2a0a12" />
            <circle cx="-15" cy="-2" r="1.7" fill="#fff" />
            <circle cx="19" cy="-2" r="1.7" fill="#fff" />
          </g>
        </g>
      )}
      {mouth && (
        <path
          d={asleep ? 'M-4 13h8' : 'M-7 11q7 8 14 0'}
          fill="none"
          stroke="#2a0a12"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}
