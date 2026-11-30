"use client"

import { useDeferredValue, useState } from "react"
import Link from "next/link"
import { BotIcon, ChevronRightIcon, PackageIcon, SearchIcon, UsersIcon } from "lucide-react"
import { assistantPermissions } from "@/components/app-sidebar"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetch } from "@/hooks/use-fetch"
import { withQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { formatDate } from "@/lib/format"
import type { Product, User } from "@/lib/types"

export default function DashboardPage() {
  const { user, hasRole, can } = useAuth()
  const name = user?.first_name || "there"

  if (hasRole("admin")) return <AdminDashboard name={name} />
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={can("assistant.technician") ? "TECHNICIAN WORKSPACE" : "SERVICE WORKSPACE"}
        title={`Welcome, ${name}`}
        description="Look up a model, then use its manuals to find clear, product-specific guidance."
        actions={
          assistantPermissions.some((permission) => can(permission)) && (
            <Button asChild>
              <Link href="/assistant">
                <BotIcon /> Ask the assistant
              </Link>
            </Button>
          )
        }
      />
      <ProductLookup />
    </div>
  )
}

function AdminDashboard({ name }: { name: string }) {
  const { data: products } = useFetch<Product[]>("/product")
  const { data: users } = useFetch<User[]>("/user")

  const stats = [
    { label: "Products", value: products?.length, href: "/products" },
    { label: "Users", value: users?.length, href: "/users" },
  ]

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="AGENCY OVERVIEW" title={`Welcome back, ${name}`} description="A quick view of your product library and team workspace." />

      <section className="relative overflow-hidden rounded-2xl bg-sidebar px-6 py-7 text-sidebar-foreground shadow-sm sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-12 -top-20 size-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-1 -top-8 size-48 rounded-full border border-white/10" />
        <div className="relative max-w-xl space-y-4">
          <Badge className="border-white/10 bg-white/10 text-white hover:bg-white/10">Service knowledge base</Badge>
          <h2 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">Your team’s repair knowledge, in one place.</h2>
          <p className="text-sm leading-6 text-sidebar-foreground/70">Keep appliance models and their manuals organized so every technician can find the right information.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"><Link href="/products"><PackageIcon /> Browse products</Link></Button>
            <Button asChild variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"><Link href="/users"><UsersIcon /> Manage team</Link></Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="group">
            <Card className="h-full transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
              <CardContent className="flex items-center gap-4 py-2">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  {stat.label === "Products" ? <PackageIcon className="size-5" /> : <UsersIcon className="size-5" />}
                </div>
                <div>
                <p className="text-[13px] font-medium text-muted-foreground">{stat.label}</p>
                {stat.value === undefined ? (
                  <Skeleton className="mt-1 h-8 w-12" />
                ) : (
                  <p className="mt-0.5 text-3xl font-semibold tracking-tight tabular-nums">{stat.value}</p>
                )}
                </div>
                <ChevronRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="gap-0">
        <CardHeader className="border-b pb-4">
          <div>
            <CardTitle className="text-lg tracking-tight">Recently added</CardTitle>
            <CardDescription className="mt-1">The latest models in your catalog.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild><Link href="/products">View catalog <ChevronRightIcon /></Link></Button>
        </CardHeader>
        <CardContent className="pt-2">
          <ProductList products={products?.slice(0, 5)} />
        </CardContent>
      </Card>
    </div>
  )
}

function ProductLookup() {
  const [search, setSearch] = useState("")
  const deferredSearch = useDeferredValue(search.trim())
  const { data: products } = useFetch<Product[]>(withQuery("/product", { search: deferredSearch }))

  return (
    <Card className="gap-0 shadow-sm">
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-base"><SearchIcon className="size-4 text-primary" /> Find an appliance</CardTitle>
        <CardDescription>Search by model, product name or brand.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search by model number or product name"
            className="h-11 border-0 bg-muted/70 pl-10 shadow-none focus-visible:bg-background"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <ProductList products={products} />
      </CardContent>
    </Card>
  )
}

function ProductList({ products }: { products?: Product[] | null }) {
  if (!products) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    )
  }
  if (products.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">No products found.</p>

  return (
    <ul className="divide-y rounded-xl border bg-card">
      {products.map((product) => (
        <li key={product.id}>
          <Link href={`/products/${product.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 sm:px-5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><PackageIcon className="size-4" /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{product.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {product.model_number}
                {product.brand && ` · ${product.brand}`}
              </p>
            </div>
            <span className="hidden text-xs text-muted-foreground sm:block">{formatDate(product.created_at)}</span>
            <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
