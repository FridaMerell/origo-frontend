import { ApseDrawing } from "@/app/apsis/ui/ApseDrawing"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"

/**
 * Wall of shames rubrik som Apsis sätter den på bred skärm: rubriken och texten
 * till vänster, ritningen av kyrkan utan absid till höger, mellan dubbla linjer.
 */
export default function ShameFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='apsis'
				data-mode='light'
				className={`${TENANT_FONTS.apsis} rounded-2xl border border-border bg-bg p-5 font-body text-text sm:p-7`}>
				<header
					lang='sv'
					className='grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-5 border-y-4 border-double border-text py-5'>
					<h4 className='font-display text-lg font-semibold uppercase tracking-widest text-text'>Wall of shame</h4>
					<ApseDrawing withApse={false} className='w-full' />
				</header>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Wall of shame i Apsis: koret slutar i en rak vägg.
			</figcaption>
		</figure>
	)
}
