"use client"

import { useState } from "react"
import { FileTextIcon, FileUpIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { DocTypeSelect } from "@/components/documents/doc-type-select"
import { Field, FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useFetch } from "@/hooks/use-fetch"
import { api } from "@/lib/api"
import { formatBytes } from "@/lib/format"
import type { DocType, Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const accepted = [".pdf", ".txt", ".md", ".docx"]
const applianceCategories = ["Air Conditioner", "Refrigerator", "Washing Machine", "Fan", "Air Cooler", "LCD / LED TV", "Microwave Oven", "Dishwasher", "Water Purifier", "Other"]

export function ProductFormDialog({
  product,
  onClose,
  onSaved,
}: {
  product?: Product
  onClose: () => void
  onSaved: (product: Product) => void
}) {
  const [form, setForm] = useState({
    name: product?.name ?? "",
    model_number: product?.model_number ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "",
    description: product?.description ?? "",
    active: product ? product.status === "1" : true,
  })
  const [files, setFiles] = useState<File[]>([])
  const [docType, setDocType] = useState<DocType>("manual")
  const [dragging, setDragging] = useState(false)
  const { data: catalogProducts } = useFetch<Product[]>("/product")
  const knownCompanies = [...new Set([...(catalogProducts ?? []).map((item) => item.brand?.trim()).filter((brand): brand is string => Boolean(brand)), product?.brand].filter((brand): brand is string => Boolean(brand)))].sort((a, b) => a.localeCompare(b))
  const set = (key: "name" | "model_number" | "brand" | "category" | "description") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function pick(selected: FileList | null) {
    if (!selected) return
    const valid = Array.from(selected).filter((file) => accepted.includes(file.name.slice(file.name.lastIndexOf(".")).toLowerCase()))
    if (valid.length < selected.length) toast.error(`Only ${accepted.join(", ")} files are allowed`)
    setFiles((current) => [...current, ...valid.filter((file) => !current.some((c) => c.name === file.name))])
  }

  async function submit() {
    const { active, ...fields } = form
    const body = new FormData()
    // on edit every field is sent, so an emptied field is cleared
    for (const [key, value] of Object.entries(fields)) if (product || value.trim()) body.append(key, value.trim())
    if (product) body.append("status", active ? "1" : "0")
    files.forEach((file) => body.append("files", file))
    body.append("doc_type", docType)

    const saved = product
      ? await api<Product>(`/product/${product.id}`, { method: "PATCH", form: body })
      : await api<Product>("/product", { method: "POST", form: body })
    toast.success(product ? "Product updated" : "Product created", files.length ? { description: "Its documents are being read; see the progress on the product page." } : undefined)
    onSaved(saved)
  }

  return (
    <FormDialog
      title={product ? "Edit product" : "New product"}
      description="A product and the documents its assistants answer from."
      submitLabel={product ? "Save changes" : "Create product"}
      onSubmit={submit}
      onClose={onClose}
    >
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          pick(e.dataTransfer.files)
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-muted/30 px-6 py-8 text-center transition-colors hover:border-primary/50 hover:bg-secondary/30",
          dragging && "border-primary bg-primary/5",
        )}
      >
        <FileUpIcon className="size-6 text-primary" />
        <p className="text-sm font-medium">Drop manuals, spec sheets or repair guides</p>
        <p className="text-xs text-muted-foreground">
          {accepted.join(", ")} · up to 20 MB each · optional
          {product && product.documents.length > 0 && " · existing documents stay in place"}
        </p>
        <input type="file" multiple accept={accepted.join(",")} className="sr-only" onChange={(e) => pick(e.target.files)} />
      </label>
      {files.length > 0 && (
        <>
          <ul className="grid gap-2">
            {files.map((file) => (
              <li key={file.name} className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2">
                <FileTextIcon className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setFiles((current) => current.filter((f) => f !== file))}
                >
                  <XIcon />
                </Button>
              </li>
            ))}
          </ul>
          <Field label="Document type" htmlFor="doc_type" hint="Scanned PDFs are read page by page with OCR and can take a few minutes.">
            <DocTypeSelect id="doc_type" value={docType} onChange={setDocType} />
          </Field>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name">
          <Input id="name" required value={form.name} onChange={set("name")} placeholder="Front-load washer" />
        </Field>
        <Field label="Model number" htmlFor="model_number">
          <Input id="model_number" required value={form.model_number} onChange={set("model_number")} placeholder="WM-100" className="font-mono" />
        </Field>
        <Field label="Manufacturer / company" htmlFor="brand">
          <Input id="brand" list="manufacturer-options" required value={form.brand} onChange={set("brand")} placeholder="LG, Samsung, Whirlpool…" />
          <datalist id="manufacturer-options">{knownCompanies.map((company) => <option key={company} value={company} />)}</datalist>
        </Field>
        <Field label="Category" htmlFor="category">
          <Input id="category" list="appliance-category-options" value={form.category} onChange={set("category")} placeholder="Washing Machine" />
          <datalist id="appliance-category-options">{applianceCategories.map((category) => <option key={category} value={category} />)}</datalist>
        </Field>
      </div>
        <Field label="Description" htmlFor="description">
        <Textarea id="description" rows={3} value={form.description} onChange={set("description")} placeholder="What is this product?" />
      </Field>
      {product && (
        <Label className="flex items-center gap-2 font-normal">
          <Checkbox checked={form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v === true }))} />
          Active
        </Label>
      )}
    </FormDialog>
  )
}
