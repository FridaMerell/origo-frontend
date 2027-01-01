import type { Metadata } from "next";
import { getApsisPlaceSummaries } from "@/app/actions/apsis";
import { getApsisPosts } from "@/app/lib/dal";
import { JsonLd, pageMetadata, webApplication } from "@/app/components/ui/JsonLd";
import HomeView from "./home-view";

const title = "Absider | Apsis";
const description = "En bildsamling av kyrkoabsider.";

export const metadata: Metadata = {
  title,
  description,
  ...pageMetadata({ path: "/", app: "apsis", title, description }),
};

export default async function ApsisPage() {
  const posts = await getApsisPosts();
  // What Svenska kyrkan says about each connected church, keyed by place ID.
  const places = await getApsisPlaceSummaries(posts.map((post) => post.svenska_kyrkan_place_id));
  return (
    <>
      <JsonLd data={webApplication("apsis")} />
      <HomeView places={places} />
    </>
  );
}
