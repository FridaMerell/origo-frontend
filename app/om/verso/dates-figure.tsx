"use client"

import type { DatePrecision, HistoryEvent } from "@/app/lib/dal"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { HistoryTimeline } from "@/app/verso/historia/timeline"

// Fem händelser på 1920-talet, en för varje hur exakt ett datum kan vara. Rubrikerna
// säger hur mycket som är känt; tidslinjen skriver resten själv.
const EXAMPLES: { title: string; date: string; precision: DatePrecision }[] = [
	{ title: "Bara decenniet är känt", date: "1920-01-01", precision: "decade" },
	{ title: "Datumet är känt", date: "1923-06-14", precision: "day" },
	{ title: "Månaden är känd", date: "1925-09-01", precision: "month" },
	{ title: "Året är känt", date: "1927-01-01", precision: "year" },
	{ title: "Året är ungefärligt", date: "1928-01-01", precision: "circa" },
]

const EVENTS: HistoryEvent[] = EXAMPLES.map((example, index) => ({
	id: String(index),
	house: "exempel",
	author: null,
	title: example.title,
	description: "",
	date_start: example.date,
	date_end: null,
	date_precision: example.precision,
	place: "",
	lat: null,
	lng: null,
	source: "",
	transcript: "",
	people: [],
	photos: [],
	created_at: "",
	updated_at: "",
}))

const nothing = () => {}

/** En bit av Versos tidslinje: samma decennium med fem olika säkra datum. */
export default function DatesFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='verso'
				data-mode='light'
				className={`${TENANT_FONTS.verso} rounded-2xl border border-border bg-bg p-4 font-body text-text sm:p-6`}>
				<HistoryTimeline
					photos={[]}
					events={EVENTS}
					people={[]}
					allPhotos={[]}
					documents={[]}
					onOpenPhoto={nothing}
					onOpenEvent={nothing}
					onOpenDocument={nothing}
				/>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Versos tidslinje med fem händelser från 1920-talet, var och en så exakt daterad som rubriken
				säger. Marginalen visar året, &quot;ca&quot; eller &quot;Okänt år&quot;, och dag och månad står bara
				där de är kända.
			</figcaption>
		</figure>
	)
}
