"use client"

import { useCallback, useEffect, useState } from "react"
import { api, getErrorMessage } from "@/lib/api"

type FetchState<T> = { key: string | null; data: T | null; error: string | null }

// Loads `path` on mount, whenever it changes, and on reload(). Pass null to skip.
// Previous data stays visible while a reload is in flight.
export function useFetch<T>(path: string | null) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<FetchState<T>>({ key: null, data: null, error: null })
  const key = path === null ? null : `${path}#${version}`

  useEffect(() => {
    if (path === null || key === null) return
    let cancelled = false
    api<T>(path)
      .then((data) => {
        if (!cancelled) setState({ key, data, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState((s) => ({ key, data: s.data, error: getErrorMessage(error) }))
      })
    return () => {
      cancelled = true
    }
  }, [path, key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return { data: state.data, error: state.error, loading: key !== null && state.key !== key, reload }
}
