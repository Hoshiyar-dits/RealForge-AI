"use client"
import { useEffect, useState } from "react"
import { CalendarClockIcon, ClipboardListIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type ServiceRequest = { id:number; customer_name:string; customer_email:string; product_name:string; brand?:string; model_number:string; service_type:string; description:string; service_address:string; contact_phone:string; status:string; scheduled_at?:string; technician_id?:number; internal_note?:string }
type Technician = { id:number; name:string; email:string }
export default function ServiceRequestsPage() {
  const { can } = useAuth()
  const [rows,setRows] = useState<ServiceRequest[]>([])
  const [techs,setTechs] = useState<Technician[]>([])
  const [busy,setBusy] = useState(true)
  const [forms,setForms] = useState<Record<number,{technician_id:string;scheduled_at:string;internal_note:string}>>({})
  async function load() { try { const [requests,technicians] = await Promise.all([api<ServiceRequest[]>("/service-requests/staff"),api<Technician[]>("/service-requests/staff/technicians")]); setRows(requests); setTechs(technicians); setForms(old=>Object.fromEntries(requests.map(r=>[r.id,old[r.id]??{technician_id:String(r.technician_id??""),scheduled_at:r.scheduled_at?new Date(r.scheduled_at).toISOString().slice(0,16):"",internal_note:r.internal_note??""}]))) } catch(e) { toast.error(getErrorMessage(e)) } finally { setBusy(false) } }
  useEffect(()=>{ const timer=window.setTimeout(()=>{if(can("service.request.manage")) void load()},0); return()=>window.clearTimeout(timer) },[can])
  async function assign(id:number) { const form=forms[id]; try { await api(`/service-requests/staff/${id}/assign`,{method:"PATCH",body:{...form,technician_id:Number(form.technician_id),scheduled_at:new Date(form.scheduled_at).toISOString()}}); toast.success("Technician and appointment saved"); await load() } catch(e) { toast.error(getErrorMessage(e)) } }
  if(!can("service.request.manage")) return <NoAccess />
  return <div className="space-y-6"><PageHeader title="Service requests" description="Review customer bookings, assign an available technician, and set the appointment time." actions={<Button variant="outline" onClick={()=>void load()}><RefreshCwIcon/>Refresh</Button>} />
    {busy?<p className="text-sm text-muted-foreground">Loading service queue…</p>:rows.length===0?<div className="rounded-2xl border border-dashed bg-white p-12 text-center"><ClipboardListIcon className="mx-auto size-8 text-emerald-600"/><p className="mt-3 font-semibold">No service requests yet</p><p className="mt-1 text-sm text-muted-foreground">Customer bookings will appear in this queue.</p></div>:<div className="space-y-4">{rows.map(r=><article key={r.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-semibold">#{r.id} · {r.customer_name} <span className="font-normal text-muted-foreground">({r.customer_email})</span></p><p className="mt-1 text-sm text-emerald-800">{r.brand} {r.product_name} · {r.model_number} · {r.service_type}</p></div><span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">{r.status.replace("_"," ")}</span></div><div className="mt-3 grid gap-4 text-sm md:grid-cols-2"><p><span className="font-medium">Issue:</span> {r.description}</p><p><span className="font-medium">Phone:</span> {r.contact_phone}<br/><span className="font-medium">Address:</span> {r.service_address}</p></div>{r.status!=="completed"&&r.status!=="cancelled"&&<div className="mt-5 grid gap-3 rounded-xl bg-emerald-50/60 p-4 md:grid-cols-[1fr_1fr_1.2fr_auto] md:items-end"><label className="text-xs font-semibold">Technician<select className="mt-1.5 h-10 w-full rounded-lg border bg-white px-2 text-sm" value={forms[r.id]?.technician_id??""} onChange={e=>setForms(old=>({...old,[r.id]:{...old[r.id],technician_id:e.target.value}}))}><option value="">Choose technician</option>{techs.map(t=><option key={t.id} value={t.id}>{t.name} · {t.email}</option>)}</select></label><label className="text-xs font-semibold">Appointment time<input type="datetime-local" className="mt-1.5 h-10 w-full rounded-lg border bg-white px-2 text-sm" value={forms[r.id]?.scheduled_at??""} onChange={e=>setForms(old=>({...old,[r.id]:{...old[r.id],scheduled_at:e.target.value}}))}/></label><label className="text-xs font-semibold">Internal note<Textarea className="mt-1.5 min-h-10 bg-white" value={forms[r.id]?.internal_note??""} onChange={e=>setForms(old=>({...old,[r.id]:{...old[r.id],internal_note:e.target.value}}))}/></label><Button disabled={!forms[r.id]?.technician_id||!forms[r.id]?.scheduled_at} onClick={()=>void assign(r.id)}><CalendarClockIcon/>Assign & schedule</Button></div>}</article>)}</div>}
  </div>
}
