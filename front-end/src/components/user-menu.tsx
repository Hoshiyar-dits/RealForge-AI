"use client"

import { ChevronDownIcon, LogOutIcon } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/lib/auth"
import { fullName, initials, titleCase } from "@/lib/format"

export function UserMenu() {
  const { user, access, signOut } = useAuth()
  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-auto gap-2 rounded-xl px-2 py-1 transition-colors hover:bg-amber-50">
          <Avatar className="size-8 ring-2 ring-emerald-100 ring-offset-1 ring-offset-white">
            {user.photo && <AvatarImage src={user.photo} alt={fullName(user)} />}
            <AvatarFallback className="bg-gradient-to-br from-emerald-100 to-amber-100 font-semibold text-emerald-900">{initials(user)}</AvatarFallback>
          </Avatar>
          <span className="hidden text-sm font-medium sm:inline">{fullName(user)}</span>
          <ChevronDownIcon className="size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium">{fullName(user)}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {access?.roles.map((role) => (
              <Badge key={role} variant="secondary">
                {titleCase(role)}
              </Badge>
            ))}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOutIcon /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
