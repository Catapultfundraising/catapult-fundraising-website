import { notFound } from "next/navigation";
import { LocationPage } from "@/components/location-page";
import { LOCATIONS, getLocationBySlug } from "@/lib/locations";
import { socialTags } from "@/lib/seo";

export function generateStaticParams() {
  return LOCATIONS.map((location) => ({ slug: location.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const location = getLocationBySlug(slug);
  if (!location) return {};
  return {
    title: { absolute: location.title },
    description: location.description,
    alternates: { canonical: location.path },
    ...socialTags({
      title: location.title,
      description: location.description,
      path: location.path,
    }),
  };
}

export default async function LocationRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const location = getLocationBySlug(slug);
  if (!location) notFound();
  return <LocationPage location={location} />;
}
