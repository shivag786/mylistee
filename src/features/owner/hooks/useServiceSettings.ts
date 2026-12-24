/**
 * TanStack Query hooks for owner service settings + dining tables (Phase 7.6).
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  serviceSettingsService,
  type OwnerTable,
  type ServiceSettings,
  type ServiceSettingsInput,
  type TableArea,
  type TableAreaInput,
  type TableInput,
} from '../services/serviceSettingsService'

const settingsKey = ['owner', 'service-settings'] as const
const tablesKey = ['owner', 'tables'] as const
const areasKey = ['owner', 'table-areas'] as const

/** Tables, their places and the booking floor plan all show the same thing. */
function refreshTables(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: tablesKey })
  void qc.invalidateQueries({ queryKey: areasKey })
  void qc.invalidateQueries({ queryKey: ['owner', 'booking-floor'] })
}

export function useServiceSettings() {
  return useQuery<ServiceSettings>({
    queryKey: settingsKey,
    queryFn: () => serviceSettingsService.getSettings(),
  })
}

export function useUpdateServiceSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ServiceSettingsInput) => serviceSettingsService.updateSettings(input),
    onSuccess: (settings) => qc.setQueryData<ServiceSettings>(settingsKey, settings),
  })
}

export function useTables() {
  return useQuery<OwnerTable[]>({
    queryKey: tablesKey,
    queryFn: () => serviceSettingsService.listTables(),
  })
}

export function useCreateTable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: TableInput) => serviceSettingsService.createTable(input),
    onSuccess: () => refreshTables(qc),
  })
}

export function useUpdateTable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TableInput }) =>
      serviceSettingsService.updateTable(id, input),
    onSuccess: () => refreshTables(qc),
  })
}

export function useDeleteTable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => serviceSettingsService.deleteTable(id),
    onSuccess: () => refreshTables(qc),
  })
}

/** The shop's places (Cafe, Rooftop…). */
export function useTableAreas() {
  return useQuery<TableArea[]>({
    queryKey: areasKey,
    queryFn: () => serviceSettingsService.listAreas(),
  })
}

export function useCreateTableArea() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: TableAreaInput) => serviceSettingsService.createArea(input),
    onSuccess: (area) => {
      // Known at once, so the table saved with it lands in the right group.
      qc.setQueryData<TableArea[]>(areasKey, (all) =>
        all && !all.some((a) => a.id === area.id) ? [...all, { ...area, tables: 0 }] : all,
      )
      refreshTables(qc)
    },
  })
}

export function useDeleteTableArea() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => serviceSettingsService.deleteArea(id),
    onSuccess: () => refreshTables(qc),
  })
}
