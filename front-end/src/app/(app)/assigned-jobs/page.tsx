"use client"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { NoAccess } from "@/components/no-access"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"

type Job = { id:number; customer_name:string; product_name:string; brand?:string; model_number:string; service_type:string; description:string; contact_phone:string; service_address:string; scheduled_at?:string; status:string }
export default function AssignedJobsPage() {
  const {can}=useAuth(); const [jobs,setJobs]=useState<Job[]>([]); const [loading,setLoading]=useState(true)
  async function load(){try{setJobs(await api<Job[]>("/service-requests/assigned"))}catch(e){toast.error(getErrorMessage(e))}finally{setLoading(false)}}
  useEffect(()=>{const timer=window.setTimeout(()=>{if(can("service.request.assigned.view")) void load()},0);return()=>window.clearTimeout(timer)},[can])
  async function update(job:Job,status:"in_progress"|"waiting_parts"|"completed"){try{await api(`/service-requests/assigned/${job.id}/status`,{method:"PATCH",body:{status}});toast.success(`Job marked ${status.replace("_"," ")}`);await load()}catch(e){toast.error(getErrorMessage(e))}}
  if(!can("service.request.assigned.view"))return <NoAccess/>
  return <div className="space-y-6"><PageHeader title="Assigned jobs" description="Your scheduled customer visits and current repair work."/>{loading?<p className="text-sm text-muted-foreground">Loading assigned work…</p>:jobs.length===0?<div className="rounded-2xl border border-dashed bg-white p-12 text-center text-sm text-muted-foreground">No service jobs are assigned to you yet.</div>:<div className="grid gap-4">{jobs.map(job=><article key={job.id} className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-semibold">{job.brand} {job.product_name} · {job.model_number}</p><p className="mt-1 text-sm text-muted-foreground">{job.service_type} · Customer: {job.customer_name} · {job.contact_phone}</p></div><span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold capitalize text-sky-800">{job.status.replace("_"," ")}</span></div><p className="mt-4 text-sm">{job.description}</p><p className="mt-2 text-sm text-muted-foreground">{job.service_address}</p>{job.scheduled_at&&<p className="mt-3 text-xs font-medium text-emerald-800">Appointment: {new Date(job.scheduled_at).toLocaleString()}</p>}<div className="mt-4 flex flex-wrap gap-2">{job.status==="scheduled"&&<Button onClick={()=>void update(job,"in_progress")}>Start work</Button>}{job.status==="in_progress"&&<Button variant="outline" onClick={()=>void update(job,"waiting_parts")}>Waiting for parts</Button>}{job.status==="waiting_parts"&&<Button onClick={()=>void update(job,"in_progress")}>Resume work</Button>}{["in_progress","waiting_parts"].includes(job.status)&&<Button onClick={()=>void update(job,"completed")}>Mark complete</Button>}</div></article>)}</div>}</div>
}
