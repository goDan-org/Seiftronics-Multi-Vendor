# SeifTronics SEO and search indexing

## What is implemented

- Canonical domain defaults: `https://seiftronics.co.ke`.
- Site-wide canonical URLs, Open Graph and Twitter metadata.
- Organization/ElectronicsStore structured data with the headquarters in Wajir Town and truthful regional area-served entries.
- Product pages: dynamic title/description and Product/Offer structured data when price and product data are available.
- Category pages: category-specific titles and descriptions.
- Dedicated regional landing pages:
  - `/electronics/garissa`
  - `/electronics/wajir`
  - `/electronics/mandera`
- Trade and bulk-sourcing page: `/wholesale-electronics`.
- About, FAQ, delivery, contact, privacy and terms pages.
- Internal links from the homepage, footer, county pages and trade page.
- `robots.txt` allows public storefront content, blocks account/checkout/admin/API paths and advertises the sitemap.
- `/sitemap.xml` lists public content and attempts to load active product and category slugs from Supabase using the public client. If catalog access fails, it still returns the static content URLs.

## Search engine launch checklist

SEO changes cannot be indexed until the branch is merged and the deployed site is publicly reachable on the canonical domain.

1. Deploy the merged storefront to `https://seiftronics.co.ke` and verify TLS works.
2. Open `https://seiftronics.co.ke/robots.txt`; confirm it loads and includes the sitemap declaration.
3. Open `https://seiftronics.co.ke/sitemap.xml`; confirm valid XML, static landing URLs and dynamic product/category URLs.
4. In Google Search Console, add a **Domain** property for `seiftronics.co.ke`, verify ownership with the DNS TXT record, then submit `sitemap.xml`.
5. Inspect the homepage, each county page, wholesale page and a live product URL in Search Console. Use Request indexing only after the page is deployed and inspectable.
6. Add the site in Bing Webmaster Tools, verify ownership, and submit the same sitemap.
7. If an older domain remains live, prepare a deliberate redirect/canonical migration. Do not switch DNS or add blanket redirects until the new domain, checkout, Paystack callback/webhook and delivery configuration are tested.
8. Review privacy/terms and add verified customer-support contact channels. These pages are marked as needing business/legal completion before launch.
9. Set up ongoing Search Console monitoring for impressions, clicks, queries, page indexing, Core Web Vitals and crawl issues.

## Search intent to build around

- Electronics shop / electronics online Kenya.
- Electronics supplier Wajir.
- Electronics supply Garissa County.
- Electronics supply Mandera County.
- Electronics wholesale / bulk electronics sourcing in North Eastern Kenya.
- Shop restocking electronics for retailers and resellers.

These are content themes, not ranking guarantees. Keep product pages useful and accurate; do not create thin location pages or claim physical branches/delivery routes that are not confirmed.

## Asset-based growth

The SEO strategy is built to compound: regional landing pages attract demand, product/category pages convert product intent, trade content supports recurring restocks, and later Search Console query data should guide new categories, county/town pages and buying guides. Publish only pages that answer real customer questions and can be supported operationally.
