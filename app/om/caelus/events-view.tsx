"use client"

import { useMemo } from "react"
import { UPPSALA } from "@/app/caelus/ui/SkyChart"
import { eventsAround, sameDay } from "@/app/caelus/ui/sky/events"
import type { MeteorShower } from "@/app/lib/dal/caelus"
import { formatDayMonth } from "@/app/lib/formatters"

/**
 * Caelus händelselista sedd från Uppsala: de åtta första händelserna efter en fast tidpunkt,
 * räknade med appens egen kod och satta som i appens händelsepanel.
 */
export default function EventsView({ time, meteorShowers }: { time: string; meteorShowers: MeteorShower[] }) {
	const coming = useMemo(() => {
		const at = new Date(time)
		return eventsAround(new Date(at.getFullYear(), 0, 1), UPPSALA, meteorShowers)
			.filter(event => event.time > at.getTime() && !sameDay(event.time, at.getTime()))
			.slice(0, 8)
	}, [time, meteorShowers])

	return (
		<section aria-label='Händelser på himlen' className='px-4 pb-3 pt-4 sm:px-5'>
			<h4 className='font-display text-xl italic text-text'>Händelser</h4>
			<dl className='mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 text-sm'>
				{coming.map(event => (
					<div key={`${event.time}:${event.title}`} className='col-span-2 grid grid-cols-subgrid py-0.5'>
						<dt className='italic text-text-muted'>{formatDayMonth(event.time)}</dt>
						<dd>
							<span className='text-text'>{event.title}</span>
							{event.detail && <span className='block text-text-muted'>{event.detail}</span>}
						</dd>
					</div>
				))}
			</dl>
		</section>
	)
}
