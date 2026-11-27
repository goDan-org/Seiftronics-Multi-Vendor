<script setup lang="ts">
definePageMeta({ layout: 'admin' })
const sb = useNuxtApp().$supabase as any
type Post = { id:string; title:string; slug:string; excerpt:string|null; content:string; category:string; cover_image_url:string|null; author_name:string; status:'draft'|'published'; published_at:string|null; created_at:string }
const posts = ref<Post[]>([])
const loading = ref(true)
const saving = ref(false)
const deletingId = ref<string|null>(null)
const error = ref('')
const notice = ref('')
const editing = ref<string|null>(null)
const file = ref<File|null>(null)
const preview = ref<string|null>(null)
const uploadedPath = ref<string|null>(null)
const form = reactive({ title:'', slug:'', excerpt:'', content:'', category:'Buying Guides', author_name:'SeifTronics', status:'draft' as 'draft'|'published' })
const categories = ['Top stories','Brand Spotlights','Buying Guides','Deals & Offers','Home & Living','Lifestyle','Style & Beauty','Tech & Gadgets']
const slugify = (s:string) => s.toLowerCase().trim().normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'').slice(0,90)
watch(() => form.title, v => { if (!editing.value) form.slug = slugify(v) })
async function verifyAdmin(){
  const {data:userData,error:userError} = await sb.auth.getUser()
  if(userError || !userData.user) throw new Error('Your session has expired. Please sign in again.')
  const {data,error:adminError} = await sb.rpc('is_godan_admin')
  if(adminError || data !== true) throw new Error('Admin permission could not be verified.')
}
async function load(){
  loading.value=true; error.value=''
  try { await verifyAdmin(); const {data,error:e}=await sb.from('blog_posts').select('*').order('created_at',{ascending:false}); if(e) throw e; posts.value=data||[] }
  catch(e:any){error.value=e?.message||'Could not load articles.'}
  finally{loading.value=false}
}
function clearPreview(){
  if(preview.value?.startsWith('blob:')) URL.revokeObjectURL(preview.value)
  preview.value=null; file.value=null
}
function reset(){
  editing.value=null; Object.assign(form,{title:'',slug:'',excerpt:'',content:'',category:'Buying Guides',author_name:'SeifTronics',status:'draft'})
  clearPreview(); notice.value=''
}
function edit(p:Post){
  clearPreview(); editing.value=p.id
  Object.assign(form,{title:p.title,slug:p.slug,excerpt:p.excerpt||'',content:p.content,category:p.category,author_name:p.author_name||'SeifTronics',status:p.status})
  preview.value=p.cover_image_url; notice.value=''
}
function selectFile(e:Event){
  const input=e.target as HTMLInputElement, f=input.files?.[0]
  if(!f) return
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){error.value='Choose a JPG, PNG or WebP image under 5 MB.';input.value='';return}
  clearPreview(); file.value=f; preview.value=URL.createObjectURL(f); error.value=''
}
async function save(){
  if(saving.value) return
  error.value=''; notice.value=''
  const title=form.title.trim(), slug=slugify(form.slug), content=form.content.trim()
  if(title.length<5){error.value='Headline must be at least 5 characters.';return}
  if(!slug){error.value='Enter a valid URL slug.';return}
  if(content.length<40){error.value='Article content must be at least 40 characters.';return}
  if(form.status==='published'&&(!title||!content)){error.value='Published articles require a title and content.';return}
  saving.value=true
  let newImagePath:string|null=null
  try{
    await verifyAdmin()
    let cover=preview.value?.startsWith('blob:')?null:preview.value
    if(file.value){
      const ext=file.value.type==='image/png'?'png':file.value.type==='image/webp'?'webp':'jpg'
      const path='covers/'+crypto.randomUUID()+'.'+ext
      const {error:uploadError}=await sb.storage.from('blog-images').upload(path,file.value,{upsert:false,contentType:file.value.type})
      if(uploadError) throw uploadError
      newImagePath=path
      const {data:publicData}=sb.storage.from('blog-images').getPublicUrl(path); cover=publicData.publicUrl
    }
    const existing=posts.value.find(p=>p.id===editing.value)
    const payload={title,slug,excerpt:form.excerpt.trim().slice(0,300),content,category:form.category,author_name:form.author_name.trim().slice(0,80)||'SeifTronics',cover_image_url:cover,status:form.status,published_at:form.status==='published'?(existing?.published_at||new Date().toISOString()):null,updated_at:new Date().toISOString()}
    const result=editing.value?await sb.from('blog_posts').update(payload).eq('id',editing.value).select('id').single():await sb.from('blog_posts').insert(payload).select('id').single()
    if(result.error) throw result.error
    notice.value=form.status==='published'?'Article published successfully.':'Draft saved successfully.'
    reset(); await load()
  }catch(e:any){
    if(newImagePath) await sb.storage.from('blog-images').remove([newImagePath]).catch(()=>{})
    error.value=e?.message||'Save failed. Please retry.'
  }finally{saving.value=false}
}
async function remove(p:Post){
  if(deletingId.value||!confirm('Delete this article permanently? This cannot be undone.'))return
  deletingId.value=p.id; error.value=''; notice.value=''
  try{await verifyAdmin();const {error:e}=await sb.from('blog_posts').delete().eq('id',p.id);if(e)throw e;notice.value='Article deleted.';await load()}
  catch(e:any){error.value=e?.message||'Delete failed.'}
  finally{deletingId.value=null}
}
onMounted(load)
onBeforeUnmount(clearPreview)
</script>
<template>
<main class="space-y-6">
<header class="flex flex-wrap items-center justify-between gap-3"><div><h1 class="text-2xl font-bold">Blog studio</h1><p class="text-sm text-slate-400">Manage drafts and published articles.</p></div><NuxtLink to="/blog" target="_blank" class="rounded-lg border px-4 py-2">View live blog ↗</NuxtLink></header>
<div v-if="error" role="alert" class="rounded-lg bg-rose-950/40 p-3 text-rose-300">{{error}}</div><div v-if="notice" role="status" class="rounded-lg bg-emerald-950/40 p-3 text-emerald-300">{{notice}}</div>
<section class="grid gap-5 xl:grid-cols-[1fr_0.85fr]">
<form class="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4" @submit.prevent="save"><h2 class="text-lg font-semibold">{{editing?'Edit article':'Create article'}}</h2>
<input v-model="form.title" required maxlength="180" placeholder="Article headline" class="w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/>
<input v-model="form.slug" required maxlength="90" placeholder="URL slug" class="w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/>
<textarea v-model="form.excerpt" maxlength="300" rows="3" placeholder="Short intro / article card excerpt (max 300)" class="w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/>
<div class="grid gap-3 sm:grid-cols-2"><select v-model="form.category" class="rounded-lg border border-slate-700 bg-slate-950 p-3"><option v-for="c in categories" :key="c">{{c}}</option></select><input v-model="form.author_name" maxlength="80" placeholder="Author" class="rounded-lg border border-slate-700 bg-slate-950 p-3"/></div>
<label class="block text-sm">Cover photo (JPG, PNG or WebP, max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" class="mt-2 block w-full text-sm" @change="selectFile"/></label><img v-if="preview" :src="preview" alt="Cover preview" class="max-h-64 w-full rounded-lg object-cover"/>
<textarea v-model="form.content" required minlength="40" rows="14" placeholder="Write article content in paragraphs (minimum 40 characters)." class="w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/>
<div class="flex flex-wrap gap-2"><select v-model="form.status" class="rounded-lg border border-slate-700 bg-slate-950 p-3"><option value="draft">Save draft</option><option value="published">Publish live</option></select><button :disabled="saving" class="rounded-lg bg-violet-600 px-5 py-3 font-semibold disabled:opacity-50">{{saving?'Saving…':'Save / publish'}}</button><button type="button" @click="reset" class="rounded-lg border px-4 py-3">New article</button></div></form>
<section class="space-y-3"><h2 class="text-lg font-semibold">Articles ({{posts.length}})</h2><div v-if="loading" class="text-slate-400">Loading posts…</div><div v-else-if="!posts.length" class="rounded border p-4 text-slate-400">No articles yet.</div>
<article v-for="p in posts" :key="p.id" class="flex gap-3 rounded-xl border border-slate-800 p-3"><img v-if="p.cover_image_url" :src="p.cover_image_url" :alt="p.title" class="h-20 w-24 rounded-lg object-cover"/><div class="min-w-0 flex-1"><div class="text-xs text-slate-400">{{p.category}} · {{p.status}}</div><div class="font-semibold">{{p.title}}</div><div class="flex flex-wrap gap-2 pt-2"><button @click="edit(p)" class="rounded border px-2 py-1 text-xs">Edit</button><NuxtLink v-if="p.status==='published'" :to="'/blog/'+p.slug" target="_blank" class="rounded border px-2 py-1 text-xs">View</NuxtLink><button :disabled="deletingId===p.id" @click="remove(p)" class="rounded border border-rose-900 px-2 py-1 text-xs text-rose-300 disabled:opacity-50">{{deletingId===p.id?'Deleting…':'Delete'}}</button></div></div></article></section></section></main>
</template>