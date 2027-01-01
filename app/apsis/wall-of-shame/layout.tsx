import type { ReactNode } from "react"
import { pageMetadata } from "@/app/components/ui/JsonLd"

// Sidan är en klientkomponent och kan inte exportera metadata, så canonical och
// Open Graph sätts här, där Next lägger dem i <head>.
const title = "Kyrkor utan absid | Apsis"
const description = "Kyrkorna i samlingen som saknar absid, med ett foto av varje."

export const metadata = {
	title,
	description,
	...pageMetadata({ path: "/wall-of-shame", app: "apsis", title, description }),
}

export default function WallOfShameLayout({ children }: { children: ReactNode }) {
	return children
}
