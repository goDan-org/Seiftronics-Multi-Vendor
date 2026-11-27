<script setup lang="ts">
import { computed, ref } from 'vue'

type HelpTopic = { question: string; answer: string }
type HelpCategory = { id: string; title: string; description: string; icon: string; topics: HelpTopic[] }

const search = ref('')
const activeCategory = ref('all')
const categories: HelpCategory[] = [
  { id: 'orders', title: 'Orders & tracking', description: 'Placing orders, status updates and cancellations.', icon: '📦', topics: [
    { question: 'How do I place an order?', answer: 'Browse products, open the product you want, add it to your cart and proceed to checkout. Follow the checkout steps to confirm your delivery details and payment. Keep your order confirmation for reference.' },
    { question: 'How can I check my order status?', answer: 'Sign in using the account you placed the order with and open your orders to view the latest status. If you need help with an order, have your order number ready when contacting support.' },
    { question: 'Can I change or cancel my order?', answer: 'Contact support as soon as possible with your order number. Requests are subject to the order processing and dispatch status; dispatched orders may no longer be cancellable.' },
    { question: 'I did not receive an order confirmation. What should I do?', answer: 'Check your email inbox and spam folder, and review your orders after signing in. If the order is not listed but a payment was made, contact support with the payment reference.' },
  ]},
  { id: 'payments', title: 'Payments & refunds', description: 'Payment options, payment errors and refund follow-ups.', icon: '💳', topics: [
    { question: 'Which payment methods are supported?', answer: 'Available payment methods are displayed at checkout. Use the options shown for your order and follow the payment prompts to complete payment securely.' },
    { question: 'My payment went through but my order is not showing.', answer: 'Please do not pay again immediately. Save your payment confirmation or M-Pesa transaction code, then contact support so the payment can be checked against your order.' },
    { question: 'What should I do if payment fails?', answer: 'Confirm you have sufficient funds and that your payment details are correct. If you were charged despite an error, keep the transaction reference and contact support before retrying.' },
    { question: 'How long does a refund take?', answer: 'Refund processing time depends on payment method and verification. Once a return or refund is approved, updates will be shared as the refund progresses. Keep your order and payment references.' },
  ]},
  { id: 'delivery', title: 'Delivery & pickup', description: 'Delivery areas, fees, timelines and collection.', icon: '🚚', topics: [
    { question: 'Where does SeifTronics deliver?', answer: 'Delivery availability depends on your location and the order. Enter your delivery details at checkout to see available delivery options.' },
    { question: 'How much does delivery cost?', answer: 'Delivery charges are calculated according to the delivery location and order details. Any applicable fee should be shown before you confirm your order.' },
    { question: 'How long will my order take to arrive?', answer: 'Delivery estimates depend on the destination, product availability and dispatch arrangements. The estimate shown for your order is the best guide; support can help with an order that is overdue.' },
    { question: 'Can I collect my order instead?', answer: 'Pickup availability varies. Check the options offered at checkout or contact support before placing an order to confirm whether collection can be arranged.' },
    { question: 'What if my delivery details are incorrect?', answer: 'Contact support immediately with your order number and the correct details. Changes may not be possible after an order has been handed to the delivery team.' },
  ]},
  { id: 'returns', title: 'Returns & product issues', description: 'Damaged, faulty, missing or incorrect items.', icon: '↩️', topics: [
    { question: 'How do I request a return?', answer: 'Contact support with your order number, the product affected and the reason for return. Include clear photos or video where helpful. Return eligibility and next steps will be confirmed according to the applicable return policy.' },
    { question: 'I received a damaged or faulty item.', answer: 'Please stop using the item if it may be unsafe. Photograph the product, packaging and damage, then contact support promptly with your order number so the issue can be reviewed.' },
    { question: 'I received the wrong product or an item is missing.', answer: 'Check your order details and package contents. Contact support with your order number and photos of the package and items received. Do not discard the packaging until the issue is resolved.' },
    { question: 'Are all products eligible for return?', answer: 'Return eligibility can vary by product type, condition and reason. Review the return policy before ordering and contact support if you are unsure about a specific item.' },
  ]},
  { id: 'products', title: 'Products, warranty & shopping', description: 'Product information, availability and warranties.', icon: '🛍️', topics: [
    { question: 'How do I know if a product is available?', answer: 'Product availability and options are displayed on the product page. Availability can change as stock is sold; an item in your cart is not necessarily reserved until the order is confirmed.' },
    { question: 'Are products covered by warranty?', answer: 'Warranty coverage varies by product and manufacturer. Review the product listing for warranty information and retain your receipt or order confirmation for warranty support.' },
    { question: 'How can I confirm product specifications?', answer: 'Check the product description and specifications on its page. If a specification is missing or unclear, ask support before purchasing so you can make an informed decision.' },
    { question: 'Can I order in bulk?', answer: 'For bulk or business purchasing, contact SeifTronics with the products, quantities and destination you need. Availability and pricing may depend on the request.' },
  ]},
  { id: 'account', title: 'Account & security', description: 'Sign-in, profile details and account safety.', icon: '👤', topics: [
    { question: 'How do I create an account?', answer: 'Open the account page and follow the registration steps. Use an email address or phone number you can access so you can receive order updates and account recovery messages.' },
    { question: 'I cannot sign in. What can I do?', answer: 'Check your login details and use the password recovery option if available. If you still cannot access your account, contact support and never share your password or one-time codes.' },
    { question: 'How do I update my account details?', answer: 'Sign in and open your profile or account settings to review and update the details available there. Contact support if a detail cannot be changed from your account.' },
    { question: 'How do I keep my account secure?', answer: 'Use a unique password, sign out on shared devices and never send your password, M-Pesa PIN or one-time verification code to anyone.' },
  ]},
  { id: 'resellers', title: 'Resellers & wholesale', description: 'Reseller applications, stock and storefront help.', icon: '🏪', topics: [
    { question: 'How do I become a SeifTronics reseller?', answer: 'Visit the reseller section of the website, sign in and submit your reseller application with the requested business information. Applications are reviewed before reseller features are enabled.' },
    { question: 'Why is my reseller application still pending?', answer: 'Applications may require review. Make sure your business details and contact information are accurate. You will be able to access reseller tools once your account is approved.' },
    { question: 'How do I manage my reseller stock?', answer: 'Approved resellers can use the reseller portal to record stock, set their selling prices and manage visibility for items in their own storefront. Always confirm stock quantities before recording sales.' },
    { question: 'How do I share my reseller storefront?', answer: 'If your reseller account has an enabled storefront and a store link, copy the link from your storefront settings and share it with customers. Only items you make visible and have available stock appear there.' },
  ]},
]

const allTopics = computed(() => categories.flatMap(category => category.topics.map(topic => ({ ...topic, categoryId: category.id, categoryTitle: category.title }))))
const normalizedSearch = computed(() => search.value.trim().toLowerCase())
const filteredTopics = computed(() => allTopics.value.filter(topic => {
  const matchesCategory = activeCategory.value === 'all' || topic.categoryId === activeCategory.value
  const q = normalizedSearch.value
  const matchesQuery = !q || topic.question.toLowerCase().includes(q) || topic.answer.toLowerCase().includes(q) || topic.categoryTitle.toLowerCase().includes(q)
  return matchesCategory && matchesQuery
}))
const categoryCounts = computed(() => categories.map(category => ({ ...category, count: category.topics.filter(topic => {
  const q = normalizedSearch.value
  return !q || topic.question.toLowerCase().includes(q) || topic.answer.toLowerCase().includes(q) || category.title.toLowerCase().includes(q)
}).length })))
const clearFilters = () => { search.value = ''; activeCategory.value = 'all' }
useSeoMeta({ title: 'Help Centre | SeifTronics', description: 'Find answers about orders, payments, delivery, returns, products and SeifTronics reseller services.' })
</script>

<template>
  <main class="min-h-screen bg-[#f6f7f9] text-gray-900">
    <section class="bg-white border-b">
      <div class="mx-auto max-w-6xl px-4 py-5 flex items-center justify-between">
        <NuxtLink to="/" class="inline-flex items-center gap-2 font-bold text-xl tracking-tight"><span class="grid h-9 w-9 place-items-center rounded-lg bg-orange-600 text-white">S</span>SeifTronics<span class="text-amber-500">★</span></NuxtLink>
        <NuxtLink to="/" class="text-sm font-medium text-gray-600 hover:text-orange-600">← Back to shopping</NuxtLink>
      </div>
    </section>
    <section class="bg-gradient-to-br from-orange-600 via-orange-500 to-amber-500 text-white">
      <div class="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <p class="text-sm font-semibold tracking-wide text-orange-50">CUSTOMER SUPPORT</p>
        <h1 class="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">How can we help you?</h1>
        <p class="mt-3 max-w-2xl text-orange-50">Find quick answers about shopping, orders, payments, delivery, returns and your SeifTronics account.</p>
        <div class="mt-7 max-w-2xl rounded-xl bg-white p-2 shadow-lg flex gap-2">
          <span class="grid place-items-center px-2 text-gray-400" aria-hidden="true">⌕</span>
          <input v-model="search" type="search" aria-label="Search help topics" placeholder="Search for answers, e.g. delivery, refund, M-Pesa…" class="min-w-0 flex-1 rounded-lg px-2 py-3 text-sm text-gray-900 outline-none placeholder:text-gray-400" />
          <button v-if="search" @click="search=''" class="px-3 text-sm text-gray-500 hover:text-gray-900">Clear</button>
        </div>
        <div class="mt-5 flex flex-wrap gap-2 text-sm">
          <span class="text-orange-50">Popular:</span>
          <button v-for="term in ['Track my order','Delivery fee','Refund','Warranty']" :key="term" @click="search=term" class="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">{{ term }}</button>
        </div>
      </div>
    </section>
    <div class="mx-auto max-w-6xl px-4 py-8">
      <div class="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside class="h-fit rounded-2xl border bg-white p-4 shadow-sm">
          <h2 class="px-2 pb-3 font-bold">Help topics</h2>
          <button @click="activeCategory='all'" class="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-medium" :class="activeCategory==='all'?'bg-orange-50 text-orange-700':'hover:bg-gray-50'">
            <span>All help topics</span><span class="text-xs text-gray-400">{{ allTopics.length }}</span>
          </button>
          <button v-for="category in categoryCounts" :key="category.id" @click="activeCategory=category.id" class="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm" :class="activeCategory===category.id?'bg-orange-50 text-orange-700 font-semibold':'hover:bg-gray-50 text-gray-700'">
            <span class="text-lg">{{ category.icon }}</span><span class="flex-1">{{ category.title }}</span><span class="text-xs text-gray-400">{{ category.count }}</span>
          </button>
          <div class="mt-5 rounded-xl bg-gray-50 p-4">
            <p class="font-semibold text-sm">Still need help?</p>
            <p class="mt-1 text-xs leading-5 text-gray-600">Sign in to access your orders and account details.</p>
            <NuxtLink to="/my-account" class="mt-3 inline-flex w-full justify-center rounded-lg bg-orange-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-orange-700">Go to my account</NuxtLink>
          </div>
        </aside>
        <section>
          <div v-if="activeCategory==='all' && !normalizedSearch" class="mb-6">
            <h2 class="text-xl font-bold">Browse by topic</h2>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <button v-for="category in categories" :key="category.id" @click="activeCategory=category.id" class="flex gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md">
                <span class="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-2xl">{{ category.icon }}</span>
                <span class="min-w-0"><span class="block font-semibold">{{ category.title }}</span><span class="mt-1 block text-sm leading-5 text-gray-500">{{ category.description }}</span><span class="mt-2 block text-xs font-medium text-orange-700">{{ category.topics.length }} articles →</span></span>
              </button>
            </div>
          </div>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div><h2 class="text-xl font-bold">{{ activeCategory==='all'?'Frequently asked questions':categories.find(c=>c.id===activeCategory)?.title }}</h2><p class="mt-1 text-sm text-gray-500">{{ filteredTopics.length }} answers</p></div>
            <button v-if="activeCategory!=='all'||search" @click="clearFilters" class="text-sm font-medium text-orange-700 hover:underline">Clear filters</button>
          </div>
          <div class="mt-4 space-y-3">
            <details v-for="topic in filteredTopics" :key="topic.categoryId+topic.question" class="group rounded-xl border bg-white shadow-sm">
              <summary class="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold text-sm sm:text-base [&::-webkit-details-marker]:hidden">
                <span>{{ topic.question }}</span><span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-500 transition group-open:rotate-45 group-open:bg-orange-50 group-open:text-orange-600">+</span>
              </summary>
              <div class="border-t px-4 pb-4 pt-3 text-sm leading-6 text-gray-600">
                {{ topic.answer }}
                <p class="mt-3 text-xs font-medium text-orange-700">{{ topic.categoryTitle }}</p>
              </div>
            </details>
            <div v-if="filteredTopics.length===0" class="rounded-2xl border bg-white p-10 text-center">
              <div class="text-3xl">🔎</div><h3 class="mt-3 font-semibold">No matching answers found</h3><p class="mt-1 text-sm text-gray-500">Try a different search phrase or browse all topics.</p><button @click="clearFilters" class="mt-4 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white">Browse all help</button>
            </div>
          </div>
          <div class="mt-8 rounded-2xl bg-gray-900 p-6 text-white sm:p-8">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h3 class="text-xl font-bold">Need help with a specific order?</h3><p class="mt-1 text-sm text-gray-300">Sign in to find your order details before requesting assistance.</p></div>
              <NuxtLink to="/my-account" class="inline-flex shrink-0 justify-center rounded-lg bg-orange-500 px-5 py-3 text-sm font-bold text-white hover:bg-orange-600">View my account</NuxtLink>
            </div>
          </div>
        </section>
      </div>
      <section class="mt-8 rounded-2xl border bg-white p-5 text-sm text-gray-600">
        <h2 class="font-semibold text-gray-900">Shopping with SeifTronics</h2><p class="mt-2 leading-6">Please keep your order number and payment reference when asking for help. Never share your M-Pesa PIN, password or one-time security code with anyone.</p>
        <div class="mt-4 flex flex-wrap gap-4"><NuxtLink to="/" class="font-medium text-orange-700 hover:underline">Continue shopping</NuxtLink><NuxtLink to="/my-account" class="font-medium text-orange-700 hover:underline">Account & orders</NuxtLink></div>
      </section>
    </div>
    <footer class="border-t bg-white py-6 text-center text-sm text-gray-500"><NuxtLink to="/" class="font-semibold text-gray-700">SeifTronics</NuxtLink><span class="mx-2">·</span>Help Centre<span class="mx-2">·</span><NuxtLink to="/my-account" class="hover:text-orange-600">My account</NuxtLink></footer>
  </main>
</template>
