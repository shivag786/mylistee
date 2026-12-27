/**
 * TanStack Query hooks for the product catalogue (Phase 7.2). Server state lives
 * here; mutations invalidate the product + menu-section lists.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productService } from '../services/productService'
import { toast } from '@/utils/toast'
import type { Product, ProductCategory, ProductFormValues, ProductToggleField } from '../productTypes'

export const productKeys = {
  products: ['owner', 'products'] as const,
  categories: ['owner', 'product-categories'] as const,
}

export function useProducts() {
  return useQuery<Product[]>({
    queryKey: productKeys.products,
    queryFn: () => productService.list(),
  })
}

export function useProductCategories() {
  return useQuery<ProductCategory[]>({
    queryKey: productKeys.categories,
    queryFn: () => productService.categories(),
  })
}

export function useProductActions() {
  const qc = useQueryClient()
  // Return the promise so the mutation stays pending until the lists are
  // refetched, and force an active refetch so the UI always reflects the change
  // (not just the second time round).
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: productKeys.products, refetchType: 'active' }),
      qc.invalidateQueries({ queryKey: productKeys.categories, refetchType: 'active' }),
    ])

  return {
    create: useMutation({
      mutationFn: (values: ProductFormValues) => productService.create(values),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; values: Partial<ProductFormValues> }) =>
        productService.update(v.id, v.values),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => productService.remove(id),
      onSuccess: done,
    }),
    toggle: useMutation({
      mutationFn: (v: { id: string; field: ProductToggleField; value: boolean }) =>
        productService.toggle(v.id, v.field, v.value),
      onSuccess: done,
    }),
    reorder: useMutation({
      mutationFn: (order: string[]) => productService.reorder(order),
      onSuccess: done,
    }),
    addImage: useMutation({
      mutationFn: (v: { id: string; image: File }) => productService.addImage(v.id, v.image),
      onSuccess: done,
    }),
    removeImage: useMutation({
      mutationFn: (v: { id: string; imageId: string }) => productService.removeImage(v.id, v.imageId),
      onSuccess: done,
    }),
  }
}

/** Add, rename, order and delete the menu's categories. */
export function useProductCategoryActions() {
  const qc = useQueryClient()
  // An item shows its category's name, so both lists are read again.
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: productKeys.categories }),
      qc.invalidateQueries({ queryKey: productKeys.products }),
    ])
  return {
    create: useMutation({ mutationFn: (name: string) => productService.createCategory(name), onSuccess: done }),
    rename: useMutation({
      mutationFn: (v: { id: string; name: string }) => productService.updateCategory(v.id, v.name),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: string) => productService.removeCategory(id), onSuccess: done }),
    reorder: useMutation({ mutationFn: (order: string[]) => productService.reorderCategories(order), onSuccess: done }),
  }
}

/** Star or unstar a dish for the counter (POS favourites), right away on screen. */
export function usePosFavourite() {
  const qc = useQueryClient()
  return (product: { id: string; name: string }, on: boolean) => {
    // Show it at once; the server confirms.
    qc.setQueriesData<{ id: string; posFavourite?: boolean }[]>({ queryKey: productKeys.products }, (list) =>
      Array.isArray(list) ? list.map((p) => (p.id === product.id ? { ...p, posFavourite: on } : p)) : list,
    )
    productService
      .toggle(product.id, 'pos_favourite', on)
      .catch(() => toast.error(`Could not update ${product.name}. Try again.`))
      .finally(() => void qc.invalidateQueries({ queryKey: productKeys.products }))
  }
}
