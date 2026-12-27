import { useEffect, useRef, useState } from 'react'
import { useUserLocation } from '@/features/businesses/hooks/useUserLocation'
import { useLandingStats } from '@/features/landing/useLandingStats'
import { storage } from '@/utils/storage'
import { toast } from '@/utils/toast'
import { usePrerender } from '../ui'
import { CITY_ART } from './cityArt'
import { cityNear } from './homeData'

const KEY = 'listee:homeCity'

export interface CityChoice {
  name: string
  shops: number
  abroad: boolean
}

/**
 * The city the home page shows: the visitor's pick, else the one with the most
 * shops. "Near me" asks for the location, moves to that city and sorts by distance.
 */
export function useHomeCity() {
  const pre = usePrerender()
  const { data: stats } = useLandingStats()
  const { coords, status, request } = useUserLocation()
  const [picked, setPicked] = useState<string | null>(() => (pre ? null : storage.get(KEY)))
  const [near, setNear] = useState(false)
  const waiting = useRef(false)

  const withShops = [...(stats?.cities ?? [])].sort((a, b) => b.shops - a.shops)
  const cities: CityChoice[] = [
    ...withShops.map((c) => ({ ...c, abroad: CITY_ART.find((a) => a.name.toLowerCase() === c.name.toLowerCase())?.abroad ?? false })),
    ...CITY_ART.filter((a) => !withShops.some((c) => c.name.toLowerCase() === a.name.toLowerCase())).map((a) => ({ name: a.name, shops: 0, abroad: !!a.abroad })),
  ]

  function pick(name: string) {
    storage.set(KEY, name)
    setPicked(name)
    setNear(false)
  }

  // The location arrived after a tap on "Near me": move to the city it is in.
  useEffect(() => {
    if (!waiting.current) return
    if (status === 'denied' || status === 'unavailable') {
      waiting.current = false
      toast.error('We could not get your location. Allow it in your browser, or pick your city.')
    }
    if (status !== 'ready' || !coords) return
    waiting.current = false
    cityNear(coords)
      .then((name) => {
        if (!name) {
          toast.error('No Listee shops near you yet. Pick a city to look around.')
          return
        }
        storage.set(KEY, name)
        setPicked(name)
        setNear(true)
      })
      .catch(() => toast.error('Could not load the shops near you. Please try again.'))
  }, [coords, status])

  function toggleNear() {
    if (near) {
      setNear(false)
      return
    }
    waiting.current = true
    request()
  }

  return {
    city: picked ?? withShops[0]?.name ?? null,
    cities,
    pick,
    near,
    locating: status === 'locating',
    coords: near ? coords : null,
    toggleNear,
  }
}
