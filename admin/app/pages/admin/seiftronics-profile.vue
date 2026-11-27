<script setup lang="ts">
definePageMeta({ layout: 'admin' });
useSeoMeta({ title: 'SeifTronics Store Profile | Admin' });
const sb = useNuxtApp().$supabase as any;
const loading = ref(true), saving = ref(false), allowed = ref(false);
const error = ref(''), notice = ref('');
const fields = reactive({ store_name: 'SeifTronics', description: '', logo_url: '', cover_image_url: '', phone: '', whatsapp: '', email: '', location: 'Wajir, Kenya', delivery_information: '', return_policy: '', opening_hours: '', website_url: 'https://seiftronics.co.ke', facebook: '', instagram: '', tiktok: '' });
async function load(){
 loading.value=true; error.value='';
 try{
  const {data:user,error:authError}=await sb.auth.getUser(); if(authError||!user.user){await navigateTo('/login');return;}
  const {data:admin,error:adminError}=await sb.rpc('is_admin'); if(adminError||admin!==true){allowed.value=false;return;} allowed.value=true;
  const {data,error:loadError}=await sb.from('seiftronics_store_profile').select('*').eq('id',true).maybeSingle(); if(loadError)throw loadError;
  if(data) for(const key of Object.keys(fields) as (keyof typeof fields)[]){ if(key in data && typeof data[key]==='string') fields[key]=data[key];}
  const socials=data?.social_links||{}; fields.facebook=socials.facebook||''; fields.instagram=socials.instagram||''; fields.tiktok=socials.tiktok||'';
 }catch(e:any){error.value=e?.message||'Profile could not load. Check that the profile migration has been applied.'}
 finally{loading.value=false}
}
async function save(){
 saving.value=true;error.value='';notice.value='';
 try{
  const {data:user}=await sb.auth.getUser(); if(!user.user)throw new Error('Please sign in again.');
  const payload={id:true,store_name:fields.store_name,description:fields.description,logo_url:fields.logo_url,cover_image_url:fields.cover_image_url,phone:fields.phone,whatsapp:fields.whatsapp,email:fields.email,location:fields.location,delivery_information:fields.delivery_information,return_policy:fields.return_policy,opening_hours:fields.opening_hours,website_url:fields.website_url,social_links:{facebook:fields.facebook,instagram:fields.instagram,tiktok:fields.tiktok},updated_at:new Date().toISOString(),updated_by:user.user.id};
  const {error:saveError}=await sb.from('seiftronics_store_profile').upsert(payload,{onConflict:'id'}); if(saveError)throw saveError;
  notice.value='Official store profile saved.';
 }catch(e:any){error.value=e?.message||'Save failed. Confirm admin access and migration.'}
 finally{saving.value=false}
}
onMounted(load);
</script>
<template>
 <main class="min-h-screen bg-slate-950 text-slate-100">
  <div class="mx-auto max-w-5xl px-4 py-8">
   <header class="mb-8"><NuxtLink to="/" class="text-sm text-violet-400">← Admin dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">SeifTronics Profile</h1><p class="mt-1 text-slate-400">Manage the public official-store information shown to customers.</p></header>
   <div v-if="loading" class="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">Loading store profile…</div>
   <div v-else-if="!allowed" class="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center"><h2 class="font-semibold">Admin access required</h2><p class="mt-2 text-slate-400">Only administrators can edit the official store profile.</p></div>
   <form v-else @submit.prevent="save" class="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
    <div v-if="error" class="rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-300">{{error}}</div><div v-if="notice" class="rounded-lg border border-emerald-900 bg-emerald-950 p-3 text-sm text-emerald-300">{{notice}}</div>
    <section class="grid gap-4 sm:grid-cols-2">
     <label class="text-sm">Store name<input v-model="fields.store_name" required maxlength="120" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Website<input v-model="fields.website_url" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm sm:col-span-2">Description<textarea v-model="fields.description" rows="4" maxlength="3000" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Logo image URL<input v-model="fields.logo_url" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Cover image URL<input v-model="fields.cover_image_url" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Phone<input v-model="fields.phone" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">WhatsApp number/link<input v-model="fields.whatsapp" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Public email<input v-model="fields.email" type="email" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Store location<input v-model="fields.location" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Delivery information<textarea v-model="fields.delivery_information" rows="3" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Return policy<textarea v-model="fields.return_policy" rows="3" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Opening hours<textarea v-model="fields.opening_hours" rows="2" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
    </section>
    <section class="border-t border-slate-800 pt-5"><h2 class="mb-4 font-semibold">Social media</h2><div class="grid gap-4 sm:grid-cols-3"><label class="text-sm">Facebook<input v-model="fields.facebook" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label><label class="text-sm">Instagram<input v-model="fields.instagram" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label><label class="text-sm">TikTok<input v-model="fields.tiktok" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label></div></section>
    <button type="submit" :disabled="saving" class="rounded-lg bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50">{{saving?'Saving…':'Save official profile'}}</button>
   </form>
  </div>
 </main>
</template>
