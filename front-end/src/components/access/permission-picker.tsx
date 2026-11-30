"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { groupPermissions, splitPermission, titleCase } from "@/lib/format"
import type { Permission } from "@/lib/types"

// Checkbox grid grouped by resource ("product.view" -> group "product").
export function PermissionPicker({
  permissions,
  selected,
  onChange,
  locked,
}: {
  permissions: Permission[]
  selected: Set<number>
  onChange: (next: Set<number>) => void
  locked?: Set<number>
}) {
  function toggle(ids: number[], on: boolean) {
    const next = new Set(selected)
    for (const id of ids) {
      if (locked?.has(id)) continue
      if (on) next.add(id)
      else next.delete(id)
    }
    onChange(next)
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {groupPermissions(permissions).map(([resource, items]) => {
        const ids = items.map((p) => p.id)
        const count = ids.filter((id) => selected.has(id) || locked?.has(id)).length
        const groupState = count === 0 ? false : count === ids.length ? true : "indeterminate"
        return (
          <div key={resource} className="rounded-lg border bg-card">
            <Label className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2 text-sm font-semibold">
              <Checkbox checked={groupState} onCheckedChange={(v) => toggle(ids, v === true)} />
              {titleCase(resource)}
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                {count}/{ids.length}
              </span>
            </Label>
            <div className="grid gap-1 p-2">
              {items.map((permission) => {
                const isLocked = locked?.has(permission.id)
                return (
                  <Label
                    key={permission.id}
                    className="flex items-start gap-2 rounded-md px-1.5 py-1.5 font-normal hover:bg-muted/50"
                    title={permission.name}
                  >
                    <Checkbox
                      className="mt-0.5"
                      disabled={isLocked}
                      checked={isLocked || selected.has(permission.id)}
                      onCheckedChange={(v) => toggle([permission.id], v === true)}
                    />
                    <span className="grid gap-0.5">
                      <span className="text-sm">{titleCase(splitPermission(permission.name).action)}</span>
                      {permission.description && (
                        <span className="text-xs text-muted-foreground">{permission.description}</span>
                      )}
                    </span>
                  </Label>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
