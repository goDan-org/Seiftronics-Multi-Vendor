export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.server) return;

  if (import.meta.dev && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then(async (registrations) => {
      if (!registrations.length) return;
      await Promise.all(registrations.map((registration) => registration.unregister()));
      if (navigator.serviceWorker.controller && sessionStorage.getItem('godan:dev-sw-cleared') !== '1') {
        sessionStorage.setItem('godan:dev-sw-cleared', '1');
        window.location.reload();
      }
    });
  }

  void nuxtApp.runWithContext(async () => {
    const { loadProfile, isProfileLoaded } = useAuth();
    const { refreshCart, mergeGuestCart } = useCart();
    try {
      await loadProfile();
      isProfileLoaded.value = true;
      await mergeGuestCart();
      await refreshCart();
    } catch (error) {
      console.error('[init] Could not initialize the signed-in storefront:', error);
    }

    nuxtApp.$supabase?.auth.onAuthStateChange(() => {
      void nuxtApp.runWithContext(async () => {
        try {
          await loadProfile();
          await mergeGuestCart();
          await refreshCart();
        } catch (error) {
          console.error('[init] Could not refresh signed-in storefront state:', error);
        }
      });
    });
  });
});
