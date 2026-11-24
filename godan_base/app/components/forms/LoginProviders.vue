<script setup lang="ts">
const { loginWithProvider } = useAuth();
const { storeSettings } = useAppConfig();
const runtimeConfig = useRuntimeConfig();
const providers = runtimeConfig.public.authProviders ?? [];
const errorMessage = ref('');

const providerIcons: Record<string, string> = {
  FACEBOOK: 'ion:logo-facebook',
  GOOGLE: 'ion:logo-google',
  APPLE: 'ion:logo-apple',
};

const socialLoginsDisplay = storeSettings?.socialLoginsDisplay || 'buttons';
const socialLoginProviders = computed(() => providers.filter((provider) => ['google', 'facebook', 'apple'].includes(provider.toLowerCase())));
const labelFallback = (provider: string) => `Continue with ${provider.charAt(0).toUpperCase()}${provider.slice(1)}`;
const iconForProvider = (provider: string) => providerIcons[provider.toUpperCase()] ?? 'ion:log-in';

const startLogin = async (provider: string) => {
  const result = await loginWithProvider(provider);
  errorMessage.value = result.error ?? '';
};
</script>

<template>
  <div v-if="socialLoginProviders?.length">
    <div
      class="gap-4"
      :class="
        socialLoginsDisplay === 'buttons' ? 'grid gap-4 grid-cols-[repeat(auto-fit,minmax(180px,1fr))] justify-center' : ' flex gap-4 flex-wrap justify-center'
      ">
      <div v-for="(provider, index) in socialLoginProviders" :key="index">
        <button
          type="button"
          class="flex items-center justify-center gap-3 p-3 bg-white text-gray-700 rounded-lg shadow-xs hover:shadow transition duration-100 ease-in-out"
          @click="startLogin(provider)">
          <Icon :name="iconForProvider(provider)" size="20" />
          <span v-if="socialLoginsDisplay === 'buttons'">{{ labelFallback(provider) }}</span>
        </button>
      </div>
    </div>
    <p v-if="errorMessage" class="mt-4 text-sm text-red-600">{{ errorMessage }}</p>

    <!-- or continue with email -->
    <div class="flex items-center justify-center gap-4 mt-8 leading-none">
      <div class="border-b border-gray-300 w-1/3 flex-1"></div>
      <div class="text-gray-400">{{ $t('account.orContinueWithEmail') }}</div>
      <div class="border-b border-gray-300 w-1/3 flex-1"></div>
    </div>
  </div>
</template>
