/**
 * A tiny localStorage-backed store that works with useSyncExternalStore.
 * Safe when storage is unavailable or disabled (the state stays in memory).
 * Listens for `storage` events so multiple tabs stay in sync.
 */
export type PersistentStore<T> = {
  getState: () => T
  subscribe: (listener: () => void) => () => void
  setState: (updater: T | ((previous: T) => T)) => void
  reset: () => void
}

export function createPersistentStore<T>(
  storageKey: string,
  initialValue: T,
  options: {
    validate?: (value: unknown) => value is T
  } = {},
): PersistentStore<T> {
  const { validate } = options

  const read = (): T => {
    try {
      const raw = globalThis.localStorage?.getItem(storageKey)
      if (!raw) return initialValue
      const parsed: unknown = JSON.parse(raw)
      if (validate && !validate(parsed)) return initialValue
      return parsed as T
    } catch {
      return initialValue
    }
  }

  let state: T = read()
  const listeners = new Set<() => void>()

  const notify = () => {
    for (const listener of listeners) listener()
  }

  const write = (next: T) => {
    try {
      globalThis.localStorage?.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Storage may be full or disabled; keep working in memory.
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== storageKey) return
    state = read()
    notify()
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage)
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setState(updater) {
      const next =
        typeof updater === "function"
          ? (updater as (previous: T) => T)(state)
          : updater
      if (Object.is(next, state)) return
      state = next
      write(state)
      notify()
    },
    reset() {
      state = initialValue
      try {
        globalThis.localStorage?.removeItem(storageKey)
      } catch {
        // Ignore storage failures.
      }
      notify()
    },
  }
}
