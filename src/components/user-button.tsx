import { useEffect } from "react"
import { LogOutIcon } from "lucide-react"
import { toast } from "sonner"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/hooks/use-user"
import { signIn, signOut } from "@/lib/bounded"

function authErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 180)
  return "Sign-in could not be completed. Please try again."
}

/** "Sign in" when signed out; an avatar menu with the account and "Sign out" when signed in. */
export function UserButton() {
  const { user, loading, signInError } = useUser()

  useEffect(() => {
    if (signInError) toast.error(authErrorMessage(signInError))
  }, [signInError])

  if (loading) return <Skeleton className="size-9 rounded-full" />

  if (!user) {
    const start = () =>
      signIn().catch((error: unknown) => {
        if (error instanceof Error && error.message === "cancelled") return
        toast.error(authErrorMessage(error))
      })
    return <Button onClick={start}>Sign in</Button>
  }

  const label = user.email || (user.isAnonymous ? "Guest" : "Your account")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account">
          <Avatar className="size-8">
            <AvatarFallback>{label.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut().catch((error: unknown) => toast.error(authErrorMessage(error)))}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
