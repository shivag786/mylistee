import { cn } from '@/utils/cn'

/** A dish's size as a small tag, so Half and Full are never mixed up. */
export function SizeTag({ size, className }: { size: string | null | undefined; className?: string }) {
  if (!size) return null
  return (
    <span
      className={cn(
        'inline-block shrink-0 whitespace-nowrap rounded-md bg-gold px-1.5 py-1 text-small font-bold leading-none text-gold-foreground',
        className,
      )}
    >
      {size}
    </span>
  )
}
