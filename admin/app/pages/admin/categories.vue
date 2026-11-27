<script setup lang="ts">
definePageMeta({ layout: 'admin' });

type Category = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  short_description: string | null;
  image_url: string | null;
  secondary_image_url: string | null;
};

const supabase = useNuxtApp().$supabase as any;
const checking = ref(true);
const allowed = ref(false);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const notice = ref('');
const categories = ref<Category[]>([]);
const editingId = ref<string | null>(null);
const showForm = ref(false);
const selectedImage = ref<File | null>(null);
const imagePreview = ref<string | null>(null);
const removeImage = ref(false);
const selectedImage2 = ref<File | null>(null);
const imagePreview2 = ref<string | null>(null);
const removeImage2 = ref(false);
const form = reactive({ name: '', parent_id: '', short_description: '' });

function clearPreview() {
  if (imagePreview.value?.startsWith('blob:')) URL.revokeObjectURL(imagePreview.value);
  imagePreview.value = null;
  selectedImage.value = null;
  if (imagePreview2.value?.startsWith('blob:')) URL.revokeObjectURL(imagePreview2.value);
  imagePreview2.value = null;
  selectedImage2.value = null;
}

function resetForm() {
  clearPreview();
  editingId.value = null;
  form.name = '';
  form.parent_id = '';
  form.short_description = '';
  removeImage.value = false;
}

function editCategory(category: Category) {
  clearPreview();
  editingId.value = category.id;
  form.name = category.name;
  form.parent_id = category.parent_id || '';
  form.short_description = category.short_description || '';
  imagePreview.value = category.image_url;
  imagePreview2.value = category.secondary_image_url;
  removeImage.value = false;
  removeImage2.value = false;
  showForm.value = true;
}

function selectImage(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] || null;
  input.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    error.value = 'Category images must be JPG, PNG or WebP and no larger than 5 MB.';
    return;
  }
  clearPreview();
  selectedImage.value = file;
  imagePreview.value = URL.createObjectURL(file);
  removeImage.value = false;
  error.value = '';
}

function selectImage2(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] || null;
  input.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    error.value = 'Category images must be JPG, PNG or WebP and no larger than 5 MB each.';
    return;
  }
  if (imagePreview2.value?.startsWith('blob:')) URL.revokeObjectURL(imagePreview2.value);
  selectedImage2.value = file;
  imagePreview2.value = URL.createObjectURL(file);
  removeImage2.value = false;
  error.value = '';
}
function clearCategoryImage2() {
  if (imagePreview2.value?.startsWith('blob:')) URL.revokeObjectURL(imagePreview2.value);
  imagePreview2.value = null;
  selectedImage2.value = null;
  removeImage2.value = true;
}
function clearCategoryImage() {
  clearPreview();
  removeImage.value = true;
}

async function uploadCategoryImage(categoryId: string, file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${categoryId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from('category-images').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) return { error: uploadError.message, url: null as string | null };
  const { data } = supabase.storage.from('category-images').getPublicUrl(path);
  return { error: null as string | null, url: data.publicUrl };
}

async function load() {
  if (!supabase) return;
  loading.value = true;
  const { data, error: loadError } = await supabase
    .from('categories')
    .select('id,name,slug,parent_id,short_description,image_url,secondary_image_url')
    .order('name');
  if (loadError) error.value = loadError.message;
  else categories.value = (data || []) as Category[];
  loading.value = false;
}

onMounted(async () => {
  if (!supabase) {
    error.value = 'Supabase is not configured.';
    checking.value = false;
    return;
  }
  const { data: user, error: authError } = await supabase.auth.getUser();
  if (authError || !user.user) {
    await navigateTo('/login');
    return;
  }
  const { data: role, error: roleError } = await supabase.rpc('is_godan_admin');
  if (roleError) {
    error.value = 'Admin access verification failed. Apply admin migration.';
    checking.value = false;
    return;
  }
  allowed.value = role === true;
  checking.value = false;
  if (allowed.value) await load();
});

async function save() {
  if (!supabase) return;
  error.value = '';
  notice.value = '';
  const name = form.name.trim();
  const description = form.short_description.trim();
  if (name.length < 2) {
    error.value = 'Category name is required.';
    return;
  }
  if (description.length > 180) {
    error.value = 'Short description must be 180 characters or fewer.';
    return;
  }

  saving.value = true;
  const payload = {
    name,
    parent_id: form.parent_id || null,
    short_description: description || null,
    ...(removeImage.value ? { image_url: null } : {}),
    ...(removeImage2.value ? { secondary_image_url: null } : {}),
  };
  let categoryId = editingId.value;
  let saveError: any = null;

  if (editingId.value) {
    const { error: updateError } = await supabase.from('categories').update(payload).eq('id', editingId.value);
    saveError = updateError;
  } else {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomUUID().slice(0, 6);
    const { data, error: insertError } = await supabase.from('categories').insert({ ...payload, slug }).select('id').single();
    saveError = insertError;
    categoryId = data?.id || null;
  }

  if (saveError || !categoryId) {
    error.value = saveError?.message || 'Could not save category.';
    saving.value = false;
    return;
  }

  if (selectedImage.value) {
    const uploaded = await uploadCategoryImage(categoryId, selectedImage.value);
    if (uploaded.error || !uploaded.url) {
      error.value = `Category saved, but image upload failed: ${uploaded.error || 'No image URL returned'}`;
      editingId.value = categoryId;
      showForm.value = true;
      await load();
      saving.value = false;
      return;
    }
    const { error: imageSaveError } = await supabase.from('categories').update({ image_url: uploaded.url }).eq('id', categoryId);
    if (imageSaveError) {
      error.value = `Image uploaded, but its category link could not be saved: ${imageSaveError.message}`;
      editingId.value = categoryId;
      showForm.value = true;
      await load();
      saving.value = false;
      return;
    }
  }

  if (selectedImage2.value) {
    const uploaded = await uploadCategoryImage(categoryId, selectedImage2.value);
    if (uploaded.error || !uploaded.url) {
      error.value = `Category saved, but second image upload failed: ${uploaded.error || 'No image URL returned'}`;
      editingId.value = categoryId;
      showForm.value = true;
      await load();
      saving.value = false;
      return;
    }
    const { error: imageSaveError } = await supabase.from('categories').update({ secondary_image_url: uploaded.url }).eq('id', categoryId);
    if (imageSaveError) {
      error.value = `Second image uploaded, but its category link could not be saved: ${imageSaveError.message}`;
      editingId.value = categoryId;
      showForm.value = true;
      await load();
      saving.value = false;
      return;
    }
  }
  notice.value = editingId.value ? 'Category updated.' : 'Category created.';
  showForm.value = false;
  resetForm();
  await load();
  saving.value = false;
}
</script>

<template>
  <main class="min-h-screen bg-slate-950 text-slate-100">
    <div v-if="checking" class="grid min-h-screen place-items-center text-slate-400">Checking access…</div>
    <div v-else-if="!allowed" class="grid min-h-screen place-items-center p-6">
      <section class="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h1 class="text-xl font-semibold">Admin access required</h1>
        <p class="mt-2 text-sm text-slate-400">{{ error || 'Unauthorized.' }}</p>
        <NuxtLink to="/" class="mt-5 inline-block rounded-lg bg-violet-600 px-4 py-2">Admin home</NuxtLink>
      </section>
    </div>
    <div v-else class="mx-auto max-w-6xl p-4 py-8 sm:px-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <NuxtLink to="/" class="text-sm text-violet-400">← Admin dashboard</NuxtLink>
          <h1 class="mt-2 text-2xl font-bold">Categories</h1>
          <p class="mt-1 text-sm text-slate-400">Manage category names, descriptions and storefront images.</p>
        </div>
        <button @click="showForm = !showForm" class="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold">{{ showForm ? 'Close' : '＋ New category' }}</button>
      </header>

      <div v-if="error" class="mt-5 rounded-lg border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-300">{{ error }}</div>
      <div v-if="notice" class="mt-5 rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-sm text-emerald-300">{{ notice }}</div>

      <form v-if="showForm" @submit.prevent="save" class="mt-5 grid gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:grid-cols-2">
        <label class="grid gap-1 text-sm">Category name
          <input v-model="form.name" required minlength="2" maxlength="100" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" />
        </label>
        <label class="grid gap-1 text-sm">Parent category
          <select v-model="form.parent_id" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2">
            <option value="">None</option>
            <option v-for="category in categories.filter(category => category.id !== editingId)" :key="category.id" :value="category.id">{{ category.name }}</option>
          </select>
        </label>
        <label class="grid gap-1 text-sm sm:col-span-2">Short description
          <textarea v-model="form.short_description" maxlength="180" rows="2" placeholder="A short line to help customers understand this category…" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" />
          <span class="text-xs text-slate-500">{{ form.short_description.length }}/180 characters</span>
        </label>

        <div class="grid gap-2 sm:col-span-2">
          <label class="grid gap-1 text-sm">Category display image <span class="text-xs text-slate-500 font-normal">JPG, PNG or WebP · max 5 MB</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="selectImage" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          </label>
          <div v-if="imagePreview" class="flex flex-wrap items-center gap-3">
            <img :src="imagePreview" alt="Category image preview" class="h-32 w-32 rounded-lg border border-slate-700 object-cover" />
            <button type="button" @click="clearCategoryImage" class="rounded-md border border-slate-700 px-3 py-2 text-sm hover:border-rose-500">Remove image</button>
          </div>
          <p v-else class="text-xs text-slate-500">{{ removeImage ? 'The current category image will be removed.' : 'No category image selected. The storefront will use its default image.' }}</p>

          <div class="rounded-xl border border-dashed border-slate-700 p-3">
            <div class="mb-2 flex items-center justify-between"><span class="text-sm font-semibold">Supporting image (optional)</span><span class="text-xs text-slate-500">2 of 2</span></div>
            <label v-if="!imagePreview2" class="flex h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg bg-slate-950 text-slate-400 hover:bg-slate-950/80">
              <span class="text-2xl text-violet-300">＋</span><span class="text-sm">Add second category photo</span><span class="text-xs">JPG, PNG or WebP · up to 5 MB</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" @change="selectImage2" class="sr-only" />
            </label>
            <div v-else class="relative overflow-hidden rounded-lg">
              <img :src="imagePreview2" alt="Supporting category photo preview" class="h-36 w-full rounded-lg object-cover" />
              <button type="button" @click="clearCategoryImage2" class="absolute right-2 top-2 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs text-white hover:bg-rose-700">Remove second image</button>
            </div>
            <p v-if="removeImage2" class="mt-2 text-xs text-amber-300">Second image will be removed when saved.</p>
          </div>
        </div>

        <div class="flex gap-2 sm:col-span-2">
          <button :disabled="saving" class="rounded-lg bg-violet-600 px-4 py-2 font-semibold disabled:opacity-50">{{ saving ? 'Saving…' : editingId ? 'Update category' : 'Create category' }}</button>
          <button type="button" @click="resetForm" class="rounded-lg border border-slate-700 px-4 py-2">Reset</button>
        </div>
      </form>

      <section class="mt-6 rounded-xl border border-slate-800 bg-slate-900">
        <div v-if="loading" class="p-8 text-center text-slate-400">Loading categories…</div>
        <div v-else-if="!categories.length" class="p-8 text-center text-slate-400">No categories yet.</div>
        <div v-else class="overflow-x-auto">
          <table class="w-full min-w-[700px] text-sm">
            <thead class="text-slate-400"><tr><th class="p-3 text-left">Category</th><th class="p-3 text-left">Description</th><th class="p-3 text-left">Slug</th><th class="p-3 text-left">Parent</th><th class="p-3">Action</th></tr></thead>
            <tbody>
              <tr v-for="category in categories" :key="category.id" class="border-t border-slate-800">
                <td class="p-3 font-medium"><div class="flex items-center gap-3"><img v-if="category.image_url" :src="category.image_url" :alt="category.name" class="h-12 w-12 rounded-lg object-cover" /><div>{{ category.name }}<span v-if="!category.image_url" class="mt-1 block text-xs text-slate-500">No image</span></div></div></td>
                <td class="p-3 max-w-xs text-slate-400">{{ category.short_description || '—' }}</td>
                <td class="p-3 text-slate-500">{{ category.slug }}</td>
                <td class="p-3">{{ categories.find(parent => parent.id === category.parent_id)?.name || '—' }}</td>
                <td class="p-3 text-center"><button @click="editCategory(category)" class="rounded-md border border-slate-700 px-3 py-1.5 hover:border-violet-500">Edit</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>
