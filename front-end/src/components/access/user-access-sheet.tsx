"use client"

import { useState } from "react"
import { Loader2Icon, ShieldCheckIcon } from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { fullName, initials, titleCase } from "@/lib/format"
import type { Role, User, UserAccess } from "@/lib/types"

type Props = { user: User; onClose: () => void; onSaved: () => void }

export function UserAccessSheet(props: Props) {
  const { can } = useAuth()
  const { data: roles } = useFetch<Role[]>(can("role.manage") ? "/role" : null)
  const { data: userRoles, reload: reloadRoles } = useFetch<Role[]>(`/user/${props.user.id}/roles`)
  const { data: access, reload: reloadAccess } = useFetch<UserAccess>(`/user/${props.user.id}/access`)
  const ready = !!userRoles && !!access && (roles !== null || !can("role.manage"))
  return (
    <Sheet open onOpenChange={(open) => !open && props.onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-2xl">
        <SheetHeader className="border-b">
          <div className="flex items-center gap-3"><Avatar className="size-11"><AvatarFallback className="bg-primary/10 text-primary">{initials(props.user)}</AvatarFallback></Avatar><div><SheetTitle>{fullName(props.user)}</SheetTitle><SheetDescription>{props.user.email}</SheetDescription></div></div>
        </SheetHeader>
        {ready ? <Editor {...props} roles={roles ?? []} userRoles={userRoles} access={access} canManageRoles={can("role.manage")} onApplied={() => { reloadRoles(); reloadAccess() }} /> : <div className="space-y-4 p-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>}
      </SheetContent>
    </Sheet>
  )
}

function Editor({ user, roles, userRoles, access, canManageRoles, onClose, onSaved, onApplied }: Props & { roles: Role[]; userRoles: Role[]; access: UserAccess; canManageRoles: boolean; onApplied: () => void }) {
  const { user: me, refresh } = useAuth()
  const isMe = me?.id === user.id
  const [selected, setSelected] = useState(() => new Set(userRoles.map((role) => role.id)))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      if (isMe) throw new Error("You cannot change your own roles")
      await api(`/user/${user.id}/roles`, { method: "PUT", body: { role_ids: [...selected] } })
      toast.success("Roles updated")
      onApplied()
      onSaved()
      refresh()
    } catch (error) { toast.error(getErrorMessage(error)) }
    finally { setSaving(false) }
  }

  const dirty = selected.size !== userRoles.length || userRoles.some((role) => !selected.has(role.id))
  return (
    <>
      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        <section className="rounded-lg border bg-muted/40 p-4">
          <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Effective permissions</p>
          <div className="flex flex-wrap gap-1">{access.permissions.length ? access.permissions.map((permission) => <Badge key={permission} variant="outline" className="bg-background font-mono">{permission}</Badge>) : <span className="text-sm text-muted-foreground">This user has no permissions.</span>}</div>
        </section>
        <section className="space-y-3">
          <div><h3 className="font-semibold">Roles</h3><p className="text-sm text-muted-foreground">{isMe ? "You cannot change your own roles." : canManageRoles ? "Permissions are inherited from assigned roles." : "Role assignments are read-only for your account."}</p></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(canManageRoles ? roles : userRoles).map((role) => (
              <Label key={role.id} className="flex items-start gap-3 rounded-lg border p-3 font-normal transition-colors has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
                <Checkbox className="mt-0.5" disabled={!canManageRoles || isMe} checked={selected.has(role.id)} onCheckedChange={(value) => { const next = new Set(selected); if (value === true) next.add(role.id); else next.delete(role.id); setSelected(next) }} />
                <span className="grid gap-0.5"><span className="flex items-center gap-2 font-medium"><ShieldCheckIcon className="size-4 text-primary" />{titleCase(role.name)}{role.status === "0" && <Badge variant="destructive">Inactive</Badge>}</span>{role.description && <span className="text-xs text-muted-foreground">{role.description}</span>}</span>
              </Label>
            ))}
            {!canManageRoles && userRoles.length === 0 && <p className="text-sm text-muted-foreground">No roles assigned.</p>}
          </div>
        </section>
      </div>
      <SheetFooter className="flex-row justify-end border-t">
        <Button variant="outline" onClick={onClose} disabled={saving}>Close</Button>
        {canManageRoles && <Button onClick={save} disabled={saving || isMe || !dirty}>{saving && <Loader2Icon className="animate-spin" />}Save roles</Button>}
      </SheetFooter>
    </>
  )
}
