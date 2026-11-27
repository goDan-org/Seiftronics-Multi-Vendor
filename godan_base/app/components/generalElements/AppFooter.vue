<script setup lang="ts">
const { storefrontVersionInfo } = useHelpers();
</script>

<template>
  <footer class="bg-white order-last">
    <div class="container flex flex-wrap justify-between gap-12 my-24 md:gap-24">
      <div class="mr-auto">
        <Logo />
        <WebsiteShortDescription />
        <div class="inline-flex gap-2 justify-start mt-8">
          <LangSwitcher />
        </div>
      </div>
      <div class="w-[42.857%] lg:w-auto">
        <div class="mb-1 font-semibold text-gray-900">{{ $t('general.information') }}</div>
        <div class="text-sm text-gray-700">
          <NuxtLink to="/about" class="py-1.5 block">About SeifTronics</NuxtLink>
          <NuxtLink to="/blog" class="py-1.5 block">Blog & buying guides</NuxtLink>
          <NuxtLink to="/blog?category=Buying%20Guides" class="py-1.5 block">Electronics buying guides</NuxtLink>
          <NuxtLink to="/electronics/garissa" class="py-1.5 block">Garissa County supply</NuxtLink>
          <NuxtLink to="/electronics/mandera" class="py-1.5 block">Mandera County supply</NuxtLink>
          <NuxtLink to="/faq" class="py-1.5 block">Frequently asked questions</NuxtLink>
        </div>
      </div>
      <div class="w-[42.857%] lg:w-auto">
        <div class="mb-1 font-semibold text-gray-900">{{ $t('general.products') }}</div>
        <div class="text-sm text-gray-700">
          <NuxtLink to="/products" class="py-1.5 block">{{ $t('shop.newArrivals') }}</NuxtLink>
          <NuxtLink to="/products?filter=sale[true]" class="py-1.5 block">{{ $t('shop.onSale') }}</NuxtLink>
          <NuxtLink to="/products?orderby=rating&order=ASC&filter=rating[1]" class="py-1.5 block">{{ $t('shop.topRated') }}</NuxtLink>
          <NuxtLink to="/wholesale-electronics" class="py-1.5 block">Trade and bulk orders</NuxtLink>
        </div>
      </div>
      <div class="w-[42.857%] lg:w-auto">
        <div class="mb-1 font-semibold text-gray-900">{{ $t('general.customerService') }}</div>
        <div class="text-sm text-gray-700">
          <NuxtLink to="/contact" class="py-1.5 block">{{ $t('general.contactUs') }}</NuxtLink>
          <NuxtLink to="/shipping-delivery" class="py-1.5 block">Shipping and delivery</NuxtLink>
          <NuxtLink to="/privacy-policy" class="py-1.5 block">{{ $t('general.privacyPolicy') }}</NuxtLink>
          <NuxtLink to="/terms-conditions" class="py-1.5 block">{{ $t('general.termsConditions') }}</NuxtLink>
        </div>
      </div>
      <div class="w-[42.857%] lg:w-auto">
        <div class="mb-1 font-semibold text-gray-900">{{ $t('account.myAccount') }}</div>
        <div class="text-sm text-gray-700">
          <NuxtLink to="/my-account/" class="py-1.5 block">{{ $t('account.myAccount') }}</NuxtLink>
          <NuxtLink to="/my-account/?tab=orders" class="py-1.5 block">{{ $t('shop.orderHistory') }}</NuxtLink>
          <NuxtLink to="/wishlist" class="py-1.5 block">{{ $t('shop.wishlist') }}</NuxtLink>
          <a href="https://vendorhub.seiftronics.co.ke/apply" class="py-1.5 block">Become a seller</a>
          <a href="https://vendorhub.seiftronics.co.ke/" class="py-1.5 block">Seller login · Vendor Hub</a>
          <a href="https://vendorhub.seiftronics.co.ke/academy" class="py-1.5 block">Seller Academy</a>
        </div>
      </div>
    </div>
    <div class="container">
      <div class="border-t border-gray-200 pt-2 flex items-center justify-center mb-6">
        <div class="copywrite">
          <p class="py-4 text-xs text-center text-gray-600">
            <a href="/" :title="`SeifTronics v${storefrontVersionInfo}`">SeifTronics v{{ storefrontVersionInfo }}</a>
          </p>
        </div>
        <SocialIcons class="ml-auto" />
      </div>
    </div>

    <!-- Hook: Bottom of footer -->
    <HookOutlet name="layout.footer.bottom" as="div" />
  </footer>
</template>

<style scoped>
a:hover {
  text-decoration: underline;
}
</style>
