"use client"

import { useDeferredValue, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ChevronRightIcon, MoreHorizontalIcon, PackageIcon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { EmptyState } from "@/components/empty-state"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { ProductFormDialog } from "@/components/products/product-form-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { api, withQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import type { Product } from "@/lib/types"

export function ProductsView() {
  const { can } = useAuth()
  const [search, setSearch] = useState(useSearchParams().get("q") ?? "")
  const deferredSearch = useDeferredValue(search.trim())
  const allowed = can("product.view")
  const { data: products, loading, reload } = useFetch<Product[]>(allowed ? withQuery("/product", { search: deferredSearch }) : null)
  const [editing, setEditing] = useState<Product | "new" | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)

  if (!allowed) return <NoAccess />

  const canEdit = can("product.update") || can("product.delete")

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="EQUIPMENT LIBRARY"
        title="Products"
        description="Models, manuals and repair references used by your service team."
        actions={
          can("product.create") && (
            <Button onClick={() => setEditing("new")}>
              <PlusIcon /> New product
            </Button>
          )
        }
      />

      <Card className="gap-0 shadow-none">
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
          <div className="relative w-full max-w-lg">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, model number or brand…"
              className="h-11 border-0 bg-muted/70 pl-10 shadow-none focus-visible:bg-background"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="text-xs text-muted-foreground sm:ml-auto">{products ? `${products.length} ${products.length === 1 ? "model" : "models"}` : "Loading catalog…"}</span>
        </CardContent>
      </Card>

      {loading && !products ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : !products?.length ? (
        <EmptyState
          icon={PackageIcon}
          title={search ? "No products match your search" : "No products yet"}
          description={search ? "Try a different model number or name." : "Products you add will show up here."}
          action={
            !search && can("product.create") && (
              <Button onClick={() => setEditing("new")}>
                <PlusIcon /> Add the first product
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="group relative gap-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader className="flex-row items-start justify-between gap-3 pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <PackageIcon className="size-5" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0">
                    <Link href={`/products/${product.id}`} className="block truncate font-semibold after:absolute after:inset-0">
                      {product.name}
                    </Link>
                    <p className="mt-1 truncate font-mono text-[11px] font-medium tracking-wide text-muted-foreground">{product.model_number}</p>
                  </div>
                </div>
                {canEdit && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="relative z-10 -mt-1 -mr-2" aria-label="Product actions">
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {can("product.update") && (
                        <DropdownMenuItem onClick={() => setEditing(product)}>
                          <PencilIcon /> Edit
                        </DropdownMenuItem>
                      )}
                      {can("product.delete") && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(product)}>
                            <Trash2Icon /> Delete
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 pt-1">
                <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">
                  {product.description || "No description yet."}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {product.brand && <Badge variant="secondary">{product.brand}</Badge>}
                  {product.category && <Badge variant="outline">{product.category}</Badge>}
                  {product.status === "0" && <Badge variant="destructive">Inactive</Badge>}
                </div>
                <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                  <span>{product.brand || "Unbranded"}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-primary">View model <ChevronRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <ProductFormDialog
          product={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          description="Its documents will be removed as well, including from the knowledge base."
          onConfirm={async () => {
            await api(`/product/${deleting.id}`, { method: "DELETE" })
            toast.success("Product deleted")
            reload()
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
