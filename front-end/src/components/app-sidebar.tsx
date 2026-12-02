"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BotIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  PackageIcon,
  ShieldCheckIcon,
  UsersIcon,
  ClipboardListIcon,
  type LucideIcon,
} from "lucide-react"
import { BrandMark } from "@/components/brand"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useAuth } from "@/lib/auth"

type NavItem = { title: string; href: string; icon: LucideIcon; group: string; permission?: string | string[] }

export const assistantPermissions = ["assistant.product", "assistant.technician", "assistant.admin"]

// Each item shows only when the user has its permission (any one of them, for a list).
export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon, group: "Workspace" },
  { title: "Products", href: "/products", icon: PackageIcon, group: "Workspace", permission: "product.view" },
  { title: "Service requests", href: "/service-requests", icon: ClipboardListIcon, group: "Service operations", permission: "service.request.manage" },
  { title: "Assigned jobs", href: "/assigned-jobs", icon: ClipboardListIcon, group: "Service operations", permission: "service.request.assigned.view" },
  { title: "Assistant", href: "/assistant", icon: BotIcon, group: "Workspace", permission: assistantPermissions },
  { title: "Users", href: "/users", icon: UsersIcon, group: "Administration", permission: "user.manage" },
  { title: "Roles", href: "/roles", icon: ShieldCheckIcon, group: "Administration", permission: "role.manage" },
  { title: "Permissions", href: "/permissions", icon: KeyRoundIcon, group: "Administration", permission: "role.manage" },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { can } = useAuth()
  const visible = navItems.filter((item) => !item.permission || [item.permission].flat().some((permission) => can(permission)))
  const groups = [...new Set(visible.map((item) => item.group))]

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="h-auto gap-3 rounded-xl px-1 py-2 hover:bg-sidebar-accent" asChild>
              <Link href="/dashboard">
                <BrandMark />
                <span className="grid gap-0.5">
                  <span className="text-[15px] font-semibold tracking-[-0.035em]">ServiceDesk</span>
                  <span className="text-[9px] font-medium tracking-[0.13em] text-sidebar-foreground/50 uppercase">AI service library</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-3 py-4">
        {groups.map((group) => (
          <SidebarGroup key={group} className="px-0 py-2">
            <SidebarGroupLabel className={`mb-2 px-3 text-[9px] font-semibold tracking-[0.16em] text-sidebar-foreground/55 uppercase before:mr-2 before:inline-block before:size-1.5 before:rounded-full ${group === "Administration" ? "before:bg-amber-400" : "before:bg-emerald-500"}`}>{group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {visible
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))}
                        tooltip={item.title}
                        className="h-10 rounded-xl px-3 text-[13px] font-medium text-sidebar-foreground/70 transition-colors hover:bg-emerald-50 hover:text-emerald-900 data-[active=true]:bg-emerald-50 data-[active=true]:font-semibold data-[active=true]:text-emerald-900 data-[active=true]:shadow-[inset_2px_0_0_#168467]"
                      >
                        <Link href={item.href}>
                          <item.icon className={navIconColors[item.title]} />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        <div className="mx-1 mt-auto rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-3 py-3.5 group-data-[collapsible=icon]:hidden">
          <p className="text-[9px] font-semibold tracking-[0.16em] text-emerald-800 uppercase">Built for the field</p>
          <p className="pt-1.5 text-[11px] leading-[1.6] text-sidebar-foreground/65">Model-specific manuals and service knowledge, together.</p>
        </div>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

const navIconColors: Record<string, string> = {
  Dashboard: "text-emerald-600",
  Products: "text-amber-600",
  Assistant: "text-violet-600",
  Users: "text-sky-600",
  Roles: "text-rose-600",
  Permissions: "text-indigo-600",
  "Service requests": "text-emerald-600",
  "Assigned jobs": "text-sky-600",
}
