import type { ReactNode } from "react"
import { SelectedProjectProvider } from "@/app/flux/_state/selected-project-provider"
import { TaskPanelProvider } from "@/app/flux/_state/task-panel-context"
import FluxShell from "@/app/flux/flux-shell"
import { MODE_KEYS } from "@/app/components/ui/mode-keys"
import { readStoredMode } from "@/app/lib/color-mode"
import { getCurrentUser } from "@/app/lib/dal"

export default async function SelectedProjectLayout({ children }: { children: ReactNode }) {
  // Signed out, only the start page is reachable here: no project state and no toolbar, like the login page.
  const [initialMode, user] = await Promise.all([readStoredMode(MODE_KEYS.flux), getCurrentUser()])
  if (!user) return children
  return (
    <SelectedProjectProvider>
      <TaskPanelProvider>
        <FluxShell initialMode={initialMode}>{children}</FluxShell>
      </TaskPanelProvider>
    </SelectedProjectProvider>
  )
}
