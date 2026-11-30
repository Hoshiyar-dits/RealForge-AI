"use client"

import { KeyRoundIcon, ShieldCheckIcon } from "lucide-react"
import { RolePermissionsDialog } from "@/components/access/role-permissions-dialog"
import { EmptyState } from "@/components/empty-state"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { useAuth } from "@/lib/auth"
import { groupPermissions, titleCase } from "@/lib/format"
import type { Permission, Role } from "@/lib/types"
import { useState } from "react"

export default function RolesPage() {
  const { can, refresh } = useAuth()
  const allowed = can("role.manage")
  const { data: roles, reload } = useFetch<Role[]>(allowed ? "/role" : null)
  const [managing, setManaging] = useState<Role | null>(null)

  if (!allowed) return <NoAccess />

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="ACCESS CONTROL" title="Roles & permissions" description="Control what each team role can see and do. Assign roles to people from the Users page." />
      {!roles ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
        </div>
      ) : roles.length === 0 ? (
        <EmptyState icon={ShieldCheckIcon} title="No roles yet" description="Run the backend seed to create the default roles." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => (
            <Card key={role.id} className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><ShieldCheckIcon className="size-5" /></div>
                  <div>
                    <CardTitle className="flex items-center gap-2">{titleCase(role.name)}{role.status === "0" && <Badge variant="destructive">Inactive</Badge>}</CardTitle>
                    <CardDescription className="font-mono text-xs">{role.name}</CardDescription>
                  </div>
                </div>
                <CardAction><RolePermissionSummary roleId={role.id} /></CardAction>
              </CardHeader>
              <CardContent className="flex-1 space-y-3"><p className="text-sm text-muted-foreground">{role.description || "No description."}</p></CardContent>
              <CardFooter className="border-t">
                <Button variant="outline" size="sm" className="w-full" onClick={() => setManaging(role)}><KeyRoundIcon /> Manage permissions</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
      {managing && <RolePermissionsDialog role={managing} onClose={() => setManaging(null)} onSaved={() => { reload(); refresh() }} />}
    </div>
  )
}

function RolePermissionSummary({ roleId }: { roleId: number }) {
  const { data: permissions } = useFetch<Permission[]>(`/role/${roleId}/permissions`)
  if (!permissions) return <Skeleton className="h-6 w-16" />
  return <Badge variant="secondary">{groupPermissions(permissions).length} groups</Badge>
}
