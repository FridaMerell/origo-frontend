import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getApsisPlace } from "@/app/actions/apsis";
import { getApsisPost, type ApsisPlace, type ApsisPost } from "@/app/lib/dal";
import { JsonLd, breadcrumbList, pageMetadata, pageUrl, webPage } from "@/app/components/ui/JsonLd";
import { fileProxyUrl } from "@/app/lib/files";
import PostView from "./post-view";

// Metadata och sidan läser samma plats; ett anrop per förfrågan.
const loadPlace = cache((placeId: string) => getApsisPlace(placeId));

async function loadChurch(id: string) {
  const post = await getApsisPost(id);
  const place = post?.svenska_kyrkan_place_id ? await loadPlace(post.svenska_kyrkan_place_id) : null;
  return { post, place };
}

const churchName = (post: ApsisPost | null) => post?.name || "Okänd kyrka";

// Kommun och län ur Svenska kyrkans platsdata, t.ex. "Västerås kommun, Västmanlands län".
const locality = (place: ApsisPlace | null) =>
  [place?.municipality, place?.county].filter(Boolean).join(", ");

// Sökmotorer visar runt 155 tecken; längre text kapas vid närmaste ord.
function clip(text: string, max = 155): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, flat.lastIndexOf(" ", max - 1))} …`;
}

// Fotografens egen kommentar; "Absidfoto" och namnet är bara platshållare,
// samma regel som startsidan använder.
const ownComment = (post: ApsisPost | null) =>
  post?.content && post.content !== post.name && post.content !== "Absidfoto" ? post.content : "";

function churchDescription(post: ApsisPost | null, place: ApsisPlace | null): string {
  const name = churchName(post);
  const where = locality(place);
  const lead = post && !post.has_apsis
    ? `${name}${where ? `, ${where}` : ""}, är en kyrka utan absid.`
    : where ? `Absiden i ${name}, ${where}.` : `Absiden i ${name}, ur Apsis samling av kyrkoabsider.`;
  const more = place?.short_description || ownComment(post);
  return clip(more ? `${lead} ${more}` : lead);
}

// Första bilden som en absolut adress att dela. Lagringen är inte öppen, så
// adressen går via filproxyn på appens egen domän, som sidan själv visar den.
const photo = (post: ApsisPost | null) => {
  const file = post?.files?.[0];
  return file ? { url: pageUrl(fileProxyUrl(file.url), "apsis") } : undefined;
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { post, place } = await loadChurch(id);
  if (!post) notFound();
  const name = churchName(post);
  const subject = post?.has_apsis === false ? "utan absid" : "absid";
  const title = place?.municipality ? `${name}, ${place.municipality} – ${subject} | Apsis` : `${name} – ${subject} | Apsis`;
  const description = churchDescription(post, place);
  const image = photo(post);
  return {
    title,
    description,
    ...pageMetadata({
      path: `/kyrka/${id}`,
      app: "apsis",
      title,
      description,
      image: image ? { url: image.url, alt: name } : undefined,
    }),
  };
}

export default async function ApsisPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { post, place } = await loadChurch(id);
  if (!post) notFound();
  const name = churchName(post);
  const image = photo(post);
  const geo = place && place.latitude != null && place.longitude != null
    ? { "@type": "GeoCoordinates", latitude: place.latitude, longitude: place.longitude }
    : null;
  const address = place && (place.address || place.city)
    ? {
        "@type": "PostalAddress",
        ...(place.address ? { streetAddress: place.address } : {}),
        ...(place.postal_code ? { postalCode: place.postal_code } : {}),
        ...(place.city ? { addressLocality: place.city } : {}),
        ...(place.county ? { addressRegion: place.county } : {}),
        addressCountry: "SE",
      }
    : null;
  return (
    <>
      <JsonLd
        data={webPage({
          app: "apsis",
          path: `/kyrka/${id}`,
          name,
          description: churchDescription(post, place),
          breadcrumb: breadcrumbList("apsis", [{ name, path: `/kyrka/${id}` }]),
          ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: image.url, caption: name } } : {}),
          about: {
            "@type": "Church",
            name,
            ...(image ? { image: image.url } : {}),
            ...(place?.short_description ? { description: place.short_description } : {}),
            ...(place?.url ? { sameAs: place.url } : {}),
            ...(address ? { address } : {}),
            ...(geo ? { geo } : {}),
          },
        })}
      />
      <PostView post={post} place={place} />
    </>
  );
}
