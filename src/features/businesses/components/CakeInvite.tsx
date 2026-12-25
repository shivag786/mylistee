import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Cake } from 'lucide-react'
import { ROUTES } from '@/constants/routes'

const STEPS = ['Design', 'Flavour, size', 'Message', 'Day, time']

/** "Design your own cake", on shops that take custom cake orders. */
export function CakeInvite({ slug }: { slug: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3 rounded-card border-2 border-pink-300 bg-surface p-4"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-pink-100 text-pink-700">
          <Cake className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-body-lg font-extrabold leading-tight text-pink-900 dark:text-pink-200">Design your own cake</h2>
          <p className="text-caption text-text-secondary">Pick a design or send a photo · see the price at once</p>
        </div>
      </div>
      <ol className="grid grid-cols-4 gap-1.5">
        {STEPS.map((step, i) => (
          <li key={step} className="flex flex-col items-center gap-1 rounded-xl bg-pink-50 px-1 py-2 text-center text-small font-bold leading-tight text-pink-900">
            <span className="grid size-6 place-items-center rounded-full bg-pink-700 text-white">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Link to={ROUTES.cakeBuilder(slug)} className="grid h-12 flex-1 place-items-center rounded-button bg-pink-700 text-body font-extrabold text-white">
          Make a cake
        </Link>
        <Link to={ROUTES.cakeOrders} className="grid h-12 place-items-center rounded-button border border-pink-300 px-3.5 text-caption font-bold text-pink-900 dark:text-pink-200">
          My cake orders
        </Link>
      </div>
    </motion.section>
  )
}
