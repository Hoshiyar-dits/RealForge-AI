import Link from "next/link"
import { BrandMark } from "@/components/brand"

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-svh bg-[#f7faf8] text-slate-900">
    <header className="border-b border-emerald-100 bg-white"><div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5">
      <Link href="/customer" className="flex items-center gap-3"><BrandMark /><span><b className="block text-sm">ServiceDesk</b><small className="text-slate-500">Customer care</small></span></Link>
      <nav className="flex items-center gap-5 text-sm font-medium"><Link href="/customer">My services</Link><Link href="/customer/login" className="text-emerald-700">Sign in</Link></nav>
    </div></header>
    <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
    <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">ServiceDesk customer portal · Repair and maintenance support</footer>
  </div>
}
