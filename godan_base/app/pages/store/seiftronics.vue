<script setup lang="ts">
useSeoMeta({title:'SeifTronics Official Store',description:'Shop electronics from the official SeifTronics store in Kenya.'});
const sb=useNuxtApp().$supabase as any;const loading=ref(true);const profile=ref<any>(null);
onMounted(async()=>{try{const {data,error}=await sb.from('seiftronics_store_profile').select('*').eq('id',true).maybeSingle();if(!error)profile.value=data;}finally{loading.value=false;}});
const links=computed(()=>profile.value?.social_links||{});
</script>
<template><main class="mx-auto max-w-6xl px-4 py-8">
 <div v-if="loading" class="py-16 text-center text-gray-500">Loading official store…</div>
 <section v-else class="overflow-hidden rounded-2xl border">
  <div v-if="profile?.cover_image_url" class="h-48 overflow-hidden sm:h-64"><img :src="profile.cover_image_url" alt="SeifTronics store cover" class="h-full w-full object-cover"/></div>
  <div class="p-5 sm:p-8">
   <div class="flex flex-wrap items-center gap-4"><img v-if="profile?.logo_url" :src="profile.logo_url" alt="SeifTronics logo" class="h-20 w-20 rounded-xl border object-contain"/><div><h1 class="text-2xl font-bold">{{profile?.store_name||'SeifTronics'}}</h1><p class="mt-1 text-sm text-gray-500">{{profile?.location||'Kenya'}} · Official Store</p><span class="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">✓ Verified official store</span></div></div>
   <p v-if="profile?.description" class="mt-5 whitespace-pre-line leading-7">{{profile.description}}</p>
   <div class="mt-6 grid gap-4 sm:grid-cols-2">
    <section v-if="profile?.phone||profile?.whatsapp||profile?.email" class="rounded-xl border p-4"><h2 class="font-semibold">Contact</h2><p v-if="profile.phone" class="mt-2 text-sm">Phone: {{profile.phone}}</p><p v-if="profile.email" class="text-sm">Email: {{profile.email}}</p><a v-if="profile.whatsapp" :href="profile.whatsapp.startsWith('http')?profile.whatsapp:'https://wa.me/'+profile.whatsapp.replace(/\D/g,'')" target="_blank" rel="noopener" class="mt-2 inline-flex rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white">WhatsApp us</a></section>
    <section v-if="profile?.delivery_information" class="rounded-xl border p-4"><h2 class="font-semibold">Delivery</h2><p class="mt-2 whitespace-pre-line text-sm leading-6">{{profile.delivery_information}}</p></section>
    <section v-if="profile?.return_policy" class="rounded-xl border p-4"><h2 class="font-semibold">Returns & support</h2><p class="mt-2 whitespace-pre-line text-sm leading-6">{{profile.return_policy}}</p></section>
    <section v-if="profile?.opening_hours" class="rounded-xl border p-4"><h2 class="font-semibold">Opening hours</h2><p class="mt-2 whitespace-pre-line text-sm">{{profile.opening_hours}}</p></section>
   </div>
   <div class="mt-5 flex flex-wrap gap-3 text-sm"><a v-if="profile?.website_url" :href="profile.website_url" class="text-primary underline">Website</a><a v-for="(socialUrl,name) in links" :key="name"  :href="socialUrl" target="_blank" rel="noopener" class="text-primary underline capitalize">{{name}}</a></div>
   <NuxtLink to="/products" class="mt-7 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Shop products</NuxtLink>
  </div>
 </section>
</main></template>
