import type { DocType, IngestStatus, Permission, User } from "@/lib/types"

export function fullName(user: Pick<User, "first_name" | "last_name" | "email">) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ")
  return name || user.email
}

export function initials(user: Pick<User, "first_name" | "last_name" | "email">) {
  const letters = [user.first_name, user.last_name].filter(Boolean).map((part) => part![0])
  return (letters.length ? letters.join("") : user.email.slice(0, 2)).toUpperCase()
}

export function formatDate(value: string | null) {
  if (!value) return "—"
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

export function formatBytes(bytes: number | null) {
  if (bytes === null) return "—"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const docTypeLabels: Record<DocType, string> = {
  manual: "Manual",
  repair_guide: "Repair guide",
  specification: "Specification",
  other: "Other",
}

export const ingestStatusLabels: Record<IngestStatus, string> = {
  pending: "Pending",
  failed: "Failed",
  ingested: "Ingested",
}

export function titleCase(value: string) {
  return value.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

// "product.view" -> { resource: "product", action: "view" }
export function splitPermission(name: string) {
  const [resource, action = ""] = name.split(".")
  return { resource, action }
}

export function groupPermissions(permissions: Permission[]) {
  const groups = new Map<string, Permission[]>()
  for (const permission of permissions) {
    const { resource } = splitPermission(permission.name)
    groups.set(resource, [...(groups.get(resource) ?? []), permission])
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
}

// Repair steps are stored as free text; show each non-empty line as a step.
export function toSteps(text: string | null) {
  return (text ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim())
    .filter(Boolean)
}
