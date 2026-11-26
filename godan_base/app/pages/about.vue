<script setup lang="ts">
const title = 'About SeifTronics | Electronics, Closer to Your Business';
const description = 'Learn about SeifTronics, a Wajir-based electronics retailer and regional supply partner focused on making electronics sourcing easier for households, shops and businesses across North Eastern Kenya';
useSeoMeta({ title, description, ogTitle: title, ogDescription: description, ogType: 'website' });
</script>
<template>
  <main class="container py-10 md:py-16">
    <header class="rounded-2xl bg-gradient-to-br from-blue-50 to-white p-7 md:p-12">
      <p class="font-semibold uppercase tracking-wider text-primary">Our business</p>
      <h1 class="mt-3 max-w-3xl text-3xl font-bold md:text-5xl">Electronics, closer to your business.</h1>
      <p class="mt-5 max-w-3xl text-lg leading-relaxed text-gray-700">SeifTronics is an electronics retailer and regional supply partner headquartered in Wajir Town, Kenya. We are building a simpler way for people and local businesses in North Eastern Kenya to browse, buy and replenish electronics.</p>
    </header>
    <section class="my-12 grid gap-8 md:grid-cols-2">
      <article>
        <h2 class="text-2xl font-bold">Why SeifTronics exists</h2>
        <p class="mt-4 leading-relaxed text-gray-700">For many customers, sourcing stock from far away can mean extra transport, meals, accommodation, time away from a shop and cargo costs. Our goal is to make online product discovery and ordering a practical first step—so local traders can focus more on customers and cash flow.</p>
      </article>
      <article>
        <h2 class="text-2xl font-bold">Who we serve</h2>
        <p class="mt-4 leading-relaxed text-gray-700">We serve individual shoppers, retailers, resellers, wholesalers and organizations. Our regional focus is Garissa County, Wajir County and Mandera County, with delivery availability confirmed by product and route.</p>
      </article>
    </section>
    <section class="my-12 rounded-xl border bg-white p-7">
      <h2 class="text-2xl font-bold">Build local businesses with easier supply</h2>
      <p class="mt-4 max-w-3xl leading-relaxed text-gray-700">SeifTronics is designed around repeatable commerce: a clear catalog, dependable order handling, transparent delivery arrangements and a path for business buyers to plan replenishment. The aim is to help regional customers keep their businesses moving—not to promise stock or routes before they are confirmed.</p>
      <div class="mt-6 flex flex-wrap gap-3">
        <NuxtLink to="/products" class="rounded-lg bg-primary px-5 py-3 font-semibold text-white">Browse electronics</NuxtLink>
        <NuxtLink to="/wholesale-electronics" class="rounded-lg border px-5 py-3 font-semibold">Trade and bulk buying</NuxtLink>
      </div>
    </section>
    <section class="my-12">
      <h2 class="text-2xl font-bold">Our regional focus</h2>
      <div class="mt-5 grid gap-4 md:grid-cols-3">
        <NuxtLink to="/electronics/garissa" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Garissa County</h3><p class="mt-2 text-sm text-gray-600">Regional product browsing and order planning.</p></NuxtLink>
        <NuxtLink to="/electronics/wajir" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Wajir County</h3><p class="mt-2 text-sm text-gray-600">Our headquarters and regional supply base.</p></NuxtLink>
        <NuxtLink to="/electronics/mandera" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Mandera County</h3><p class="mt-2 text-sm text-gray-600">Explore online products and confirm route availability.</p></NuxtLink>
      </div>
    </section>
  </main>
</template>
