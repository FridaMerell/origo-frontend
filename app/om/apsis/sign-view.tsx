"use client"

import { SignFacts } from "@/app/apsis/ui/Sign"
import { SOURCE, buildingFacts } from "@/app/apsis/kyrka/[id]/post-view"
import type { ApsisPlace, ApsisPost } from "@/app/lib/dal"

/**
 * Kyrkans skylt som Apsis sätter den, med bara raderna ur Svenska kyrkans två register:
 * namnet mellan dubbla linjer och faktatabellen. Källorna står i figurens bildtext.
 */
export default function SignView({ post, place }: { post: ApsisPost; place: ApsisPlace }) {
	const name = post.name || place.name
	const facts = (
		[
			["Församling", place.owner_name ?? "", SOURCE.church],
			...(place.building ? buildingFacts(place.building).map(([label, value]) => [label, value, SOURCE.building]) : []),
			["Att se", place.tags.join(", "), SOURCE.church],
		] as Array<[string, string, number?]>
	).filter(([, value]) => value)
	return (
		<article lang='sv' className='text-text'>
			<header className='border-y-4 border-double border-text py-4 text-center'>
				<h4 className='font-display text-lg font-semibold uppercase tracking-widest text-text'>{name}</h4>
			</header>
			<SignFacts className='mt-5 text-base leading-7 text-text-muted' facts={facts} />
		</article>
	)
}
