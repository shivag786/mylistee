import { useState, type ImgHTMLAttributes } from 'react'
import { CakeSlice } from 'lucide-react'

/** A cake photo from the server; a soft cake placeholder when it can't load (weak net, removed file). */
export function CakeImg({ src, alt = '', className = '', ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!src || failed === src) {
    return (
      <span role="img" aria-label={alt || 'Cake'} className={`${className} grid place-items-center bg-pink-50 text-pink-300`}>
        <CakeSlice className="h-1/3 max-h-10 w-1/3 max-w-10" />
      </span>
    )
  }
  return <img src={src} alt={alt} decoding="async" onError={() => setFailed(src)} className={className} {...rest} />
}
