import { create } from 'zustand'

/** The browser's "this site can be installed" event (Chrome and Edge; not in every TypeScript type list yet). */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallStore = {
  /** Set when the browser says the app can be installed (it doesn't inside the installed app itself). */
  prompt: InstallPromptEvent | null
}

export const useInstallStore = create<InstallStore>()(() => ({ prompt: null }))

/**
 * Listen for the browser saying the app can be installed. Call once at startup: the event comes
 * shortly after the page loads, before the menu is ever opened.
 */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the browser's own mini-bar from popping up; the menu offers it instead.
    e.preventDefault()
    useInstallStore.setState({ prompt: e as InstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => useInstallStore.setState({ prompt: null }))
}

/** Open the browser's install window. */
export async function installApp() {
  const { prompt } = useInstallStore.getState()
  if (!prompt) return
  await prompt.prompt()
  // The same event can't be used twice.
  const { outcome } = await prompt.userChoice
  if (outcome === 'accepted') useInstallStore.setState({ prompt: null })
}
