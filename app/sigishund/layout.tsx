import type { ReactNode } from "react"
import { Suspense } from "react"
import { NavProgressBar } from "@/app/lib/nav-progress"
import { Splash } from "@/app/components/ui/Splash"
import { SigishundShell } from "./sigishund-shell"
import { MODE_KEYS } from "@/app/components/ui/mode-keys"
import { readStoredMode } from "@/app/lib/color-mode"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"

export const metadata = {
	title: "Sigishund | Fåvitsko",
	description: "Bilder på Sigge, och dagens bild varje morgon.",
}

export default async function SigishundLayout({ children }: { children: ReactNode }) {
	const initialMode = await readStoredMode(MODE_KEYS.sigishund)
	return (
		<SigishundShell
			initialMode={initialMode}
			className={`${TENANT_FONTS.sigishund} flex min-h-screen flex-1 flex-col bg-bg font-body text-text`}>
			<NavProgressBar />
			<Suspense fallback={<Splash tenant="sigishund" />}>{children}</Suspense>
		</SigishundShell>
	)
}
