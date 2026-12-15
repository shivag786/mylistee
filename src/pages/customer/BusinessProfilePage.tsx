import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  MapPin,
  Lock,
  Sparkles,
  Phone,
  MessageCircle,
  Navigation,
  Gift,
  Clock,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/feedback/Skeleton'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { ImageLightbox } from '@/components/media/ImageLightbox'
import { cart, useCart, type CartItem } from '@/features/orders/cartStore'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { usePublicBusiness, useSpin } from '@/features/businesses/hooks/usePublicBusiness'
import { ShopPerksStrip } from '@/features/rewards/ShopPerksStrip'
import { MenuList } from '@/features/businesses/components/MenuList'
import { BusinessInfo } from '@/features/businesses/components/BusinessInfo'
import { ReviewsSection } from '@/features/businesses/components/ReviewsSection'
import { FavoriteButton } from '@/features/businesses/components/FavoriteButton'
import { ShopHero } from '@/features/businesses/components/ShopHero'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { RewardModal } from '@/features/spinner/components/RewardModal'
import { LoyaltyRewardsSection } from '@/features/wallet/components/LoyaltyRewardsSection'
import { ROUTES } from '@/constants/routes'
import { MESSAGES } from '@/constants/messages'
import { usePageTitle } from '@/hooks/usePageTitle'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import type { WonReward } from '@/features/businesses/publicTypes'
import { marketVisit, storeScope } from '@/features/store/storeScope'
import { TableArt } from '@/features/orders/TableArt'

export function BusinessProfilePage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const focusItem = searchParams.get('item') ?? undefined
  const tableParam = searchParams.get('table') ?? null
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { data, isLoading, isError, refetch } = usePublicBusiness(slug)
  const spin = useSpin(slug)

  usePageTitle(data?.business?.name)

  const [tab, setTab] = useState('menu')
  const [conflictItem, setConflictItem] = useState<Omit<CartItem, 'quantity'> | null>(null)
  const cartData = useCart()
  // Re-draw after leaving "Order more" (the cart may still be empty).
  const [, redraw] = useState(0)
  const [resultIndex, setResultIndex] = useState<number | null>(null)
  const [pendingReward, setPendingReward] = useState<WonReward | null>(null)
  const [pendingCoins, setPendingCoins] = useState(0)
  const [wonReward, setWonReward] = useState<WonReward | null>(null)
  const [wonCoins, setWonCoins] = useState(0)
  const [galleryAt, setGalleryAt] = useState<number | null>(null)

  const business = data?.business
  const spinState = data?.spin

  // Premium store mode: opened straight from the shop's link or QR (not by
  // tapping through the app) → keep this visit inside this shop. A visitor who
  // was already browsing listee.org in this tab (e.g. the landing page's shop
  // cards, which load a fresh page) is never locked in.
  const location = useLocation()
  const arrivedDirectly = (location.key === 'default' && !marketVisit.seen()) || tableParam !== null
  useEffect(() => {
    if (!business) return
    const current = storeScope.get()
    if (business.storeMode && (arrivedDirectly || current?.slug === business.slug)) {
      storeScope.enter({ slug: business.slug, name: business.name, logoUrl: business.logoUrl })
    } else if (!business.storeMode && current?.slug === business.slug) {
      storeScope.leave()
    }
  }, [business, arrivedDirectly])

  // Highest discount across the menu, for a header "up to X% off" badge.
  const maxOff = useMemo(() => {
    if (!business) return 0
    let max = 0
    for (const section of business.menu) {
      for (const p of section.products) {
        const promo = p.effectivePrice != null && p.activeOffer
          ? Math.round(((p.sellingPrice - p.effectivePrice) / p.sellingPrice) * 100)
          : 0
        max = Math.max(max, p.discountPercent, promo)
      }
    }
    return max
  }, [business])

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full rounded-cover" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    )
  }
  if (isError) return <ErrorState onRetry={() => void refetch()} />
  if (!data || !business || !spinState) {
    return (
      <EmptyState
        icon={<MapPin className="size-7" />}
        title="Business not found"
        description={MESSAGES.errors.qrInvalid}
      />
    )
  }

  const activeCombos = business.combos.filter((c) => c.isActiveNow)
  // Tabs with nothing in them are left out instead of showing an empty state.
  const showOffers = spinState.available || business.offers.length > 0
  const galleryImages = business.gallery.filter((image) => image.url)
  const canSpin = spinState.available && !spinState.alreadySpunToday && !spin.isPending && resultIndex === null

  // The table bound from a scanned table QR (?table=…), if it belongs to this shop.
  const boundTable = tableParam ? business.tables.find((t) => t.id === tableParam) ?? null : null

  // Service config captured into the cart so the global checkout sheet is self-sufficient.
  function serviceContext() {
    return {
      service: {
        modes: business!.service.modes,
        defaultMode: business!.service.defaultMode,
        deliveryFee: business!.service.deliveryFee,
        tables: business!.tables.map((t) => ({ id: t.id, label: t.label, capacity: t.capacity })),
        payment: business!.service.payment,
        layout: business!.service.layout,
        prepMinutes: business!.service.prepMinutes,
        pickupLater: business!.service.pickupLater,
      },
      tableId: boundTable?.id ?? null,
    }
  }

  // Closed or orders paused: the menu is a catalogue only, with no add buttons.
  const takingOrders = !business.closedUntil && !business.ordersPaused

  function handleAdd(item: Omit<CartItem, 'quantity'>, opts?: { quiet?: boolean; quantity?: number }) {
    const res = cart.add({ slug, name: business!.name }, item, opts?.quantity ?? 1, serviceContext())
    if (res === 'conflict') setConflictItem(item)
    else if (!opts?.quiet) toast.success(`${item.name} added`)
  }
  const mapsUrl =
    business.latitude != null && business.longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`
      : business.address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}`
        : null

  async function handleSpin() {
    if (!isAuthenticated) {
      navigate(ROUTES.login, { state: { from: { pathname: ROUTES.businessProfile(slug) } } })
      return
    }
    try {
      const result = await spin.mutateAsync()
      const idx = business!.offers.findIndex((o) => o.id === result.offer.id)
      setPendingReward(result.reward)
      setPendingCoins(result.coinsEarned)
      setResultIndex(idx >= 0 ? idx : 0)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  return (
    <div className="space-y-4">
      <ShopHero
        business={business}
        actions={<FavoriteButton slug={business.slug} name={business.name} isFavorite={business.isFollowing} />}
      />

      {/* Highlights — each chip only when the shop actually has it. */}
      {(spinState.available || maxOff > 0 || activeCombos.length > 0) && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {spinState.available && (
            <Badge tone="premium" className="relative gap-1 overflow-hidden">
              <Gift className="size-3" aria-hidden /> Spin & win
              <span className="pointer-events-none absolute inset-0 -translate-x-full animate-[sheen_3.2s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/50 to-transparent motion-reduce:hidden" />
            </Badge>
          )}
          {maxOff > 0 && <Badge className="offer-tag bg-offer-soft text-offer">Up to {maxOff}% off</Badge>}
          {activeCombos.length > 0 && (
            <Badge tone="success">
              {activeCombos.length} {activeCombos.length === 1 ? 'combo' : 'combos'}
            </Badge>
          )}
        </div>
      )}

      {/* Owner closed the shop for a while, or paused orders. */}
      {business.closedUntil ? (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive-soft px-3 py-2.5 text-caption text-foreground">
          <Clock className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <span>
            <b>Temporarily closed</b> until {new Date(business.closedUntil).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            {business.closedNote ? ` · ${business.closedNote}` : ''}. You can browse the menu, but orders open after that.
          </span>
        </div>
      ) : business.menuOnly ? (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-caption text-foreground">
          <span aria-hidden>📋</span>
          <span>
            <b>Menu only for now.</b> See what {business.name} has and the prices — order at the shop{business.phone ? ' or call them' : ''}. Online ordering opens soon.
          </span>
        </div>
      ) : business.ordersPaused ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2.5 text-caption text-foreground">
          <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            <b>We are not taking orders right now.</b> Have a look at the menu — please check back in a little while.
          </span>
        </div>
      ) : null}

      {/* What ordering here gets you — bill discount, stamps, coupons. */}
      <ShopPerksStrip perks={data?.perks} isAuthenticated={isAuthenticated} />

      {/* "Order more": what they pick now joins an order already placed. */}
      {(() => {
        const adding = cart.addingTo()
        return adding && adding.slug === slug ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-violet-400 bg-violet-50 px-4 py-3 text-caption dark:bg-violet-950/40">
            <span className="font-semibold text-foreground">
              Adding to your order <span className="font-mono">{adding.token}</span>. Pick items, then open the cart.
            </span>
            <button
              type="button"
              onClick={() => {
                cart.stopAddTo()
                redraw((n) => n + 1)
              }}
              className="shrink-0 font-semibold text-primary underline"
            >
              New order
            </button>
          </div>
        ) : null
      })()}

      {/* Table QR binding — the customer scanned a specific table's code. */}
      {boundTable && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-primary bg-primary/10 px-4 py-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-primary p-1 text-primary-foreground">
            <TableArt seats={boundTable.capacity} label={boundTable.label} />
          </span>
          <span className="min-w-0">
            <span className="block text-small font-semibold uppercase tracking-wide text-text-muted">You are at</span>
            <span className="block text-title font-extrabold leading-tight text-foreground">{boundTable.label}</span>
            <span className="block text-caption text-text-secondary">
              {boundTable.capacity ? `${boundTable.capacity} seats · ` : ''}Your order will be served here. You can change it in the cart.
            </span>
          </span>
        </div>
      )}

      {/* Sticky action buttons */}
      <div className="sticky top-16 z-20 -mx-4 flex gap-2 overflow-x-auto border-b border-border bg-background/95 px-4 py-2 backdrop-blur">
        {business.tableBooking && (
          <a
            href={`/b/${business.slug}/book`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-4 py-1.5 text-caption font-bold text-white shadow-md shadow-rose-500/30"
          >
            <span aria-hidden>🪑</span> Book a table
          </a>
        )}
        {business.customCakes && (
          <a
            href={`/b/${business.slug}/cake`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-600 to-fuchsia-600 px-4 py-1.5 text-caption font-bold text-white shadow-md shadow-pink-500/30"
          >
            <span aria-hidden>🎂</span> Custom cake
          </a>
        )}
        {business.phone && (
          <ActionButton icon={<Phone className="size-4" />} label="Call" href={`tel:${business.phone}`} />
        )}
        {business.whatsapp && (
          <ActionButton
            icon={<MessageCircle className="size-4" />}
            label="WhatsApp"
            href={`https://wa.me/${business.whatsapp.replace(/\D/g, '')}`}
          />
        )}
        {mapsUrl && <ActionButton icon={<Navigation className="size-4" />} label="Directions" href={mapsUrl} />}
        {spinState.available && (
          <button
            type="button"
            onClick={() => setTab('offers')}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-caption font-semibold text-primary-foreground shadow-soft"
          >
            <Sparkles className="size-4" aria-hidden /> Spin
          </button>
        )}
      </div>

      {business.customCakes && (
        <a
          href={`/b/${business.slug}/cake`}
          className="mt-3 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-pink-50 to-amber-50 p-3 ring-1 ring-pink-200 transition hover:ring-pink-400"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-2xl shadow-sm" aria-hidden>🎂</span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading font-extrabold text-pink-900">Design your own cake</span>
            <span className="block text-caption text-text-secondary">Pick a design or send a photo · flavour, size, message · see the price</span>
          </span>
          <span className="shrink-0 rounded-full bg-pink-700 px-3 py-1.5 text-caption font-bold text-white">Start</span>
        </a>
      )}

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="menu">Menu</TabsTrigger>
          {showOffers && <TabsTrigger value="offers">Offers</TabsTrigger>}
          <TabsTrigger value="reviews">Reviews</TabsTrigger>
          {galleryImages.length > 0 && <TabsTrigger value="gallery">Gallery</TabsTrigger>}
          <TabsTrigger value="info">Info</TabsTrigger>
        </TabsList>

        <TabsContent value="menu" className="mt-4 space-y-5">
          <MenuList
            menu={business.menu}
            combos={business.combos}
            businessSlug={slug}
            onAdd={takingOrders ? handleAdd : undefined}
            focusProductId={focusItem}
          />
          {/* No Offers tab to hold it, so loyalty rewards (if any) sit here. */}
          {!showOffers && isAuthenticated && <LoyaltyRewardsSection slug={slug} />}
        </TabsContent>

        <TabsContent value="offers" className="mt-4 space-y-5">
          {/* Spinner */}
          <Card className="flex flex-col items-center gap-4 bg-gradient-to-br from-primary-soft to-gold-soft text-center">
            {!spinState.available ? (
              <>
                <div className="grid size-16 place-items-center rounded-full bg-surface shadow-soft">
                  <Sparkles className="size-7 text-text-secondary" aria-hidden />
                </div>
                <p className="text-body-lg font-semibold text-foreground">No rewards right now</p>
                <p className="text-caption text-text-secondary">Check back soon — this shop hasn't set up offers yet.</p>
              </>
            ) : (
              <>
                <SpinnerWheel
                  offers={business.offers}
                  resultIndex={resultIndex}
                  spinning={pendingReward !== null}
                  onRest={() => {
                    if (pendingReward) {
                      setWonReward(pendingReward)
                      setWonCoins(pendingCoins)
                      setPendingReward(null)
                    }
                  }}
                />
                {spinState.alreadySpunToday ? (
                  <p className="text-caption font-medium text-text-secondary">{MESSAGES.errors.spinLimit}</p>
                ) : !isAuthenticated ? (
                  <Button size="lg" fullWidth leftIcon={<Lock className="size-5" />} onClick={() => void handleSpin()}>
                    {MESSAGES.cta.signInGoogle} to spin
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    fullWidth
                    isLoading={spin.isPending}
                    disabled={!canSpin}
                    leftIcon={<Sparkles className="size-5" />}
                    onClick={() => void handleSpin()}
                  >
                    {MESSAGES.cta.spinNow}
                  </Button>
                )}
              </>
            )}
          </Card>

          {business.offers.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-body-lg font-semibold text-foreground">Rewards you can win</h3>
              <div className="space-y-2">
                {business.offers.map((offer) => (
                  <Card key={offer.id} className="flex items-center gap-3" padding="md">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-premium-soft text-premium-foreground">
                      <Sparkles className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-body font-medium text-foreground">{offer.title}</p>
                      <p className="text-caption text-text-secondary">
                        {offer.typeLabel}
                        {offer.rewardValue ? ` · ${offer.rewardValue}` : ''}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {isAuthenticated && <LoyaltyRewardsSection slug={slug} />}
        </TabsContent>

        <TabsContent value="reviews" className="mt-4">
          <ReviewsSection slug={slug} />
        </TabsContent>

        <TabsContent value="gallery" className="mt-4">
          <Stagger className="grid grid-cols-3 gap-2">
            {galleryImages.map((image, i) => (
              <StaggerItem key={image.id}>
                <button
                  type="button"
                  onClick={() => setGalleryAt(i)}
                  className="block aspect-square w-full overflow-hidden rounded-xl bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label={`Open photo ${i + 1}`}
                >
                  <img
                    src={image.url!}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 hover:scale-110"
                  />
                </button>
              </StaggerItem>
            ))}
          </Stagger>
          <ImageLightbox
            open={galleryAt !== null}
            onOpenChange={(o) => !o && setGalleryAt(null)}
            images={galleryImages.map((image) => ({ url: image.url! }))}
            startIndex={galleryAt ?? 0}
            title={`${business.name} photos`}
          />
        </TabsContent>

        <TabsContent value="info" className="mt-4">
          <BusinessInfo business={business} />
        </TabsContent>
      </Tabs>

      <RewardModal
        reward={wonReward}
        coinsEarned={wonCoins}
        onClose={() => {
          setWonReward(null)
          setWonCoins(0)
        }}
      />

      <ConfirmationDialog
        open={conflictItem !== null}
        onOpenChange={(open) => !open && setConflictItem(null)}
        title="Start a new cart?"
        description={`Your cart from ${cartData?.businessName ?? 'another shop'} will be cleared — you can only order from one shop at a time.`}
        confirmLabel="Start new cart"
        onConfirm={() => {
          if (conflictItem) {
            cart.replace({ slug, name: business!.name }, conflictItem, 1, serviceContext())
            toast.success(`${conflictItem.name} added`)
          }
          setConflictItem(null)
        }}
      />
    </div>
  )
}

function ActionButton({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  return (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel="noreferrer"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-caption font-medium text-foreground shadow-soft hover:bg-surface-muted"
    >
      <span className="text-text-secondary">{icon}</span>
      {label}
    </a>
  )
}
