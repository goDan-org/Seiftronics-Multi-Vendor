/**
 * SeifTronics brand and storefront configuration.
 */
export default defineAppConfig({
  siteName: 'SeifTronics',
  shortDescription: 'Electronics made easier to source across North Eastern Kenya. Based in Wajir and serving individuals, retailers, resellers, wholesalers and businesses across Garissa, Wajir and Mandera.',
  description: 'SeifTronics is an electronics retailer and regional supply partner headquartered in Wajir, Kenya. Shop electronics or source stock for your business with regional delivery coverage across Garissa, Wajir and Mandera, subject to product and route availability.',
  baseUrl: 'https://seiftronics.co.ke',
  siteImage: 'https://seiftronics.co.ke/images/seiftronics-social.svg',
  storeSettings: {
    autoOpenCart: false,
    cartMode: 'optimistic',
    showReviews: true,
    showFilters: true,
    showOrderByDropdown: true,
    showSKU: true,
    showRelatedProducts: true,
    showProductCategoriesOnSingleProduct: true,
    showBreadcrumbOnSingleProduct: true,
    showMoveToWishlist: true,
    hideBillingAddressForVirtualProducts: false,
    initStoreOnUserActionToReduceServerLoad: true,
    productGalleryThumbnailsPosition: 'bottom',
    saleBadge: 'percent',
    socialLoginsDisplay: 'buttons',
  },
});
