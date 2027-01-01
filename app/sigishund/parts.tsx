"use client"

import Link from "next/link"
import { type FormEvent, type ReactNode, useState } from "react"
import { Button } from "@/app/components/ui/Button"
import { Drawer } from "@/app/components/ui/Drawer"
import { Field, fieldInputClass } from "@/app/components/form/Field"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { setSiggePhotoDate } from "./_actions"
import { logout } from "@/app/actions/auth"
import { PushControls } from "@/app/components/ui/PushControls"
import { fetchStoredFile } from "@/app/lib/files"
import { useSiggeMode } from "./sigishund-shell"

// Delar som startsidan och tidslinjen har gemensamt.

// Sidorna ritas i ett designutrymme med fast bredd som skalas till fönstrets: 1920 px, och under
// MOBILE_BELOW 390 px.
export const MOBILE_BELOW = 768

// Menu items hang from the top edge and hang 8 px lower under the pointer; the pseudo-element keeps
// the pointer on the item across the gap the drop opens.
export const HANG =
	"relative top-0 no-underline transition-[top] duration-150 ease-out before:absolute before:inset-x-0 before:-top-2 before:h-2 before:content-[''] hover:top-2 focus-visible:top-2 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring motion-reduce:transition-none motion-reduce:hover:top-0 motion-reduce:focus-visible:top-0"
export const SIDEWAYS = "whitespace-nowrap leading-[1.6] text-accent hover:text-accent-hover [writing-mode:vertical-rl]"

// Väntan: en tunn ring som växer från ramens mitt ut mot kanterna och tonar bort, om och om igen.
export function LoadingRing() {
	return (
		<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center motion-reduce:hidden">
			<span className="block aspect-square w-1/2 animate-ping rounded-full border border-accent" />
		</span>
	)
}

// Dagen i den lokala tiden, som "2015-05-13".
function isoDay(date: Date) {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

/**
 * Fältet där en inloggad sätter dagen för en bild vars fil inte säger när den togs (till exempel
 * från Snapchat). Pilarna i fältet ändrar dagen och bläddrar inte i förstoringen.
 */
export function DateForm({ id, onSaved }: { id: number; onSaved: (photo: SiggePhoto) => void }) {
	const [day, setDay] = useState("")
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<string | null>(null)

	async function save(event: FormEvent) {
		event.preventDefault()
		setSaving(true)
		setError(null)
		try {
			const result = await setSiggePhotoDate(id, day)
			if (!result.photo) throw new Error(result.error ?? "servern svarade inte med bilden")
			onSaved(result.photo)
		} catch (failure) {
			setError(`Dagen kunde inte sparas: ${(failure as Error).message}`)
		} finally {
			setSaving(false)
		}
	}

	return (
		<form
			onSubmit={event => void save(event)}
			onKeyDown={event => {
				if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation()
			}}
			className="mt-3 flex flex-wrap items-end gap-3">
			<Field label="Dagen bilden togs">
				<input
					type="date"
					required
					min="2011-12-11"
					max={isoDay(new Date())}
					value={day}
					onChange={event => setDay(event.target.value)}
					className={fieldInputClass}
				/>
			</Field>
			<Button type="submit" variant="accent" size="sm" disabled={saving || !day}>
				{saving ? "Sparar dagen" : "Spara dagen"}
			</Button>
			{error && (
				<p role="alert" className="w-full text-sm text-danger">
					{error}
				</p>
			)}
		</form>
	)
}

/** Vågfiltren, ett per id: ett neutralt grått under ringens karta, som böjer bilden (ripple.ts). */
export function WaveFilters({ ids, ripple }: { ids: readonly string[]; ripple: string }) {
	return (
		<svg aria-hidden="true" width="0" height="0" className="absolute">
			{ids.map(id => (
				<filter
					key={id}
					id={id}
					x="0"
					y="0"
					width="1"
					height="1"
					primitiveUnits="userSpaceOnUse"
					colorInterpolationFilters="sRGB">
					<feFlood floodColor="rgb(128,128,128)" result="stilla" />
					<feImage id={`${id}-ring`} href={ripple} preserveAspectRatio="none" result="ring" />
					<feComposite in="ring" in2="stilla" operator="over" result="karta" />
					<feDisplacementMap
						id={`${id}-bend`}
						in="SourceGraphic"
						in2="karta"
						scale="0"
						xChannelSelector="R"
						yChannelSelector="G"
					/>
				</filter>
			))}
		</svg>
	)
}

// Ett giltigt datum ur EXIF, eller null.
export function validDate(value: unknown): Date | null {
	return value instanceof Date && !Number.isNaN(value.getTime()) ? value : null
}

/** Dagen bilden togs, ur början av den sparade filen, där EXIF ligger; null om filen inte säger det. */
export async function readTakenDate(url: string): Promise<Date | null> {
	try {
		const { default: exifr } = await import("exifr")
		const response = await fetchStoredFile(url, { headers: { Range: "bytes=0-65535" } })
		if (!response.ok) throw new Error(`servern svarade ${response.status}`)
		const tags = await exifr.parse(await response.arrayBuffer(), ["DateTimeOriginal"])
		return validDate(tags?.DateTimeOriginal)
	} catch (error) {
		// Bilden visas ändå, utan datum; orsaken står i konsolen.
		console.error(`Datumet kunde inte läsas ur ${url}:`, error)
		return null
	}
}

// Serverns dag ("2015-05-13") som ett datum i den lokala tiden.
export function serverDay(value: string): Date | null {
	const [year, month, day] = value.split("-").map(Number)
	return validDate(new Date(year, month - 1, day))
}

/**
 * Logotypen till vänster och de liggande orden till höger, i designutrymmet. `upload` är
 * startsidans ord för att lägga in bilder, först bland orden för inloggade.
 */
export function SiggeNav({
	mobile,
	signedIn,
	current,
	upload,
}: {
	mobile: boolean
	signedIn: boolean
	current: "start" | "tidslinje"
	upload?: ReactNode
}) {
	const { mode, toggle: toggleMode } = useSiggeMode()
	const sideways = `${SIDEWAYS} ${mobile ? "text-[16px]" : "text-[24px]"}`
	return (
		<nav aria-label="Meny">
			<Link
				href="/"
				aria-label="Sigge, till startsidan"
				aria-current={current === "start" ? "page" : undefined}
				className={`${HANG} absolute! left-0 flex flex-col items-center text-text ${mobile ? "w-14 pt-3" : "w-39 pt-6"}`}>
				<span className="block aspect-[468/515] w-full bg-(image:--sigishund-logo) bg-contain bg-no-repeat" />
				<span
					aria-hidden="true"
					className={`whitespace-nowrap leading-[1.5] [writing-mode:vertical-rl] ${mobile ? "mt-1.5 text-[28px]" : "mt-3 text-[64px]"}`}>
					Sigge
				</span>
			</Link>
			{/* Inset from the right edge so the sideways words are never cut by it. */}
			<div className={`absolute flex flex-col ${mobile ? "right-3 top-3 gap-4" : "right-8 top-6 gap-8"}`}>
				{signedIn && upload}
				<Link
					href="/tidslinje"
					aria-current={current === "tidslinje" ? "page" : undefined}
					className={`${HANG} ${sideways}`}>
					Tidslinje
				</Link>
				{signedIn ? (
					<>
						<Drawer
							trigger="Notiser"
							triggerVariant="unstyled"
							triggerClassName={`${HANG} ${sideways} cursor-pointer`}
							title="Notiser">
							<div className="flex flex-wrap gap-x-6 gap-y-3 text-[18px]">
								<PushControls
									item="cursor-pointer text-accent transition-colors duration-150 hover:text-accent-hover disabled:opacity-50 motion-reduce:transition-none"
									note="w-full text-text"
								/>
							</div>
						</Drawer>
						<button
							type="button"
							onClick={() => void logout().then(() => window.location.reload())}
							className={`${HANG} ${sideways} cursor-pointer`}>
							Logga ut
						</button>
					</>
				) : (
					<Link href="/login" className={`${HANG} ${sideways}`}>
						Logga in
					</Link>
				)}
				<button type="button" onClick={toggleMode} className={`${HANG} ${sideways} cursor-pointer`}>
					{mode === "dark" ? "Ljust" : "Mörkt"}
				</button>
			</div>
		</nav>
	)
}
