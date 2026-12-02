"use client"
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarClockIcon, CircleCheckIcon, Clock3Icon, PackageCheckIcon, PlusIcon, WrenchIcon } from "lucide-react"
import { customerApi, customerToken } from "@/lib/customer-api"

type Product = { id: number; name: string; brand?: string; model_number: string; category?: string; description?: string }
type Request = { id: number; product_name: string; brand?: string; category?: string; model_number: string; service_type: string; description: string; status: string; scheduled_at?: string; technician_name?: string }
type Customer = { first_name: string; last_name: string }
const statusColor: Record<string,string> = { requested: "bg-amber-50 text-amber-800", scheduled: "bg-sky-50 text-sky-800", in_progress: "bg-violet-50 text-violet-800", completed: "bg-emerald-50 text-emerald-800", cancelled: "bg-slate-100 text-slate-600" }
const applianceCategory = (product: Product) => {
  const category = product.category?.trim() ?? ""
  const label = `${product.name} ${category}`.toLowerCase()
  if (/\b(ac|air conditioner|aircon)\b/.test(label)) return "Air Conditioner"
  if (/\b(fridge|refrigerator|freezer)\b/.test(label)) return "Refrigerator"
  if (/\b(washing machine|washer)\b/.test(label)) return "Washing Machine"
  if (/\b(cooler|air cooler)\b/.test(label)) return "Air Cooler"
  if (/\bfan\b/.test(label)) return "Fan"
  if (/\b(tv|television|lcd|led)\b/.test(label)) return "LCD / LED TV"
  return category || "Other / unspecified"
}

export default function CustomerPortal() {
  const router = useRouter()
  const [customer,setCustomer] = useState<Customer|null>(null)
  const [products,setProducts] = useState<Product[]>([])
  const [requests,setRequests] = useState<Request[]>([])
  const [error,setError] = useState("")
  const [busy,setBusy] = useState(false)
  const [form,setForm] = useState({brand:"",category:"",product_id:"",service_type:"repair",description:"",contact_phone:"",service_address:"",preferred_at:""})
  const brands = [...new Map(products.filter(p=>p.brand?.trim()).map(p=>[p.brand!.trim().toLowerCase(),p.brand!.trim()])).values()].sort((a,b)=>a.localeCompare(b))
  const brandProducts = products.filter(p=>p.brand?.trim().toLowerCase()===form.brand.trim().toLowerCase())
  const categories = [...new Set(brandProducts.map(applianceCategory))].sort((a,b)=>a.localeCompare(b))
  const modelOptions = brandProducts.filter(p=>applianceCategory(p)===form.category)
  const load = useCallback(async () => { try { const [me, catalog, mine] = await Promise.all([customerApi<Customer>("/customer-auth/me"),customerApi<Product[]>("/service-requests/catalog"),customerApi<Request[]>("/service-requests/mine")]); setCustomer(me); setProducts(catalog); setRequests(mine); if (catalog[0]) setForm(f=>{ if(f.brand)return f; const firstBrand=catalog.find(p=>p.brand?.trim()); const firstGroup=firstBrand?catalog.filter(p=>p.brand?.trim().toLowerCase()===firstBrand.brand!.trim().toLowerCase()):catalog; const firstCategory=firstGroup[0]?applianceCategory(firstGroup[0]):""; const firstModel=firstGroup.find(p=>applianceCategory(p)===firstCategory); return {...f,brand:firstBrand?.brand?.trim()??"",category:firstCategory,product_id:firstModel?String(firstModel.id):""} }) } catch { customerToken.clear(); router.replace("/customer/login") } }, [router])
  useEffect(()=>{ if (!customerToken.get()) { router.replace("/customer/login"); return } const timer=window.setTimeout(()=>void load(),0); return ()=>window.clearTimeout(timer) }, [load,router])
  async function submit(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(""); try { await customerApi("/service-requests",{method:"POST",body:{...form,product_id:Number(form.product_id),preferred_at:form.preferred_at || null}}); setForm(f=>({...f,description:"",preferred_at:""})); await load() } catch(err) { setError(err instanceof Error ? err.message : "Could not book service") } finally { setBusy(false) } }
  async function cancel(id:number) { if (!window.confirm("Cancel this service request?")) return; try { await customerApi(`/service-requests/${id}`,{method:"DELETE"}); await load() } catch(err) { setError(err instanceof Error ? err.message : "Could not cancel request") } }
  const metrics = [{Icon:PackageCheckIcon,label:"Supported products",value:products.length},{Icon:Clock3Icon,label:"Open requests",value:requests.filter(r=>["requested","scheduled","in_progress"].includes(r.status)).length},{Icon:CircleCheckIcon,label:"Completed",value:requests.filter(r=>r.status==="completed").length}]
  return <div className="space-y-8">
    <section className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-r from-emerald-800 via-teal-700 to-cyan-700 p-7 text-white md:p-9"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-100">Customer portal</p><h1 className="mt-2 text-3xl font-semibold">{customer ? `Hello, ${customer.first_name}` : "Your service center"}</h1><p className="mt-2 max-w-xl text-sm text-emerald-50">Book repairs and maintenance for supported products, then follow your appointment here.</p></div><button onClick={()=>{customerToken.clear();router.replace("/customer/login")}} className="rounded-xl border border-white/30 px-4 py-2 text-sm">Sign out</button></section>
    <div className="grid gap-4 sm:grid-cols-3">{metrics.map(({Icon,label,value})=><div key={label} className="rounded-2xl border bg-white p-5"><div className="flex items-center gap-3 text-sm text-slate-600"><Icon className="size-4 text-emerald-700"/>{label}</div><p className="mt-3 text-3xl font-semibold">{value}</p></div>)}</div>
    <div className="grid items-start gap-6 lg:grid-cols-[.85fr_1.15fr]">
      <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-white p-6"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-emerald-700">New booking</p><h2 className="mt-1 text-xl font-semibold">Choose a product and service</h2><p className="mt-1 text-xs text-slate-500">Select the manufacturer, appliance category, and supported model.</p></div>
        <label className="block text-sm">Company / brand<select required className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3" value={form.brand} onChange={e=>{const brand=e.target.value;const first=products.find(p=>p.brand?.trim().toLowerCase()===brand.toLowerCase());const category=first?applianceCategory(first):"";const model=products.find(p=>p.brand?.trim().toLowerCase()===brand.toLowerCase()&&applianceCategory(p)===category);setForm(f=>({...f,brand,category,product_id:model?String(model.id):""}))}}><option value="">Select a company</option>{brands.map(b=><option key={b} value={b}>{b}</option>)}</select></label>
        <label className="block text-sm">Appliance category<select required disabled={!form.brand} className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3 disabled:bg-slate-50" value={form.category} onChange={e=>{const category=e.target.value;const model=brandProducts.find(p=>applianceCategory(p)===category);setForm(f=>({...f,category,product_id:model?String(model.id):""}))}}><option value="">Select appliance type</option>{categories.map(category=><option key={category} value={category}>{category}</option>)}</select></label>
        <label className="block text-sm">Supported model<select required disabled={!form.category} className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3 disabled:bg-slate-50" value={form.product_id} onChange={e=>setForm(f=>({...f,product_id:e.target.value}))}><option value="">Select model</option>{modelOptions.map(p=><option key={p.id} value={p.id}>{p.name} · {p.model_number}</option>)}</select></label>
        <label className="block text-sm">Service type<select className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3" value={form.service_type} onChange={e=>setForm(f=>({...f,service_type:e.target.value}))}><option value="repair">Repair</option><option value="maintenance">Maintenance</option></select></label>
        <label className="block text-sm">Issue or service details<textarea required minLength={8} className="mt-1.5 min-h-24 w-full rounded-xl border p-3" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Describe the problem or maintenance needed" /></label>
        <label className="block text-sm">Contact phone<input required className="mt-1.5 h-11 w-full rounded-xl border px-3" value={form.contact_phone} onChange={e=>setForm(f=>({...f,contact_phone:e.target.value}))} /></label>
        <label className="block text-sm">Service address<textarea required minLength={8} className="mt-1.5 min-h-20 w-full rounded-xl border p-3" value={form.service_address} onChange={e=>setForm(f=>({...f,service_address:e.target.value}))} /></label>
        <label className="block text-sm">Preferred appointment time<input type="datetime-local" className="mt-1.5 h-11 w-full rounded-xl border px-3" value={form.preferred_at} onChange={e=>setForm(f=>({...f,preferred_at:e.target.value}))} /></label>
        {!products.length&&<p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">The service center has not listed any supported products yet. Please check back later or contact the service desk.</p>}{error && <p className="text-sm text-red-600">{error}</p>}<button disabled={busy||!products.length} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 font-semibold text-white disabled:opacity-50"><PlusIcon className="size-4"/>{busy?"Submitting…":"Book service"}</button>
      </form>
      <section className="space-y-4"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-sky-700">Your activity</p><h2 className="mt-1 text-xl font-semibold">Service requests</h2></div>{requests.length===0?<div className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">Your requests will appear here after you book a service.</div>:requests.map(r=><article key={r.id} className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{r.brand} {r.product_name}</p><p className="mt-1 text-xs text-slate-500">{r.category||"Appliance"} · Model {r.model_number} · {r.service_type}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor[r.status]??"bg-slate-100"}`}>{r.status.replace("_"," ")}</span></div><p className="mt-3 text-sm text-slate-600">{r.description}</p><div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">{r.scheduled_at&&<span className="flex items-center gap-1"><CalendarClockIcon className="size-3.5"/>{new Date(r.scheduled_at).toLocaleString()}</span>}{r.technician_name&&<span className="flex items-center gap-1"><WrenchIcon className="size-3.5"/>Technician: {r.technician_name}</span>}</div>{["requested","scheduled"].includes(r.status)&&<button onClick={()=>void cancel(r.id)} className="mt-4 text-xs font-semibold text-rose-700">Cancel request</button>}</article>)}</section>
    </div>
  </div>
}
