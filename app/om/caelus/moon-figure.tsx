import MoonPhoto from "@/app/caelus/ui/MoonPhoto"
import CaelusFrame from "./caelus-frame"

/** Caelus Månfoto som det ser ut i appen, för de kommande 30 dagarna. */
export default function MoonFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<CaelusFrame className='flex h-[34rem] flex-col'>
				<MoonPhoto />
			</CaelusFrame>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Månfoto i Caelus, räknat med Astronomy Engine för Uppsala från i dag. Dagarna med bra tillfällen är
				understrukna, och det går att klicka sig mellan dem.
			</figcaption>
		</figure>
	)
}
