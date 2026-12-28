import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

export function useHistoryState<T>(key: string, initial: T): [T, (value: T) => void] {
  const location = useLocation()
  const navigate = useNavigate()
  const state = location.state as Record<string, unknown> | null
  const [value, setValue] = useState<T>(() => (state?.[key] as T | undefined) ?? initial)

  const update = (next: T) => {
    setValue(next)
    void navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace: true, state: { ...state, [key]: next } },
    )
  }
  return [value, update]
}
