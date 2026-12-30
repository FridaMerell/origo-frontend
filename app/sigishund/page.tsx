import { getCurrentUser } from "@/app/lib/dal/auth"
import { getPhotoOfTheDay, getRandomSiggePhotos } from "@/app/lib/dal/sigishund"
import { Knuff } from "./knuff"
import { JsonLd, webApplication } from "@/app/components/ui/JsonLd"

// Today's photo plus twelve picked at random fill the three queues.
const SELECTION = 12

// Sidan är publik; bara inloggade kan lägga in bilder.
export default async function SigishundPage() {
	const [today, photos, user] = await Promise.all([
		getPhotoOfTheDay(),
		getRandomSiggePhotos(SELECTION),
		getCurrentUser(),
	])

	return (
		<main className="flex-1">
			<JsonLd data={webApplication("sigishund")} />
			<Knuff today={today?.photo ?? null} photos={photos} signedIn={user !== null} />
		</main>
	)
}
