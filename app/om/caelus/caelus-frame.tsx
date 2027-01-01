"use client"

import type { ReactNode } from "react"
import { useDarkMode } from "@/app/caelus/ui/CaelusTheme"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"

/** Ramen kring en Caelus-figur, i Caelus tema och i det läge appen själv skulle visa. */
export default function CaelusFrame({ className = "", children }: { className?: string; children: ReactNode }) {
	const dark = useDarkMode()
	return (
		<div
			data-theme='caelus'
			data-mode={dark ? "dark" : "light"}
			className={`${TENANT_FONTS.caelus} overflow-hidden rounded-2xl border border-border bg-bg font-body text-base text-text ${className}`}>
			{children}
		</div>
	)
}
