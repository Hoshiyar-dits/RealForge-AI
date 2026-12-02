"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { BotIcon, ChevronRightIcon, FileTextIcon, InfoIcon, Loader2Icon, RotateCcwIcon, SendIcon, UserIcon } from "lucide-react"
import { toast } from "sonner"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useFetch } from "@/hooks/use-fetch"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import type { AskResponse, ChatSource, Product } from "@/lib/types"
import { cn } from "@/lib/utils"

type Agent = {
  key: "product" | "technician" | "admin"
  label: string
  permission: string
  description: string
  suggestions: string[]
}

// Ordered from least to most access; the most capable one the user may use is the default.
export const agents: Agent[] = [
  {
    key: "product",
    label: "Product assistant",
    permission: "assistant.product",
    description: "Ask about our products, their features and specifications.",
    suggestions: ["What are the main features of this product?", "What are its specifications?", "How do I use the child lock?"],
  },
  {
    key: "technician",
    label: "Technician assistant",
    permission: "assistant.technician",
    description: "Ask about parts, how they work, error codes and repair procedures.",
    suggestions: ["What does error code E21 mean for this exact model?", "What checks does the manual give for this fault?", "How do I replace the drain pump?"],
  },
  {
    key: "admin",
    label: "Admin assistant",
    permission: "assistant.admin",
    description: "Ask about any product, its documents and what is in the knowledge base.",
    suggestions: ["Which documents do we have for this product?", "Summarize this product's specifications.", "What repair information do we have?"],
  },
]

const ALL_PRODUCTS = "all"
const ALL_COMPANIES = "all-companies"
const UNBRANDED = "unknown-company"
const HISTORY_LIMIT = 10
const MAX_MESSAGE_LENGTH = 4000

type Message = { role: "user" | "assistant"; content: string; sources?: ChatSource[] }

export function AssistantView() {
  const { can } = useAuth()
  const searchParams = useSearchParams()
  const available = agents.filter((agent) => can(agent.permission))
  const [agentKey, setAgentKey] = useState<Agent["key"] | null>(available.at(-1)?.key ?? null)
  const [productId, setProductId] = useState(searchParams.get("product") ?? ALL_PRODUCTS)
  const [companyFilter, setCompanyFilter] = useState(ALL_COMPANIES)
  const [messages, setMessages] = useState<Message[]>([])
  const [question, setQuestion] = useState("")
  const [pending, setPending] = useState(false)
  const { data: products } = useFetch<Product[]>(can("product.view") ? "/product" : null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const companies = [...new Set((products ?? []).map((product) => product.brand?.trim() || UNBRANDED))].sort((a, b) => a.localeCompare(b))
  const selectedProduct = products?.find((product) => String(product.id) === productId)
  const company = companyFilter === ALL_COMPANIES && productId !== ALL_PRODUCTS
    ? selectedProduct ? selectedProduct.brand?.trim() || UNBRANDED : ALL_COMPANIES
    : companyFilter
  const modelOptions = agentKey === "technician" && company !== ALL_COMPANIES
    ? (products ?? []).filter((product) => (product.brand?.trim() || UNBRANDED) === company)
    : products ?? []

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, pending])

  const agent = available.find((a) => a.key === agentKey)
  if (!agent) return <NoAccess />

  function reset() {
    setMessages([])
    setQuestion("")
  }

  async function send(text: string) {
    const content = text.trim().slice(0, MAX_MESSAGE_LENGTH)
    if (!content || pending || !agent) return
    const history = messages.slice(-HISTORY_LIMIT).map(({ role, content }) => ({ role, content: content.slice(0, MAX_MESSAGE_LENGTH) }))
    setMessages((current) => [...current, { role: "user", content }])
    setQuestion("")
    setPending(true)
    try {
      const response = await api<AskResponse>(`/assistant/${agent.key}-chat`, {
        method: "POST",
        body: {
          question: content,
          product_id: productId === ALL_PRODUCTS ? null : Number(productId),
          company: agent.key === "technician" && productId === ALL_PRODUCTS && company !== ALL_COMPANIES ? company === UNBRANDED ? "" : company : null,
          history,
        },
      })
      setMessages((current) => [...current, { role: "assistant", content: response.answer, sources: response.sources }])
    } catch (error) {
      // put the question back so it can be retried
      setMessages((current) => current.slice(0, -1))
      setQuestion(content)
      toast.error(getErrorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-11rem)] min-h-[440px] max-w-6xl flex-col gap-5">
      <PageHeader
        eyebrow="DOCUMENT-BASED SUPPORT"
        title={agent.label}
        description={agent.key === "technician" ? "Choose a manufacturer and exact model, then look up a fault code from its service documents." : agent.description}
        actions={
          <>
            {available.length > 1 && (
              <Select
                value={agent.key}
                onValueChange={(value) => {
                  setAgentKey(value as Agent["key"])
                  reset()
                }}
              >
                <SelectTrigger className="h-10 w-full bg-card sm:w-48" aria-label="Assistant">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {available.map((a) => (
                    <SelectItem key={a.key} value={a.key}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {agent.key === "technician" && (
              <Select value={company} onValueChange={(value) => { setCompanyFilter(value); setProductId(ALL_PRODUCTS); reset() }}>
                <SelectTrigger className="h-10 w-full border-emerald-200 bg-emerald-50/50 sm:w-48" aria-label="Manufacturer or company">
                  <SelectValue placeholder="Choose company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_COMPANIES}>All manufacturers</SelectItem>
                  {companies.map((name) => <SelectItem key={name} value={name}>{name === UNBRANDED ? "Unknown manufacturer" : name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Select value={productId} onValueChange={(value) => {
              setProductId(value)
              if (value !== ALL_PRODUCTS) {
                const selected = products?.find((product) => String(product.id) === value)
                setCompanyFilter(selected?.brand?.trim() || UNBRANDED)
              }
              reset()
            }}>
              <SelectTrigger className="h-10 w-full bg-card sm:w-64" aria-label="Product model">
                <SelectValue placeholder="Choose exact model" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_PRODUCTS}>{agent.key === "technician" ? "All models" : "All products"}</SelectItem>
                {modelOptions.map((product) => (
                  <SelectItem key={product.id} value={String(product.id)}>
                    <span className="text-emerald-800">{product.brand || "Unknown company"}</span>
                    <span>{product.name}</span>
                    <span className="font-mono text-muted-foreground">{product.model_number}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="h-10 bg-card" onClick={reset} disabled={pending || messages.length === 0}>
              <RotateCcwIcon /> New chat
            </Button>
          </>
        }
      />

      {agent.key === "technician" && productId === ALL_PRODUCTS && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-3 text-[13px] leading-5 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          <p><span className="font-semibold">For error codes, choose the manufacturer and exact model first.</span> The same code can mean different things across brands and models.</p>
        </div>
      )}
      <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden border-border/80 py-0 shadow-sm">
        <div className="flex min-h-0 flex-1 flex-col space-y-6 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {messages.length === 0 && !pending ? (
            <div className="mx-auto flex min-h-[300px] w-full max-w-3xl flex-1 flex-col justify-center gap-6 py-8">
              <div className="flex items-start gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-secondary text-primary">
                  <BotIcon className="size-[18px]" strokeWidth={1.8} />
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold tracking-[0.17em] text-primary uppercase">Ask the service desk</p>
                  <h2 className="text-[1.55rem] font-semibold tracking-[-0.04em]">What are you working on?</h2>
                  <p className="max-w-xl text-[13px] leading-6 text-muted-foreground">Ask about a model, part or procedure. Answers are grounded in the selected product documents.</p>
                </div>
              </div>
              <div className="grid w-full gap-2 sm:grid-cols-2">
                {agent.suggestions.map((suggestion) => (
                  <Button key={suggestion} variant="outline" className="group h-auto min-h-12 justify-between rounded-xl border-border/80 bg-background px-4 py-3 text-left text-[12px] leading-5 whitespace-normal hover:border-primary/35 hover:bg-secondary/40" onClick={() => send(suggestion)}>
                    <span>{suggestion}</span><ChevronRightIcon className="ml-3 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => <ChatMessage key={index} message={message} />)
          )}
          {pending && (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Avatar role="assistant" />
              <Loader2Icon className="size-4 animate-spin" />
              Searching the selected product documents… this can take a little while.
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="flex items-end gap-2 border-t bg-muted/35 p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault()
            send(question)
          }}
        >
          <Textarea
            rows={1}
            value={question}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                send(question)
              }
            }}
            placeholder={agent.key === "technician" ? "Enter an error code or describe the fault…" : "Ask a question… (Shift+Enter for a new line)"}
            aria-label="Question"
            className="max-h-40 min-h-11 resize-none rounded-xl border-border/80 bg-background px-4 py-3 text-sm shadow-none"
            disabled={pending}
          />
          <Button type="submit" size="icon-lg" className="size-11 rounded-xl" aria-label="Send" disabled={pending || !question.trim()}>
            <SendIcon />
          </Button>
        </form>
      </Card>
    </div>
  )
}

function Avatar({ role }: { role: Message["role"] }) {
  const Icon = role === "user" ? UserIcon : BotIcon
  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full",
        role === "user" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
      )}
    >
      <Icon className="size-4" />
    </div>
  )
}

function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === "user"
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <Avatar role={message.role} />
      <div className={cn("max-w-[85%] space-y-2", isUser && "items-end text-right")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed whitespace-pre-wrap",
            isUser ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          {message.content}
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.sources.map((source) => (
              <Badge key={`${source.document_id}-${source.page}`} variant="outline" className="font-normal text-muted-foreground">
                <FileTextIcon data-icon="inline-start" />
                {source.title}
                {source.page ? ` · p. ${source.page}` : ""}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
