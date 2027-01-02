import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAnnouncementOptions, verifySession } from "@/app/lib/dal";
import { UtskickView } from "./utskick-view";

export const metadata: Metadata = {
  title: "Utskick | Fåvitsko",
  description: "Skicka en notifikation till alla användare.",
};

export default async function UtskickPage() {
  const { user } = await verifySession();
  if (!user.is_superuser) notFound();
  return <UtskickView options={await getAnnouncementOptions()} />;
}
