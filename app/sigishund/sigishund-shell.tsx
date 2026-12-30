"use client"

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { ThemeScope } from "@/app/components/ui/ThemeScope"
import { MODE_KEYS } from "@/app/components/ui/mode-keys"
import { useStoredMode, type ColorMode } from "@/app/components/ui/use-stored-mode"

type ModeSwitch = { mode: ColorMode; toggle: () => void }

const ModeContext = createContext<ModeSwitch | null>(null)

/** The current mode and the switch that knocks the page over to the other one. */
export function useSiggeMode(): ModeSwitch {
	const value = useContext(ModeContext)
	if (!value) throw new Error("useSiggeMode används utanför SigishundShell")
	return value
}

// The knock, in milliseconds: the old page hangs under the ceiling, the new one rises and touches
// it, stands still a moment (Newton's cradle), then the old one is knocked out at three times the
// speed the new one rises at, growing towards the viewer like the photos do.
const HANG = 180
const CONTACT = 420
const RELEASE = 520
const END = 750
// The new page rises 85 % of a height in END - RELEASE; the old one leaves 120 % at three times that.
const OUT = RELEASE + Math.round((1.2 / (3 * 0.85)) * (END - RELEASE))
// Both pages hang at 85 %, 24 px under the top edge, with the photos' 16 px between them.
const SMALL = 0.85
const CEILING = 24
const GAP = 16

// Every frame of the knock also pins the browser's own crossfade (opacity and the
// plus-lighter blend) so only the knock is seen.
const STILL = { opacity: 1, mixBlendMode: "normal", transformOrigin: "50% 0" }

function knock(background: string) {
	const root = document.documentElement
	const at = (ms: number) => ms / END
	const hung = `translateY(${CEILING}px) scale(${SMALL})`
	root.animate([{ backgroundColor: background }, { backgroundColor: background }], {
		duration: END,
		pseudoElement: "::view-transition",
	})
	root.animate(
		[
			{ ...STILL, zIndex: 1, offset: 0, transform: "translateY(0) scale(1)", easing: "ease-in-out" },
			{ ...STILL, zIndex: 1, offset: at(HANG), transform: hung },
			{ ...STILL, zIndex: 1, offset: at(RELEASE), transform: hung, easing: "ease-in" },
			{ ...STILL, zIndex: 1, offset: at(OUT), transform: "translateY(-120%) scale(1.15)" },
			{ ...STILL, zIndex: 1, offset: 1, transform: "translateY(-120%) scale(1.15)" },
		],
		{ duration: END, fill: "both", pseudoElement: "::view-transition-old(root)" },
	)
	const touching = `translateY(calc(${SMALL * 100}% + ${CEILING + GAP}px)) scale(${SMALL})`
	root.animate(
		[
			{ ...STILL, offset: 0, transform: `translateY(100%) scale(${SMALL})` },
			{ ...STILL, offset: at(HANG), transform: `translateY(100%) scale(${SMALL})`, easing: "ease-out" },
			{ ...STILL, offset: at(CONTACT), transform: touching },
			{ ...STILL, offset: at(RELEASE), transform: touching, easing: "ease-in-out" },
			{ ...STILL, offset: 1, transform: "translateY(0) scale(1)" },
		],
		{ duration: END, fill: "both", pseudoElement: "::view-transition-new(root)" },
	)
}

export function SigishundShell({
	initialMode,
	className,
	children,
}: {
	initialMode: ColorMode | null
	className: string
	children: ReactNode
}) {
	const [stored, setStored] = useStoredMode(MODE_KEYS.sigishund, null, initialMode)
	// Without a stored mode the page follows the system's, which only the browser knows.
	const [system, setSystem] = useState<ColorMode>("light")
	useLayoutEffect(() => {
		const query = window.matchMedia("(prefers-color-scheme: dark)")
		const read = () => setSystem(query.matches ? "dark" : "light")
		read()
		query.addEventListener("change", read)
		return () => query.removeEventListener("change", read)
	}, [])
	const mode = stored ?? system
	const knocking = useRef(false)

	// The scrollbar's reserved strip is painted by <html>, outside the theme scope, so it gets the
	// scope's background; in the same commit as a mode change, so the knock's snapshots have it too.
	useLayoutEffect(() => {
		const scope = document.querySelector<HTMLElement>('[data-theme="sigishund"]')
		if (!scope) return
		const html = document.documentElement
		html.style.backgroundColor = getComputedStyle(scope).backgroundColor
		return () => {
			html.style.backgroundColor = ""
		}
	}, [mode])

	const toggle = () => {
		const next: ColorMode = mode === "dark" ? "light" : "dark"
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
		if (reduce || !document.startViewTransition) {
			setStored(next)
			return
		}
		// A click while the page is being knocked waits for the knock to land.
		if (knocking.current) return
		knocking.current = true
		const transition = document.startViewTransition(() => flushSync(() => setStored(next)))
		void transition.finished.finally(() => {
			knocking.current = false
		})
		transition.ready
			.then(() => {
				const scope = document.querySelector<HTMLElement>('[data-theme="sigishund"]')
				knock(scope ? getComputedStyle(scope).backgroundColor : "transparent")
			})
			.catch((error: unknown) => {
				// A skipped transition still switches the mode, only without the knock.
				if (!(error instanceof DOMException && error.name === "AbortError")) throw error
			})
	}

	return (
		<ThemeScope theme="sigishund" mode={stored ?? undefined} className={className}>
			<ModeContext.Provider value={{ mode, toggle }}>{children}</ModeContext.Provider>
		</ThemeScope>
	)
}
