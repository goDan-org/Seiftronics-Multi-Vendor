<script setup lang="ts">
const route=useRoute();
const {user,account,signOut,loadSession}=useVendorAuth();
const mobileNav=ref(false);
const nav=[
 {label:'Dashboard',to:'/',icon:'⌂',group:'WORKSPACE'},
 {label:'Products & stock',to:'/inventory',icon:'▦',group:'WORKSPACE'},
 {label:'Orders',to:'/orders',icon:'▤',group:'WORKSPACE'},
 {label:'Customers',to:'/customers',icon:'♙',group:'WORKSPACE'},
 {label:'My storefront',to:'/storefront',icon:'◫',group:'WORKSPACE'},
 {label:'Promotions',to:'/promotions',icon:'✦',group:'GROW'},
 {label:'Seller Academy',to:'/academy',icon:'▣',group:'GROW'},
 {label:'Support',to:'/help',icon:'?',group:'HELP'},
 {label:'Seller profile',to:'/profile',icon:'♙',group:'HELP'},
];
const active=(to:string)=>to==='/'?route.path==='/':route.path.startsWith(to);
onMounted(()=>loadSession());
</script>
<template>
<div class="min-h-screen bg-[#f4f6f9] text-slate-900">
<header class="sticky top-0 z-40 border-b border-slate-200 bg-white">
<div class="flex h-[68px] items-center justify-between gap-4 px-4 md:px-7">
<NuxtLink to="/" class="flex items-center gap-2.5 shrink-0"><span class="grid h-9 w-9 place-items-center rounded-xl bg-blue-800 text-sm font-black text-white">S</span><span class="font-extrabold tracking-tight">SeifTronics<span class="text-amber-500">★</span><span class="ml-2 hidden text-sm font-semibold text-slate-500 sm:inline">Vendor Hub</span></span></NuxtLink>
<div class="hidden min-w-0 flex-1 max-w-2xl md:block"><div class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400"><span>⌕</span><span>Search your workspace</span><span class="ml-auto rounded border bg-white px-1.5 py-0.5 text-[10px]">⌘ K</span></div></div>
<div class="flex items-center gap-2"><NuxtLink to="/help" class="hidden rounded-lg p-2 text-sm font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex">Help</NuxtLink><button @click="mobileNav=!mobileNav" class="rounded-lg border px-3 py-2 text-sm md:hidden">Menu</button><div class="hidden items-center gap-2 border-l pl-3 sm:flex"><span class="grid h-9 w-9 place-items-center rounded-full bg-blue-100 font-bold text-blue-800">{{user?.email?.slice(0,1).toUpperCase()||'V'}}</span><div class="hidden lg:block"><p class="max-w-40 truncate text-xs font-semibold">{{account?.business_name||user?.email||'Vendor account'}}</p><p class="text-[11px] text-slate-500">Seller workspace</p></div><button v-if="user" @click="signOut" class="text-xs text-slate-500 hover:text-slate-900">Sign out</button></div></div>
</div>
</header>
<div class="mx-auto flex max-w-[1600px]">
<aside class="sticky top-[68px] hidden h-[calc(100vh-68px)] w-[245px] shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5 lg:flex">
<div class="px-3 pb-3"><p class="text-[10px] font-bold tracking-[.16em] text-slate-400">SELLER SPACE</p><p class="mt-1 truncate text-sm font-bold">{{account?.business_name||'My business'}}</p><span class="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase text-slate-600">{{account?.status||'Account'}}</span></div>
<div v-for="group in ['WORKSPACE','GROW','HELP']" :key="group" class="mt-4"><p class="px-3 pb-2 text-[10px] font-bold tracking-[.16em] text-slate-400">{{group}}</p><nav class="space-y-1"><NuxtLink v-for="item in nav.filter(n=>n.group===group)" :key="item.to" :to="item.to" class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition" :class="active(item.to)?'bg-blue-50 text-blue-800':'text-slate-600 hover:bg-slate-50'"><span class="w-5 text-center text-base">{{item.icon}}</span>{{item.label}}</NuxtLink></nav></div>
<div class="mt-auto rounded-2xl bg-blue-950 p-4 text-white"><p class="text-sm font-bold">Grow with SeifTronics</p><p class="mt-1 text-xs leading-5 text-blue-200">Learn, improve your listings and build customer trust.</p><NuxtLink to="/academy" class="mt-3 inline-block text-xs font-semibold text-white underline underline-offset-4">Explore Academy</NuxtLink></div>
</aside>
<aside v-if="mobileNav" class="fixed inset-0 z-30 bg-black/30 lg:hidden" @click.self="mobileNav=false"><div class="h-full w-[min(86vw,320px)] bg-white p-4 shadow-xl"><div class="mb-4 flex justify-between font-bold">Seller navigation<button @click="mobileNav=false">×</button></div><nav class="space-y-1"><NuxtLink v-for="item in nav" :key="item.to" :to="item.to" @click="mobileNav=false" class="block rounded-xl px-3 py-3 text-sm" :class="active(item.to)?'bg-blue-50 font-semibold text-blue-800':'hover:bg-slate-50'">{{item.icon}}　{{item.label}}</NuxtLink><button v-if="user" @click="signOut" class="w-full px-3 py-3 text-left text-sm">Sign out</button></nav></div></aside>
<main class="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><NuxtPage/></main>
</div>
<footer class="border-t border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500">© {{new Date().getFullYear()}} SeifTronics Vendor Hub <span class="mx-2">·</span><a :href="useRuntimeConfig().public.storefrontUrl" class="font-semibold text-blue-700">Marketplace</a><span class="mx-2">·</span><NuxtLink to="/help">Seller support</NuxtLink></footer>
</div>
</template>