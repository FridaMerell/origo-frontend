import { getMeteorShowers } from "@/app/lib/dal/caelus"
import CaelusFrame from "./caelus-frame"
import SkyView from "./sky-view"
import { TIME } from "./time"

/** Caelus stjärnkarta över Uppsala en januarikväll. */
export default async function SkyFigure() {
	const meteorShowers = await getMeteorShowers()
	return (
		<figure className='flex flex-col gap-3'>
			<CaelusFrame>
				<SkyView time={TIME} meteorShowers={meteorShowers} />
			</CaelusFrame>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Himlen mot söder från Uppsala den 15 januari 2027 klockan 21, med stjärnbildernas svenska namn,
				ritad med Caelus egen kartkod.
			</figcaption>
		</figure>
	)
}
