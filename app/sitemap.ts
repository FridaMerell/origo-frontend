import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getApsisPosts } from "@/app/lib/dal";
import { getTempusSpeciesCategoriesAll } from "@/app/lib/dal/tempus/species";
import { resolveTenant, TENANTS, type TenantId } from "@/app/lib/tenant";

// Sidorna som går att nå utan inloggning, per värd. Hålls skild från
// publicPaths i tenant.ts: där står även sökvägar som inte är sidor (Caelus
// statiska /data-filer) och prefix utan egen sida (Apsis /kyrka).
const PAGES: Record<TenantId, string[]> = {
  verso: ["/"],
  flux: ["/"],
  tempus: ["/", "/taxa", "/utforska"],
  opus: ["/"],
  apsis: ["/", "/wall-of-shame"],
  caelus: ["/", "/om-caelus", "/manfoto"],
  sigishund: ["/"],
};
const ORIGO_PAGES = [
  "/",
  "/om",
  ...(Object.keys(TENANTS) as TenantId[]).map((app) => `/om/${app}`),
  "/integritet",
];

// Sidor med id i adressen, hämtade från samma lista som appens egna sidor läser.
async function dynamicPages(tenant: TenantId): Promise<string[]> {
  if (tenant === "apsis") return (await getApsisPosts()).map((post) => `/kyrka/${post.id}`);
  // Kategorisidorna; artsidorna nås via länkarna på dem.
  if (tenant === "tempus")
    return (await getTempusSpeciesCategoriesAll())
      .filter((category) => category.taxon_id)
      .map((category) => `/taxa/${category.taxon_id}`);
  return [];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const tenant = resolveTenant(host.split(":")[0]);

  const paths = tenant ? [...PAGES[tenant], ...(await dynamicPages(tenant))] : ORIGO_PAGES;
  return paths.map((path) => ({ url: `${protocol}://${host}${path === "/" ? "" : path}` }));
}
