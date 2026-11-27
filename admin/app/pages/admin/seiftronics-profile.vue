<script setup lang="ts">
definePageMeta({ layout: 'admin' });
useSeoMeta({ title: 'SeifTronics Store Profile | Admin' });
const sb = useNuxtApp().$supabase as any;
const loading = ref(true), saving = ref(false), allowed = ref(false), uploading = ref('');
const error = ref(''), notice = ref('');
const currentUserId = ref('');
const fields = reactive({ store_name: 'SeifTronics', description: '', logo_url: '', cover_image_url: '', phone: '', whatsapp: '', email: '', location: 'Wajir, Kenya', delivery_information: '', return_policy: '', opening_hours: '', website_url: 'https://seiftronics.co.ke', facebook: '', instagram: '', tiktok: '' });
const logoPreview = computed(()=>fields.logo_url), coverPreview = computed(()=>fields.cover_image_url);
async function load(){
 loading.value=true; error.value='';
 try{
  const {data:user,error:authError}=await sb.auth.getUser(); if(authError||!user.user){await navigateTo('/login');return;}
  currentUserId.value=user.user.id;
  const {data:admin,error:adminError}=await sb.rpc('is_admin'); if(adminError||admin!==true){allowed.value=false;return;} allowed.value=true;
  const {data,error:loadError}=await sb.from('seiftronics_store_profile').select('*').eq('id',true).maybeSingle(); if(loadError)throw loadError;
  if(data) for(const key of Object.keys(fields) as (keyof typeof fields)[]){ if(key in data && typeof data[key]==='string') fields[key]=data[key];}
  const socials=data?.social_links||{}; fields.facebook=socials.facebook||''; fields.instagram=socials.instagram||''; fields.tiktok=socials.tiktok||'';
 }catch(e:any){error.value=e?.message||'Profile could not load. Check that the profile migration has been applied.'}
 finally{loading.value=false}
}
async function uploadImage(kind:'logo'|'cover',event:Event){
 const input=event.target as HTMLInputElement; const file=input.files?.[0]; input.value=''; if(!file)return;
 error.value=''; notice.value='';
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)){error.value='Choose a PNG, JPG or WebP image.';return;}
 if(file.size>5*1024*1024){error.value='Image must be 5 MB or smaller.';return;}
 const requiredRatio=kind==='logo'?1:3;
 const dimensions=await new Promise<{width:number;height:number}|null>(resolve=>{const img=new Image();img.onload=()=>resolve({width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>resolve(null);img.src=URL.createObjectURL(file);});
 if(!dimensions){error.value='Could not read image dimensions. Try another image.';return;}
 const ratio=dimensions.width/dimensions.height;
 if(Math.abs(ratio-requiredRatio)>requiredRatio*0.02){error.value=kind==='logo'?'Logo must be square (1:1). Please crop it to a square first.':'Cover must be 3:1 (recommended 1500 × 500 px). Please crop it to this ratio first.';return;}
 uploading.value=kind;
 try{
  const path=currentUserId.value+'/seiftronics-profile/'+kind+'.'+(file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg');
  const {error:uploadError}=await sb.storage.from('reseller-store-assets').upload(path,file,{upsert:true,contentType:file.type});
  if(uploadError)throw uploadError;
  const {data}=sb.storage.from('reseller-store-assets').getPublicUrl(path);
  if(kind==='logo')fields.logo_url=data.publicUrl;else fields.cover_image_url=data.publicUrl;
  notice.value=(kind==='logo'?'Logo':'Cover image')+' uploaded. Save the profile to apply it.';
 }catch(e:any){error.value=e?.message||'Image upload failed.'}
 finally{uploading.value='';}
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
     <div class="rounded-xl border border-slate-700 p-4">
      <div class="flex items-center justify-between gap-2"><div><h2 class="font-semibold">Store logo</h2><p class="text-xs text-slate-400">Required ratio: 1:1 square · Max 5 MB</p></div><span class="rounded bg-slate-800 px-2 py-1 text-xs">1:1</span></div>
      <div class="mt-3 flex min-h-36 items-center justify-center rounded-lg bg-slate-800 p-4"><img v-if="logoPreview" :src="logoPreview" alt="Store logo preview" class="max-h-36 max-w-full object-contain"/><p v-else class="text-sm text-slate-500">Logo preview appears here</p></div>
      <label class="mt-3 inline-flex cursor-pointer rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium hover:bg-slate-800">{{uploading==='logo'?'Uploading logo…':'Upload logo'}}<input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" :disabled="!!uploading" @change="uploadImage('logo',$event)"/></label>
     </div>
     <div class="rounded-xl border border-slate-700 p-4">
      <div class="flex items-center justify-between gap-2"><div><h2 class="font-semibold">Store cover image</h2><p class="text-xs text-slate-400">Required ratio: 3:1 · Recommended 1500 × 500 px · Max 5 MB</p></div><span class="rounded bg-slate-800 px-2 py-1 text-xs">3:1</span></div>
      <div class="mt-3 flex min-h-36 items-center justify-center overflow-hidden rounded-lg bg-slate-800 p-3"><img v-if="coverPreview" :src="coverPreview" alt="Store cover preview" class="max-h-36 w-full object-cover"/><p v-else class="text-sm text-slate-500">Wide cover preview appears here</p></div>
      <label class="mt-3 inline-flex cursor-pointer rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium hover:bg-slate-800">{{uploading==='cover'?'Uploading cover…':'Upload cover image'}}<input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" :disabled="!!uploading" @change="uploadImage('cover',$event)"/></label>
     </div>
     <label class="text-sm">Phone<input v-model="fields.phone" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">WhatsApp number/link<input v-model="fields.whatsapp" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Public email<input v-model="fields.email" type="email" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Store location<input v-model="fields.location" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Delivery information<textarea v-model="fields.delivery_information" rows="3" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Return policy<textarea v-model="fields.return_policy" rows="3" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
     <label class="text-sm">Opening hours<textarea v-model="fields.opening_hours" rows="2" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
    </section>
    <section class="border-t border-slate-800 pt-5"><h2 class="mb-4 font-semibold">Social media</h2><div class="grid gap-4 sm:grid-cols-3"><label class="text-sm">Facebook<input v-model="fields.facebook" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label><label class="text-sm">Instagram<input v-model="fields.instagram" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label><label class="text-sm">TikTok<input v-model="fields.tiktok" type="url" class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label></div></section>
    <button type="submit" :disabled="saving||!!uploading" class="rounded-lg bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50">{{saving?'Saving…':'Save official profile'}}</button>
   </form>
  </div>
 </main>
</template>
