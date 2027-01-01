import { takenCaption, yearsOn } from "@/app/sigishund/age"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"

/**
 * Två bilder ur tidslinjen som Sigishund ställer upp dem: rutan, året och åldern på
 * sidan vid årets första bild, och bildtexten under med dagen och åldern. Texterna är
 * appens egna, uträknade ur dagarna; rutorna står tomma som en bild som inte har kommit.
 */

const PHOTOS = [
	{ taken: new Date(2012, 0, 5), aspect: "aspect-[3/2]", width: "w-40" },
	{ taken: new Date(2015, 4, 13), aspect: "aspect-[2/3]", width: "w-20" },
]

export default function AgeFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='sigishund'
				data-mode='light'
				className={`${TENANT_FONTS.sigishund} flex flex-wrap items-end gap-x-10 gap-y-6 rounded-2xl border border-border bg-bg p-5 font-body text-text sm:p-7`}>
				{PHOTOS.map(({ taken, aspect, width }) => (
					<div key={taken.getTime()} className='flex flex-col'>
						<div className='flex items-start gap-3'>
							<span aria-hidden className={`block bg-surface-2 ${aspect} ${width}`} />
							<span className='whitespace-nowrap text-[16px] leading-[1.6] text-accent [writing-mode:vertical-rl]'>
								{taken.getFullYear()}, {yearsOn(taken)}
							</span>
						</div>
						<span className='mt-2 block text-[14px] leading-5'>{takenCaption(taken)}</span>
					</div>
				))}
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Två bilder i tidslinjen. Dagen kommer ur filens EXIF och åldern räknas från den 11 december 2011.
			</figcaption>
		</figure>
	)
}
