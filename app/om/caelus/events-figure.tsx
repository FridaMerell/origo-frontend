import { getMeteorShowers } from "@/app/lib/dal/caelus"
import CaelusFrame from "./caelus-frame"
import EventsView from "./events-view"
import { TIME } from "./time"

/** Händelserna på himlen efter stjärnkartans kväll, med meteorregnen ur IMO:s lista. */
export default async function EventsFigure() {
	const meteorShowers = await getMeteorShowers()
	return (
		<figure className='flex flex-col gap-3'>
			<CaelusFrame>
				<EventsView time={TIME} meteorShowers={meteorShowers} />
			</CaelusFrame>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				De åtta första händelserna efter den 15 januari 2027 sedda från Uppsala, som Caelus räknar fram dem.
				Meteorregnens maximum kommer ur IMO:s lista.
			</figcaption>
		</figure>
	)
}
