declare module 'nuxt/schema' {
  interface PublicRuntimeConfig {
    PRIMARY_COLOR: string;
    LOGO: string;
    PRODUCTS_PER_PAGE: number;
    MAX_PRICE: number;
    SITE_URL: string;
    CURRENCY_CODE: string;
    CURRENCY_SYMBOL: string;
    SOCIAL_SEO_ACCOUNTS: Array<{ provider: string; url?: string; handle?: string }>;
    supabase: {
      url: string;
      anonKey: string;
    };
    apiBase: string;
    authProviders: string[];
  }
}

export {};
