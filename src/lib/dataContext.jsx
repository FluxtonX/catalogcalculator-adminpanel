/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { loadAll } from './data'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [state, setState] = useState({ loading: true, data: null, loadedAt: null, error: null })

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await loadAll()
      setState({ loading: false, data, loadedAt: new Date(), error: null })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message || String(e) }))
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Patch one row in a collection after a successful write.
  const patchRow = useCallback((collection, id, patch) => {
    setState((s) => {
      if (!s.data?.[collection]) return s
      return {
        ...s,
        data: { ...s.data, [collection]: s.data[collection].map((r) => (r.id === id ? { ...r, ...patch } : r)) },
      }
    })
  }, [])

  // Derived lookups shared by several pages.
  const derived = useMemo(() => {
    const d = state.data
    if (!d) return null
    const usersById = new Map((d.users || []).map((u) => [u.id, u]))
    const reportsByUser = new Map()
    for (const r of d.reports || []) reportsByUser.set(r.user_id, (reportsByUser.get(r.user_id) || 0) + 1)
    const extractionsByUser = new Map()
    for (const e of d.extractions || []) extractionsByUser.set(e.user_id, (extractionsByUser.get(e.user_id) || 0) + 1)
    return { usersById, reportsByUser, extractionsByUser }
  }, [state.data])

  return (
    <DataContext.Provider value={{ ...state, derived, refresh, patchRow }}>{children}</DataContext.Provider>
  )
}

export const useData = () => useContext(DataContext)
