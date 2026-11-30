"use client"

import { useState } from "react"
import { toast } from "sonner"
import { PermissionPicker } from "@/components/access/permission-picker"
import { FormDialog } from "@/components/form-dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { api } from "@/lib/api"
import { titleCase } from "@/lib/format"
import type { Permission, Role } from "@/lib/types"

type Props = { role: Role; onClose: () => void; onSaved: () => void }

export function RolePermissionsDialog(props: Props) {
  const { data: all } = useFetch<Permission[]>("/permission")
  const { data: assigned } = useFetch<Permission[]>(`/role/${props.role.id}/permissions`)

  // The editor mounts once both lists are loaded so its initial selection is correct.
  if (all && assigned) return <Editor {...props} all={all} assigned={assigned} />

  return (
    <FormDialog
      title={`${titleCase(props.role.name)} permissions`}
      submitLabel="Save permissions"
      onSubmit={async () => {}}
      onClose={props.onClose}
      className="sm:max-w-3xl"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-36 rounded-lg" />
        ))}
      </div>
    </FormDialog>
  )
}

function Editor({ role, all, assigned, onClose, onSaved }: Props & { all: Permission[]; assigned: Permission[] }) {
  const [initial] = useState(() => new Set(assigned.map((p) => p.id)))
  const [selected, setSelected] = useState(initial)

  async function submit() {
    await api(`/role/${role.id}/permissions`, { method: "PUT", body: { permission_ids: [...selected] } })
    toast.success("Permissions updated")
    onSaved()
  }

  return (
    <FormDialog
      title={`${titleCase(role.name)} permissions`}
      description={`${selected.size} of ${all.length} selected. Everyone with this role gets these permissions.`}
      submitLabel="Save permissions"
      onSubmit={submit}
      onClose={onClose}
      className="sm:max-w-3xl"
    >
      <div className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
        <PermissionPicker permissions={all} selected={selected} onChange={setSelected} />
      </div>
    </FormDialog>
  )
}
