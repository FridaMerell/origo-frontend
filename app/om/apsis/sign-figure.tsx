import { sharedOrigoJson } from "@/app/lib/api-client"
import { APSIS_ENDPOINTS } from "@/app/lib/config"
import type { ApsisPlace, ApsisPost } from "@/app/lib/dal"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import SignView from "./sign-view"

// Skultuna kyrka, som Apsis startsida också visar.
const POST_ID = 18

const readJson = sharedOrigoJson({ revalidate: 86400 })

/** En kyrka ur samlingen som sin skylt, med uppgifterna ur Svenska kyrkans register. */
export default async function SignFigure() {
	const post = (await readJson(`${APSIS_ENDPOINTS.posts}${POST_ID}/`)) as ApsisPost | null
	if (!post?.svenska_kyrkan_place_id) return null
	const place = (await readJson(APSIS_ENDPOINTS.place(post.svenska_kyrkan_place_id))) as ApsisPlace | null
	if (!place) return null

	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='apsis'
				data-mode='light'
				className={`${TENANT_FONTS.apsis} rounded-2xl border border-border bg-bg p-5 font-body text-text sm:p-7`}>
				<SignView post={post} place={place} />
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Raderna ur registren på Apsis skylt för {post.name || place.name}. Källa{" "}
				<span id='kalla-1'>
					1 är{" "}
					<a href={place.url || "https://www.svenskakyrkan.se"} target='_blank' rel='noreferrer' className='underline underline-offset-4'>
						Svenska kyrkans uppgifter om kyrkan
					</a>
				</span>{" "}
				och{" "}
				<span id='kalla-2'>
					2{" "}
					<a href='https://api.svenskakyrkan.se/doc/kyrkobyggnadsregistret/' target='_blank' rel='noreferrer' className='underline underline-offset-4'>
						Kyrkobyggnadsregistret
					</a>
				</span>
				.
			</figcaption>
		</figure>
	)
}
