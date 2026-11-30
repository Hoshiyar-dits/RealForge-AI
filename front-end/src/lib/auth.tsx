"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { api, tokenStore } from "@/lib/api"
import type { User, UserAccess } from "@/lib/types"

type AuthContextValue = {
  user: User | null
  access: UserAccess | null
  loading: boolean
  signIn: (token: string) => Promise<void>
  signOut: () => void
  refresh: () => Promise<void>
  can: (...permissions: string[]) => boolean
  hasRole: (role: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [access, setAccess] = useState<UserAccess | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null)
      setAccess(null)
      setLoading(false)
      return
    }
    try {
      const [me, myAccess] = await Promise.all([api<User>("/user/me"), api<UserAccess>("/user/me/access")])
      setUser(me)
      setAccess(myAccess)
    } catch {
      tokenStore.clear()
      setUser(null)
      setAccess(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial session restore from localStorage
    refresh()
  }, [refresh])

  const signIn = useCallback(
    async (token: string) => {
      tokenStore.set(token)
      setLoading(true)
      await refresh()
    },
    [refresh],
  )

  const signOut = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setAccess(null)
    router.replace("/login")
  }, [router])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      access,
      loading,
      signIn,
      signOut,
      refresh,
      can: (...permissions) => !!access && permissions.every((p) => access.permissions.includes(p)),
      hasRole: (role) => !!access?.roles.includes(role),
    }),
    [user, access, loading, signIn, signOut, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside AuthProvider")
  return context
}
