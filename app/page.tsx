import type { Metadata } from "next";
import RootHome from "./root-home";
import { TENANTS, type TenantId } from "@/app/lib/tenant";
import { JsonLd, PERSON_REF, WEBSITE_REF, pageMetadata, webApplication } from "@/app/components/ui/JsonLd";

const title = "Fåvitsko – Origo och dess webbapplikationer";
const description = "Samlingsapplikation för en radda appar med helt skilda användningsområden";

export const metadata: Metadata = {
  title,
  description,
  ...pageMetadata({ path: "/", title, description }),
};

const jsonLd = {
  "@graph": [
    { ...WEBSITE_REF, inLanguage: "sv", publisher: { "@id": PERSON_REF["@id"] } },
    PERSON_REF,
    {
      "@type": "ItemList",
      name: "Webbapplikationer",
      itemListElement: (Object.keys(TENANTS) as TenantId[]).map((app, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: webApplication(app),
      })),
    },
  ],
};

export default function RootPage() {
  return (
    <>
      <JsonLd data={jsonLd} />
      <RootHome />
    </>
  );
}
