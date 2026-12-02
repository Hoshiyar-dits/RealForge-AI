"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeftIcon, BotIcon, FileTextIcon, PackageIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { assistantPermissions } from "@/components/app-sidebar"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { EmptyState } from "@/components/empty-state"
import { NoAccess } from "@/components/no-access"
import { DocumentsTable } from "@/components/documents/documents-table"
import { ProductFormDialog } from "@/components/products/product-form-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { formatDate } from "@/lib/format"
import type { DocumentItem, Product } from "@/lib/types"

export function ProductDetailView() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { can } = useAuth()
  const allowed = can("product.view")
  const { data: product, error, reload } = useFetch<Product>(allowed ? `/product/${id}` : null)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deletingDocument, setDeletingDocument] = useState<DocumentItem | null>(null)

  // while a document is still being read, reload every 3 seconds to show its progress
  const reading = product?.documents.some((document) => document.ingest_status === "pending") ?? false
  useEffect(() => {
    if (!reading) return
    const timer = setInterval(reload, 3000)
    return () => clearInterval(timer)
  }, [reading, reload])

  if (!allowed) return <NoAccess />
  if (error && !product) {
    return (
      <EmptyState
        icon={PackageIcon}
        title="Product not found"
        description={error}
        action={
          <Button variant="outline" asChild>
            <Link href="/products">Back to products</Link>
          </Button>
        }
      />
    )
  }
  if (!product) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }

  const productId = product.id

  async function retryDocument(document: DocumentItem) {
    try {
      await api(`/product/${productId}/documents/${document.id}/retry`, { method: "POST" })
      toast.success("Document queued for processing")
      reload()
    } catch (retryError) {
      toast.error(getErrorMessage(retryError))
    }
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-foreground" asChild>
        <Link href="/products">
          <ArrowLeftIcon /> Back to catalog
        </Link>
      </Button>

      <section className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full border border-primary/10" />
        <div className="pointer-events-none absolute -right-1 -top-5 size-40 rounded-full border border-primary/10" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <PackageIcon className="size-6" strokeWidth={1.7} />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">Appliance model</p>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl leading-tight font-semibold tracking-[-0.04em] sm:text-3xl">{product.name}</h1>
                {product.status === "0" && <Badge variant="destructive">Inactive</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
                <Badge variant="secondary" className="font-mono">{product.model_number}</Badge>
                {product.brand && <Badge variant="secondary">{product.brand}</Badge>}
                {product.category && <Badge variant="secondary">{product.category}</Badge>}
              </div>
              {product.description && <p className="max-w-2xl pt-1 text-[13px] leading-6 text-muted-foreground">{product.description}</p>}
              <p className="pt-1 text-xs text-muted-foreground">Catalog updated {formatDate(product.updated_at)}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
            {assistantPermissions.some((permission) => can(permission)) && (
              <Button asChild>
                <Link href={`/assistant?product=${productId}`}>
                  <BotIcon /> Ask the assistant
                </Link>
              </Button>
            )}
            {can("product.update") && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <PencilIcon /> Edit
              </Button>
            )}
            {can("product.delete") && (
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeleting(true)}>
                <Trash2Icon /> Delete
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
          <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Knowledge sources</p>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <FileTextIcon className="size-5 text-primary" /> Manuals & documents
          </h2>
          <p className="mt-1 max-w-3xl text-[13px] leading-5 text-muted-foreground">
            Specifications, parts and repair information come from these files and are answered by the assistants.
            {can("product.update") && " Edit the product to add more files; existing manuals and guides are kept."}
          </p>
          </div>
          <Badge variant="outline" className="w-fit">{product.documents.length} {product.documents.length === 1 ? "document" : "documents"}</Badge>
        </div>
        {product.documents.length === 0 ? (
          <EmptyState icon={FileTextIcon} title="No documents for this model" description="Edit the product to add its manufacturer manual, service guide or repair bulletin." />
        ) : (
          <DocumentsTable documents={product.documents} canDelete={can("product.update")} onDelete={setDeletingDocument} onRetry={retryDocument} />
        )}
      </section>

      {editing && <ProductFormDialog product={product} onClose={() => setEditing(false)} onSaved={reload} />}
      {deletingDocument && (
        <ConfirmDialog
          title={`Remove ${deletingDocument.title}?`}
          description="This removes the document and its searchable passages from the assistant knowledge base."
          onConfirm={async () => {
            await api(`/product/${productId}/documents/${deletingDocument.id}`, { method: "DELETE" })
            toast.success("Document removed")
            reload()
          }}
          onClose={() => setDeletingDocument(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${product.name}?`}
          description="Its documents will be removed as well, including from the knowledge base."
          onConfirm={async () => {
            await api(`/product/${productId}`, { method: "DELETE" })
            toast.success("Product deleted")
            router.replace("/products")
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  )
}
