import type { PageContent, Site } from "./content";

export const SITE_URL = (process.env.SITE_URL ?? "https://phoemphoon.com").replace(/\/$/, "");

/** schema.org LocalBusiness + FAQPage, built from the admin-editable site settings. */
export function jsonLd(site: Site, faqs: PageContent["faqs"]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "GeneralContractor",
        "@id": `${SITE_URL}/#business`,
        name: site.companyName,
        description: site.tagline,
        url: SITE_URL,
        image: `${SITE_URL}/photos/hero.jpg`,
        logo: `${SITE_URL}/logo.png`,
        ...(site.regNo ? { taxID: site.regNo } : {}),
        telephone: site.phone,
        email: site.email,
        address: { "@type": "PostalAddress", streetAddress: site.address, addressCountry: "TH" },
        openingHours: site.workDays,
        areaServed: "กรุงเทพมหานครและปริมณฑล",
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}
