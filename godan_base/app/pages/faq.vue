<script setup lang="ts">
const title = 'Electronics Shopping FAQs | North Eastern Kenya';
const description = 'Answers about buying electronics from SeifTronics, regional delivery, product availability, payments, bulk orders and business restocking in Garissa, Wajir and Mandera.';
const faqs = [
  { question: 'Where is SeifTronics based?', answer: 'SeifTronics is headquartered in Wajir Town, Wajir County, Kenya. We focus on regional electronics supply for Garissa, Wajir and Mandera.' },
  { question: 'How do I shop?', answer: 'Browse the online catalog, open a product to review its details, add available items to your cart and follow checkout. The catalog is the source for currently listed products.' },
  { question: 'Are all products always in stock?', answer: 'No. Stock can change. Check the current availability shown on each product and confirm any special or large quantity request before committing.' },
  { question: 'Can you deliver to Garissa, Wajir and Mandera?', answer: 'These counties are our regional focus, but delivery options depend on the product, destination and currently configured route. Confirm the option and cost before paying.' },
  { question: 'Can a shop or reseller buy several units?', answer: 'Retailers, resellers and business buyers are welcome. Quantities beyond the listed stock or special sourcing requests require a separate confirmation of price, stock and delivery.' },
  { question: 'How are payments handled?', answer: 'Checkout uses the payment provider configured for the order. Follow the payment instructions presented during checkout and keep the transaction reference.' },
];
useSeoMeta({ title, description, ogTitle: title, ogDescription: description });
useHead({ script: [{ type: 'application/ld+json', innerHTML: JSON.stringify({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faqs.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
}) }] });
</script>
<template>
  <main class="container py-10 md:py-16">
    <header class="mb-10 max-w-3xl">
      <h1 class="text-3xl font-bold md:text-5xl">Frequently asked questions</h1>
      <p class="mt-4 text-lg text-gray-600">Information for shoppers, retailers and business buyers ordering electronics from SeifTronics.</p>
    </header>
    <div class="max-w-4xl space-y-4">
      <article v-for="faq in faqs" :key="faq.question" class="rounded-xl border bg-white p-6">
        <h2 class="text-lg font-semibold">{{ faq.question }}</h2>
        <p class="mt-3 leading-relaxed text-gray-700">{{ faq.answer }}</p>
      </article>
    </div>
    <div class="mt-10 rounded-xl bg-blue-50 p-6">
      <h2 class="text-xl font-semibold">Ready to browse?</h2>
      <p class="mt-2 text-gray-700">Start with the catalog to see products and current listings.</p>
      <NuxtLink to="/products" class="mt-4 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Shop electronics</NuxtLink>
    </div>
  </main>
</template>
