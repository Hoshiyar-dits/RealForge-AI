import { Suspense } from "react"
import { AssistantView } from "./assistant-view"

export default function AssistantPage() {
  return (
    <Suspense>
      <AssistantView />
    </Suspense>
  )
}
