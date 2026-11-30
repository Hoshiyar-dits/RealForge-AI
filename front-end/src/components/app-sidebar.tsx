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
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon, group: "Menu" },
  { title: "Products", href: "/products", icon: PackageIcon, group: "Menu", permission: "product.view" },
  { title: "Assistant", href: "/assistant", icon: BotIcon, group: "Menu", permission: assistantPermissions },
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
      <SidebarHeader className="border-b border-sidebar-border px-4 py-5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="h-auto gap-3 rounded-xl px-1 py-2 hover:bg-sidebar-accent" asChild>
              <Link href="/dashboard">
                <BrandMark />
                <span className="grid gap-0.5">
                  <span className="text-sm font-semibold tracking-tight">ReelForge</span>
                  <span className="text-[11px] font-normal text-sidebar-foreground/60">Service workspace</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-3 py-5">
        {groups.map((group) => (
          <SidebarGroup key={group} className="px-0 py-2">
            <SidebarGroupLabel className="px-3 text-[10px] font-semibold tracking-[0.16em] text-sidebar-foreground/45 uppercase">{group}</SidebarGroupLabel>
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
                        className="h-10 rounded-lg px-3 text-[13px] font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:shadow-[inset_2px_0_0_var(--sidebar-primary)]"
                      >
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
