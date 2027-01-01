import type { Metadata } from "next";
import OmView from "./om-view";
import { JsonLd, PERSON_REF, pageMetadata, webPage } from "@/app/components/ui/JsonLd";

const title = "Om Fåvitsko – ett hobbyprojekt av Frida Merell";
const description = "Vad Origo är och vad som finns bakom inloggningen.";

export const metadata: Metadata = {
  title,
  description,
  ...pageMetadata({ path: "/om", title, description }),
};

export default function AboutPage() {
  return (
    <>
      <JsonLd data={webPage({ type: "AboutPage", path: "/om", name: title, description, about: PERSON_REF })} />
      <OmView />
    </>
  );
}
