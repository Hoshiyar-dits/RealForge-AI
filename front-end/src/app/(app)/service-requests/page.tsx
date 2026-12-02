"use client"
import { useEffect, useState } from "react"
import { CalendarClockIcon, ClipboardListIcon, HistoryIcon, RefreshCwIcon, StarIcon } from "lucide-react"
import { toast } from "sonner"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type ServiceRequest = {
  id: number; customer_name: string; customer_email: string; product_name: string; category?: string
  brand?: string; model_number: string; service_type: string; description: string; service_address: string
  contact_phone: string; status: string; scheduled_at?: string; technician_id?: number
  internal_note?: string; feedback_rating?: number; feedback_comment?: string
}
type Technician = { id: number; name: string; email: string }
type HistoryEvent = { id: number; event_type: string; from_status?: string; to_status?: string; actor_name: string; actor_type: string; note?: string; is_internal: boolean; created_at: string }
type Timeline = { events: HistoryEvent[]; feedback_rating?: number; feedback_comment?: string; feedback_at?: string }
type AssignmentForm = { technician_id: string; scheduled_at: string; internal_note: string }
type StatusForm = { status: string; note: string }

const statuses = ["requested", "scheduled", "in_progress", "waiting_parts", "completed", "cancelled"]
const allowedNext: Record<string, string[]> = {
  requested: ["requested", "scheduled", "cancelled"],
  scheduled: ["scheduled", "in_progress", "waiting_parts", "completed", "cancelled"],
  in_progress: ["in_progress", "waiting_parts", "completed", "cancelled"],
  waiting_parts: ["waiting_parts", "scheduled", "in_progress", "completed", "cancelled"],
  completed: ["completed"], cancelled: ["cancelled"],
}
const label = (status: string) => status.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase())

export default function ServiceRequestsPage() {
  const { can } = useAuth()
  const [rows, setRows] = useState<ServiceRequest[]>([])
  const [techs, setTechs] = useState<Technician[]>([])
  const [busy, setBusy] = useState(true)
  const [hasMore, setHasMore] = useState(false)
  const [forms, setForms] = useState<Record<number, AssignmentForm>>({})
  const [statusForms, setStatusForms] = useState<Record<number, StatusForm>>({})
  const [timelines, setTimelines] = useState<Record<number, Timeline>>({})
  const [openTimeline, setOpenTimeline] = useState<number | null>(null)

  async function load() {
    try {
      const [requests, technicians] = await Promise.all([
        api<ServiceRequest[]>("/service-requests/staff"),
        api<Technician[]>("/service-requests/staff/technicians"),
      ])
      setRows(requests)
      setHasMore(requests.length === 50)
      setTechs(technicians)
      setForms((old) => Object.fromEntries(requests.map((r) => [r.id, old[r.id] ?? {
        technician_id: String(r.technician_id ?? ""),
        scheduled_at: r.scheduled_at ? new Date(r.scheduled_at).toISOString().slice(0, 16) : "",
        internal_note: r.internal_note ?? "",
      }])) as Record<number, AssignmentForm>)
      setStatusForms((old) => Object.fromEntries(requests.map((r) => [r.id, {
        status: r.status, note: old[r.id]?.note ?? "",
      }])) as Record<number, StatusForm>)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function loadMore() {
    try {
      const more = await api<ServiceRequest[]>(`/service-requests/staff?limit=50&offset=${rows.length}`)
      setRows((current) => [...current, ...more])
      setHasMore(more.length === 50)
      setForms((old) => ({ ...old, ...Object.fromEntries(more.map((r) => [r.id, {
        technician_id: String(r.technician_id ?? ""),
        scheduled_at: r.scheduled_at ? new Date(r.scheduled_at).toISOString().slice(0, 16) : "",
        internal_note: r.internal_note ?? "",
      }])) }))
      setStatusForms((old) => ({ ...old, ...Object.fromEntries(more.map((r) => [r.id, { status: r.status, note: "" }])) }))
    } catch (error) { toast.error(getErrorMessage(error)) }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { if (can("service.request.manage")) void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [can])

  async function assign(id: number) {
    const form = forms[id]
    try {
      await api(`/service-requests/staff/${id}/assign`, { method: "PATCH", body: {
        ...form, technician_id: Number(form.technician_id), scheduled_at: new Date(form.scheduled_at).toISOString(),
      } })
      toast.success("Technician and appointment saved")
      await load()
    } catch (error) { toast.error(getErrorMessage(error)) }
  }

  async function updateStatus(id: number) {
    const form = statusForms[id]
    try {
      await api(`/service-requests/staff/${id}/status`, { method: "PATCH", body: form })
      toast.success(`Request marked ${label(form.status)}`)
      await load()
      if (openTimeline === id) await toggleTimeline(id, true)
    } catch (error) { toast.error(getErrorMessage(error)) }
  }

  async function toggleTimeline(id: number, forceOpen = false) {
    if (!forceOpen && openTimeline === id) { setOpenTimeline(null); return }
    setOpenTimeline(id)
    try { const timeline = await api<Timeline>(`/service-requests/staff/${id}/timeline`); setTimelines((current) => ({ ...current, [id]: timeline })) }
    catch (error) { toast.error(getErrorMessage(error)) }
  }

  if (!can("service.request.manage")) return <NoAccess />

  return <div className="space-y-6">
    <PageHeader title="Service requests" description="Review bookings, process requests, assign technicians, and track customer feedback." actions={<Button variant="outline" onClick={() => void load()}><RefreshCwIcon />Refresh</Button>} />
    {busy ? <p className="text-sm text-muted-foreground">Loading service queue…</p> : rows.length === 0 ?
      <div className="rounded-2xl border border-dashed bg-white p-12 text-center"><ClipboardListIcon className="mx-auto size-8 text-emerald-600" /><p className="mt-3 font-semibold">No service requests yet</p><p className="mt-1 text-sm text-muted-foreground">Customer bookings will appear in this queue.</p></div> :
      <div className="space-y-4">{rows.map((request) => {
        const assignment = forms[request.id]
        const statusForm = statusForms[request.id]
        const terminal = ["completed", "cancelled"].includes(request.status)
        return <article key={request.id} className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="flex flex-wrap justify-between gap-3">
            <div><p className="font-semibold">#{request.id} · {request.customer_name} <span className="font-normal text-muted-foreground">({request.customer_email})</span></p>
              <p className="mt-1 text-sm text-emerald-800">{request.brand} · {request.category || "Appliance"} · {request.product_name} · {request.model_number} · {request.service_type}</p></div>
            <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{label(request.status)}</span>
          </div>
          <div className="mt-3 grid gap-4 text-sm md:grid-cols-2"><p><span className="font-medium">Issue:</span> {request.description}</p><p><span className="font-medium">Phone:</span> {request.contact_phone}<br /><span className="font-medium">Address:</span> {request.service_address}</p></div>
          {request.feedback_rating != null && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-sm"><p className="flex items-center gap-2 font-semibold text-amber-900"><StarIcon className="size-4 fill-amber-400 text-amber-500" />Customer feedback: {request.feedback_rating}/5</p><p className="mt-1 text-amber-950">{request.feedback_comment}</p></div>}

          {!terminal && <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Process request</p>
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_1.3fr_auto] md:items-end">
              <label className="text-xs font-semibold">Assign technician<select className="mt-1.5 h-10 w-full rounded-lg border bg-white px-2 text-sm" value={assignment?.technician_id ?? ""} onChange={(e) => setForms((old) => ({ ...old, [request.id]: { ...old[request.id], technician_id: e.target.value } }))}><option value="">Choose technician</option>{techs.map((tech) => <option key={tech.id} value={tech.id}>{tech.name} · {tech.email}</option>)}</select></label>
              <label className="text-xs font-semibold">Appointment time<input type="datetime-local" className="mt-1.5 h-10 w-full rounded-lg border bg-white px-2 text-sm" value={assignment?.scheduled_at ?? ""} onChange={(e) => setForms((old) => ({ ...old, [request.id]: { ...old[request.id], scheduled_at: e.target.value } }))} /></label>
              <label className="text-xs font-semibold">Internal note<Textarea className="mt-1.5 min-h-10 bg-white" value={assignment?.internal_note ?? ""} onChange={(e) => setForms((old) => ({ ...old, [request.id]: { ...old[request.id], internal_note: e.target.value } }))} /></label>
              <Button disabled={!assignment?.technician_id || !assignment?.scheduled_at} onClick={() => void assign(request.id)}><CalendarClockIcon />Assign & schedule</Button>
            </div>
            <div className="grid gap-3 border-t pt-3 md:grid-cols-[1fr_2fr_auto] md:items-end">
              <label className="text-xs font-semibold">Request status<select className="mt-1.5 h-10 w-full rounded-lg border bg-white px-2 text-sm" value={statusForm?.status ?? request.status} onChange={(e) => setStatusForms((old) => ({ ...old, [request.id]: { ...old[request.id], status: e.target.value } }))}>{(allowedNext[request.status] ?? statuses).map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label>
              <label className="text-xs font-semibold">Update for customer<Textarea className="mt-1.5 min-h-10 bg-white" placeholder="Optional progress update" value={statusForm?.note ?? ""} onChange={(e) => setStatusForms((old) => ({ ...old, [request.id]: { ...old[request.id], note: e.target.value } }))} /></label>
              <Button variant="outline" disabled={!statusForm || statusForm.status === request.status || (statusForm.status === "scheduled" && (!request.technician_id || !request.scheduled_at))} onClick={() => void updateStatus(request.id)}>Update status</Button>
            </div>
          </div>}

          <Button variant="ghost" className="mt-3 px-2" onClick={() => void toggleTimeline(request.id)}><HistoryIcon />{openTimeline === request.id ? "Hide history" : "Track history & feedback"}</Button>
          {openTimeline === request.id && <div className="mt-2 rounded-xl border bg-slate-50/70 p-4">
            {request.feedback_rating != null && <div className="mb-4 border-b pb-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer feedback</p><p className="mt-1 font-medium">{request.feedback_rating}/5 · {request.feedback_comment}</p></div>}
            {!timelines[request.id]?.events.length ? <p className="text-sm text-muted-foreground">No history recorded yet.</p> : <ol className="space-y-4">{timelines[request.id].events.map((event) => <li key={event.id} className="relative border-l-2 border-emerald-200 pl-4"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-emerald-600" /><p className="text-sm font-semibold">{event.event_type.replaceAll("_", " ")} {event.to_status && <span className="font-normal text-slate-600">· {label(event.from_status ?? "new")} → {label(event.to_status)}</span>}</p><p className="mt-0.5 text-xs text-slate-500">{event.actor_name} · {new Date(event.created_at).toLocaleString()}{event.is_internal && " · Staff only"}</p>{event.note && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{event.note}</p>}</li>)}</ol>}
          </div>}
        </article>
      })}</div>}
    {hasMore && !busy && <div className="flex justify-center"><Button variant="outline" onClick={() => void loadMore()}>Load more requests</Button></div>}
  </div>
}
