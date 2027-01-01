// The Bounded client, set up for this app.
// OAuth returns are completed by boot() before the app renders.
import { Buffer } from "buffer"
import type { User } from "@bounded-sh/client"

// Must be assigned before any @bounded-sh/client module evaluates.
Object.assign(globalThis, { Buffer })

// The main app ID is embedded in index.html. Preview builds may override it with VITE_APP_ID.
const APP_ID = import.meta.env.VITE_APP_ID || document.querySelector<HTMLMetaElement>('meta[name="bounded-app-id"]')?.content || ""
const STAGING_HOST = /(^|[-.])staging\.|^localhost$|^127\.0\.0\.1$/

export type Sdk = typeof import("@bounded-sh/client")
export type { User }

let client: Promise<Sdk> | undefined
let signInFailure: Error | null = null

/** Initialise the SDK once and retain any hosted-login return error for the UI. */
export function boot(): Promise<Sdk> {
  client ??= import("@bounded-sh/client").then(async (sdk) => {
    if (!APP_ID) throw new Error("NUVOR authentication is missing its Bounded app ID.")
    const config = {
      appId: APP_ID,
      walletLogin: true,
      ...(STAGING_HOST.test(location.hostname) ? { network: "bounded-staging" as const } : {}),
    }
    await sdk.init(config)
    signInFailure = sdk.getLoginReturnError()
    return sdk
  }).catch((error: unknown) => {
    client = undefined
    throw error
  })
  return client
}

/** Error reported when a hosted sign-in returns but cannot establish a session. */
export function lastSignInFailure(): Error | null {
  return signInFailure
}

/** Open Bounded's hosted sign-in widget. */
export async function signIn(): Promise<User> {
  signInFailure = null
  return (await boot()).openBoundedWidget({ methods: ["email", "google"] })
}

/** One-tap guest account. The policy must carry "auth": { "anonymous": true }. */
export async function signInAsGuest(): Promise<User | null> {
  return (await boot()).signInAnonymously()
}

export async function signOut(): Promise<void> {
  return (await boot()).logout()
}

/** Calls back with the user, or null, now and on every change. */
export async function onUser(callback: (user: User | null) => void): Promise<() => void> {
  return (await boot()).onAuthStateChanged(callback)
}

/** The message to show when a policy-governed write is refused. */
export function refusalMessage(error: unknown): string {
  const decline = (error as { decline?: { message?: string } } | null)?.decline
  if (decline?.message) return decline.message
  return error instanceof Error && error.message ? error.message : "That did not save. Try again."
}
