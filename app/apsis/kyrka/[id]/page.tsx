import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getApsisPlace } from "@/app/actions/apsis";
import { getApsisPost } from "@/app/lib/dal";
import { JsonLd, pageMetadata, webPage } from "@/app/components/ui/JsonLd";
import PostView from "./post-view";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await getApsisPost(id);
  const title = `${post?.name || "Okänd kyrka"} | Apsis`;
  const description = "En kyrkoabsid ur samlingen.";
  return {
    title,
    description,
    ...pageMetadata({ path: `/kyrka/${id}`, app: "apsis", title, description }),
  };
}

export default async function ApsisPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getApsisPost(id);
  if (!post) notFound();
  const place = post.svenska_kyrkan_place_id ? await getApsisPlace(post.svenska_kyrkan_place_id) : null;
  const name = post.name || "Okänd kyrka";
  return (
    <>
      <JsonLd
        data={webPage({
          app: "apsis",
          path: `/kyrka/${id}`,
          name,
          description: "En kyrkoabsid ur samlingen.",
          about: { "@type": "Church", name },
        })}
      />
      <PostView post={post} place={place} />
    </>
  );
}
