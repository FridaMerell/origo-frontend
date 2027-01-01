import type { Metadata } from "next"
import { TENANTS } from "@/app/lib/tenant"
import { JsonLd, pageMetadata, webPage } from "@/app/components/ui/JsonLd"
import MoonPhoto from "../ui/MoonPhoto"

const title = `Månfoto | ${TENANTS.caelus.name}`
const description = "När och var månen går upp och ner, och i vilket ljus."

export const metadata: Metadata = {
	title,
	description,
	...pageMetadata({ path: "/manfoto", app: "caelus", title, description }),
}

/** Månfoto: månens upp- och nedgångar de kommande 30 dagarna, för fotografering. */
export default function MoonPhotoPage() {
	return (
		<main className='flex min-h-0 flex-1 flex-col'>
			<JsonLd
				data={webPage({
					app: "caelus",
					path: "/manfoto",
					name: "Månfoto",
					description: "När och var månen går upp och ner, och i vilket ljus.",
				})}
			/>
			<h1 className='sr-only'>Månfoto</h1>
			<MoonPhoto />
		</main>
	)
}
