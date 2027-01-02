import { useEffect, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Clock, MapPin } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/feedback/Skeleton'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { ImageLightbox } from '@/components/media/ImageLightbox'
import type { ServiceType } from '@/features/orders/serviceTypes'
import { cart, useCart, type CartItem } from '@/features/orders/cartStore'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { usePublicBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { MoreShops } from '@/features/businesses/components/MoreShops'
import { CakeInvite } from '@/features/businesses/components/CakeInvite'
import { ShopCartPanel } from '@/features/orders/ShopCartPanel'
import { MenuList } from '@/features/businesses/components/MenuList'
import { BusinessInfo } from '@/features/businesses/components/BusinessInfo'
import { ReviewsSection } from '@/features/businesses/components/ReviewsSection'
import { FavoriteButton } from '@/features/businesses/components/FavoriteButton'
import { festivalOf } from '@/features/businesses/festivals'
import { ShopContact } from '@/features/businesses/components/ShopContact'
import { ShopFront } from '@/features/businesses/components/ShopFront'
import { ShopHero } from '@/features/businesses/components/ShopHero'
import { GameWindow } from '@/features/games/components/GameWindow'
import { LootCard } from '@/features/loot/components/LootCard'
import { useShopSeo } from '@/features/seo/useShopSeo'
import { SpinSection } from '@/features/spinner/components/SpinSection'
import { LoyaltyRewardsSection } from '@/features/wallet/components/LoyaltyRewardsSection'
import { MESSAGES } from '@/constants/messages'
import { usePageTitle } from '@/hooks/usePageTitle'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { shopPreview } from '@/features/store/shopPreview'
import { storeScope } from '@/features/store/storeScope'
import { TableArt } from '@/features/orders/TableArt'

export function BusinessProfilePage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  // The dish to scroll to: from the link, or from an offer tapped by the cart (CartOffers).
  const linkedItem = searchParams.get('item') ?? undefined
  const [focusItem, setFocusItem] = useState(linkedItem)
  const offerTapped = (useLocation().state as { offerTapped?: number } | null)?.offerTapped
  const tableParam = searchParams.get('table') ?? null
  const { isAuthenticated } = useAuth()
  const { data, isLoading, isError, refetch } = usePublicBusiness(slug)

  usePageTitle(data?.business?.name)
  useShopSeo(data?.seo)

  const [tab, setTab] = useState('menu')
  const [conflictItem, setConflictItem] = useState<Omit<CartItem, 'quantity'> | null>(null)
  const cartData = useCart()
  // Re-draw after leaving "Order more" (the cart may still be empty).
  const [, redraw] = useState(0)
  const [galleryAt, setGalleryAt] = useState<number | null>(null)

  const business = data?.business
  const spinState = data?.spin

  // The owner's preview opens at the menu: that is where on and off differ.
  const previewReady = Boolean(shopPreview && data)
  useEffect(() => {
    if (previewReady) document.getElementById('shop-tabs')?.scrollIntoView()
  }, [previewReady])

  useEffect(() => {
    if (!offerTapped) return
    setTab('menu')
    // Cleared first, so tapping the same offer again scrolls again.
    setFocusItem(undefined)
    if (!linkedItem) document.getElementById('shop-tabs')?.scrollIntoView({ behavior: 'smooth' })
    const id = requestAnimationFrame(() => setFocusItem(linkedItem))
    return () => cancelAnimationFrame(id)
  }, [offerTapped, linkedItem])

  // Every shop visit — from listee.org or the shop's own link — is the same:
  // the app wears this shop (header, Menu tab) until the customer moves on.
  useEffect(() => {
    if (business)
      storeScope.enter({
        slug: business.slug,
        name: business.name,
        logoUrl: business.logoUrl,
        tableId: tableParam,
      })
  }, [business, tableParam])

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

  const festival = data.gameZone ? festivalOf(data.festival) : null
  const galleryImages = business.gallery.filter((image) => image.url)

  // The table bound from a scanned table QR (?table=…), if it belongs to this shop.
  // Where only table orders are open, the Menu tab (no ?table=) keeps the scanned one.
  const onlineOff = Boolean(business.ordersPaused)
  const scope = storeScope.get()
  const scannedId = tableParam ?? (onlineOff && scope?.slug === slug ? scope.tableId : null)
  const boundTable = scannedId ? (business.tables.find((t) => t.id === scannedId) ?? null) : null
  const tableOff = Boolean(business.tableOrdersPaused ?? business.ordersPaused)
  // Online orders off: the scanned table is the only way to be served.
  const tableOnly = boundTable !== null && onlineOff

  // Service config captured into the cart so the global checkout sheet is self-sufficient.
  function serviceContext() {
    return {
      service: {
        modes: tableOnly ? (['dine_in'] satisfies ServiceType[]) : business!.service.modes,
        defaultMode: tableOnly ? 'dine_in' : business!.service.defaultMode,
        deliveryFee: business!.service.deliveryFee,
        tables: (tableOnly ? [boundTable!] : business!.tables).map((t) => ({
          id: t.id,
          label: t.label,
          capacity: t.capacity,
        })),
        payment: business!.service.payment,
        layout: business!.service.layout,
        prepMinutes: business!.service.prepMinutes,
        pickupLater: business!.service.pickupLater,
      },
      tableId: boundTable?.id ?? null,
    }
  }

  // Closed, or this kind of order is off: the menu is a catalogue only, with no
  // add buttons. "Order more" on an order already placed still works.
  const addingMore = cart.addingTo()?.slug === slug && !(onlineOff && tableOff)
  const takingOrders =
    !business.closedUntil &&
    (addingMore ||
      (boundTable
        ? !tableOff && (!onlineOff || business.service.modes.includes('dine_in'))
        : !onlineOff))

  function handleAdd(
    item: Omit<CartItem, 'quantity'>,
    opts?: { quiet?: boolean; quantity?: number },
  ) {
    const res = cart.add(
      { slug, name: business!.name },
      item,
      opts?.quantity ?? 1,
      serviceContext(),
    )
    if (res === 'conflict') setConflictItem(item)
    else if (!opts?.quiet) toast.success(`${item.name} added`)
  }

  function show(part: 'menu' | 'reviews') {
    setTab(part)
    document.getElementById('shop-tabs')?.scrollIntoView({ behavior: 'smooth' })
  }
  const showReviews = () => show('reviews')
  const showMenu = () => show('menu')

  // A laptop shows the cart beside the menu; without ordering the page is one narrow column.
  return (
    <>
      {data.gameZone && (
        <ShopFront
          business={business}
          festival={festival}
          onReviews={showReviews}
          favourite={
            <FavoriteButton
              onBoard
              slug={business.slug}
              name={business.name}
              isFavorite={business.isFollowing}
            />
          }
        >
          <GameWindow
            business={business}
            spin={spinState}
            games={data.games ?? []}
            festival={festival}
            tableId={tableParam}
            onMenu={showMenu}
          />
        </ShopFront>
      )}
      <div className={cn('flex items-start gap-7', !takingOrders && 'mx-auto max-w-3xl')}>
        <div className="min-w-0 flex-1 space-y-5">
          {!data.gameZone && (
            <ShopHero
              business={business}
              onReviews={showReviews}
              actions={
                <FavoriteButton
                  slug={business.slug}
                  name={business.name}
                  isFavorite={business.isFollowing}
                />
              }
            >
              <SpinSection business={business} spin={spinState} tableId={tableParam} />
            </ShopHero>
          )}
          {data.loot && <LootCard slug={business.slug} language={data.loot.language} onMenu={showMenu} />}

          {/* Owner closed the shop for a while, or paused orders. */}
          {business.closedUntil ? (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive-soft px-3 py-2.5 text-caption text-foreground">
              <Clock className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <span>
                <b>Temporarily closed</b> until{' '}
                {new Date(business.closedUntil).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {business.closedNote ? ` · ${business.closedNote}` : ''}. You can browse the menu,
                but orders open after that.
              </span>
            </div>
          ) : business.menuOnly ? (
            <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-caption text-foreground">
              <span aria-hidden>📋</span>
              <span>
                <b>Menu only.</b> See what {business.name} has and the prices, then order at the
                shop{business.phone ? ' or call them' : ''}.
              </span>
            </div>
          ) : !takingOrders ? (
            <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2.5 text-caption text-foreground">
              <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>
                {boundTable ? (
                  <>
                    <b>Ordering from the table QR is off right now.</b> Have a look at the menu and
                    order with the staff.
                  </>
                ) : onlineOff && !tableOff && business.tables.length > 0 ? (
                  <>
                    <b>Online ordering is off.</b> At the shop? Scan the QR on your table to order.
                  </>
                ) : (
                  <>
                    <b>We are not taking orders right now.</b> Have a look at the menu — please
                    check back in a little while.
                  </>
                )}
              </span>
            </div>
          ) : null}

          {/* "Order more": what they pick now joins an order already placed. */}
          {(() => {
            const adding = cart.addingTo()
            return adding && adding.slug === slug ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-violet-400 bg-violet-50 px-4 py-3 text-caption dark:bg-violet-950/40">
                <span className="font-semibold text-foreground">
                  Adding to your order <span className="font-mono">{adding.token}</span>. Pick
                  items, then open the cart.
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
                <span className="block text-small font-semibold uppercase tracking-wide text-text-muted">
                  You are at
                </span>
                <span className="block text-title font-extrabold leading-tight text-foreground">
                  {boundTable.label}
                </span>
                <span className="block text-caption text-text-secondary">
                  {boundTable.capacity ? `${boundTable.capacity} seats` : ''}
                  {boundTable.capacity && takingOrders ? ' · ' : ''}
                  {takingOrders
                    ? `Your order will be served here.${tableOnly ? '' : ' You can change it in the cart.'}`
                    : ''}
                </span>
              </span>
            </div>
          )}

          {business.customCakes && <CakeInvite slug={business.slug} />}

          {/* Tabs */}
          <Tabs id="shop-tabs" value={tab} onValueChange={setTab} className="scroll-mt-20">
            <TabsList className="w-full justify-start overflow-x-auto [scrollbar-width:none]">
              <TabsTrigger value="menu">Menu</TabsTrigger>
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
                customCakes={business.customCakes}
              />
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

          {/* Under the shop front the way to reach the shop comes last. */}
          {data.gameZone && (
            <section aria-label="Reach the shop" className="space-y-3">
              <ShopContact business={business} />
            </section>
          )}

          {/* Not for someone at a table here, nor in the owner's preview. */}
          {data.seo && !boundTable && !shopPreview && (
            <MoreShops city={business.city} shops={data.seo.moreShops} />
          )}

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
        {takingOrders && <ShopCartPanel slug={slug} />}
      </div>
    </>
  )
}
