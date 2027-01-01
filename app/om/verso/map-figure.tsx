import Image from "next/image"
import foton from "./foton-jader.png"
import karta from "./karta-jader.webp"

/** Skärmbilder ur Versos historiska karta: Jäder socken med Häradsekonomiska kartan och socknens foton. */
export default function MapFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div data-theme='verso' data-mode='light' className='flex flex-col gap-3'>
				<Image
					src={karta}
					alt='Häradsekonomiska kartan över trakten kring Sundbyholm, lagd över dagens karta med ett reglage mellan då och nu'
					sizes='(min-width: 80rem) 40vw, 100vw'
					className='h-auto w-full rounded-2xl border border-border'
				/>
				<Image
					src={foton}
					alt='Foton från Jäder socken ur K-samsök, med filter på ämnesord'
					sizes='(min-width: 80rem) 40vw, 100vw'
					className='h-auto w-full rounded-2xl border border-border'
				/>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Versos historiska karta över trakten kring Sundbyholm i Jäder socken, med Häradsekonomiska kartan över
				dagens karta och ett reglage mellan då och nu. Under den socknens 819 foton ur K-samsök, med filter på
				ämnesord.
			</figcaption>
		</figure>
	)
}
