"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { docTypeLabels } from "@/lib/format"
import type { DocType } from "@/lib/types"

export function DocTypeSelect({ id, value, onChange }: { id?: string; value: DocType; onChange: (value: DocType) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as DocType)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(docTypeLabels) as DocType[]).map((type) => (
          <SelectItem key={type} value={type}>
            {docTypeLabels[type]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
