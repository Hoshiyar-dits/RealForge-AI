import { Suspense } from "react"
import { ProductDetailView } from "./product-detail-view"

export default function ProductDetailPage() {
  return (
    <Suspense>
      <ProductDetailView />
    </Suspense>
  )
}
