import { getCurrentUser } from "@/app/lib/dal/auth"
import { getTimelineSiggePhotos, SELECTION } from "@/app/lib/dal/sigishund"
import { Timeline } from "./timeline"
import { pageMetadata } from "@/app/components/ui/JsonLd"

const title = "Tidslinje | Sigishund"

export const metadata = { title, ...pageMetadata({ path: "/tidslinje", app: "sigishund", title }) }

// Arkivet i tidsordning. Sidan är publik som startsidan; fler bilder hämtas när man rullar.
export default async function TidslinjePage() {
	const [first, user] = await Promise.all([getTimelineSiggePhotos(1, SELECTION), getCurrentUser()])
	return (
		<main className="flex-1">
			<Timeline photos={first.photos} more={first.more} signedIn={user !== null} />
		</main>
	)
}
