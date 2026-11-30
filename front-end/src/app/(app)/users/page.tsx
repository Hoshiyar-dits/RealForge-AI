"use client"

import { useState } from "react"
import { BadgeCheckIcon, SearchIcon, ShieldCheckIcon, UsersIcon } from "lucide-react"
import { UserAccessSheet } from "@/components/access/user-access-sheet"
import { EmptyState } from "@/components/empty-state"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useFetch } from "@/hooks/use-fetch"
import { useAuth } from "@/lib/auth"
import { formatDate, fullName, initials, titleCase } from "@/lib/format"
import type { Role, User } from "@/lib/types"

export default function UsersPage() {
  const { can, user: me } = useAuth()
  const allowed = can("user.manage")
  const { data: users } = useFetch<User[]>(allowed ? "/user" : null)
  const [search, setSearch] = useState("")
  const [managing, setManaging] = useState<User | null>(null)
  const [version, setVersion] = useState(0)

  if (!allowed) return <NoAccess />

  const term = search.trim().toLowerCase()
  const visible = users?.filter((u) => !term || fullName(u).toLowerCase().includes(term) || u.email.toLowerCase().includes(term))

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="TEAM ACCESS" title="People & roles" description="Manage who can use the product catalog and which assistant tools are available to them." />

      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full max-w-lg">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name or email…" className="border-0 bg-muted/70 pl-10 shadow-none focus-visible:bg-background" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="text-xs text-muted-foreground sm:ml-auto">{users ? `${users.length} ${users.length === 1 ? "account" : "accounts"}` : "Loading team…"}</span>
      </div>

      {!visible ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : visible.length === 0 ? (
        <EmptyState icon={UsersIcon} title="No users found" />
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead className="h-12 pl-5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">User</TableHead>
                <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Roles</TableHead>
                <TableHead className="hidden md:table-cell">Status</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
                <TableHead className="w-40 pr-5" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="py-4 pl-5">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback className="bg-primary/10 text-xs text-primary">{initials(user)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {fullName(user)}
                          {user.id === me?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <UserRoles key={version} userId={user.id} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {user.email_verified_at ? (
                      <Badge className="border-transparent bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        <BadgeCheckIcon data-icon="inline-start" /> Verified
                      </Badge>
                    ) : (
                      <Badge variant="outline">Unverified</Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(user.created_at)}</TableCell>
                  <TableCell className="pr-5 text-right">
                    <Button variant="outline" size="sm" className="bg-background" onClick={() => setManaging(user)}>
                      <ShieldCheckIcon /> Manage access
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {managing && (
        <UserAccessSheet user={managing} onClose={() => setManaging(null)} onSaved={() => setVersion((v) => v + 1)} />
      )}
    </div>
  )
}

function UserRoles({ userId }: { userId: number }) {
  const { data: roles } = useFetch<Role[]>(`/user/${userId}/roles`)
  if (!roles) return <Skeleton className="h-5 w-24" />
  if (roles.length === 0) return <span className="text-xs text-muted-foreground">No roles</span>
  return (
    <div className="flex flex-wrap gap-1">
      {roles.map((role) => (
        <Badge key={role.id} variant={role.name === "admin" ? "default" : "secondary"}>
          {titleCase(role.name)}
        </Badge>
      ))}
    </div>
  )
}
