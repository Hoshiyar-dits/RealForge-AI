"use client"

import { KeyRoundIcon, SearchIcon } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useFetch } from "@/hooks/use-fetch"
import { useAuth } from "@/lib/auth"
import { splitPermission, titleCase } from "@/lib/format"
import type { Permission } from "@/lib/types"
import { useState } from "react"

export default function PermissionsPage() {
  const { can } = useAuth()
  const allowed = can("role.manage")
  const { data: permissions } = useFetch<Permission[]>(allowed ? "/permission" : null)
  const [search, setSearch] = useState("")
  if (!allowed) return <NoAccess />

  const term = search.trim().toLowerCase()
  const visible = permissions?.filter((p) => !term || p.name.includes(term) || p.description?.toLowerCase().includes(term))
  return (
    <div className="space-y-6">
      <PageHeader title="Permissions" description="Permissions are defined by the backend seed and assigned to roles." />
      <div className="relative max-w-sm">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Filter permissions…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {!visible ? <Skeleton className="h-96 rounded-xl" /> : visible.length === 0 ? <EmptyState icon={KeyRoundIcon} title="No permissions found" /> : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow className="bg-muted/50"><TableHead>Permission</TableHead><TableHead>Resource</TableHead><TableHead className="hidden md:table-cell">Description</TableHead></TableRow></TableHeader>
            <TableBody>{visible.map((permission) => (
              <TableRow key={permission.id}>
                <TableCell><code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{permission.name}</code></TableCell>
                <TableCell><Badge variant="secondary">{titleCase(splitPermission(permission.name).resource)}</Badge></TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{permission.description || "—"}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
