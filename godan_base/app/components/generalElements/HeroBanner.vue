<template>
  <section class="relative mx-auto overflow-hidden">
    <NuxtPicture
      width="1600"
      height="800"
      src="/images/seiftronics-hero.svg"
      alt="TV, laptop, radio, headphones, smartphone and speakers"
      loading="eager"
      sizes="sm:100vw md:100vw lg:100vw xl:100vw 2xl:1400px"
      :preload="{ fetchPriority: 'high' }"
      :img-attrs="{ class: 'object-cover w-full h-[420px] lg:h-[560px] xl:h-[640px]' }" />
    <div class="container absolute inset-0 flex flex-col items-start justify-center bg-gradient-to-r from-white/95 via-white/85 to-transparent px-4">
      <p class="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-primary">SeifTronics · Based in Wajir</p>
      <h1 class="max-w-3xl text-3xl font-bold md:mb-4 md:text-4xl lg:text-6xl">Electronics, closer to your business.</h1>
      <h2 class="max-w-2xl text-lg font-semibold md:mb-4 lg:text-3xl">Shop, restock and grow.</h2>
      <div class="max-w-xl mb-8 text-base text-gray-700 lg:text-lg">
        <p>Serving individuals, retailers, resellers and wholesalers across Garissa, Wajir and Mandera with convenient regional electronics supply.</p>
      </div>
      <NuxtLink class="px-6 py-3 font-bold text-white bg-gray-900 rounded-xl hover:bg-gray-800" to="/products">Shop electronics</NuxtLink>
    </div>
  </section>
</template>
