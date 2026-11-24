import pkg from '../../../godan_base/package.json';
import { useToggle } from '@vueuse/core';

export function useHelpers() {
  const runtimeConfig = useRuntimeConfig();
  const requestOrigin = import.meta.server ? useRequestURL().origin : import.meta.client ? window.location.origin : undefined;
  const isShowingMobileMenu = useState<boolean>('isShowingMobileMenu', () => false);
  const storefrontVersionInfo = pkg.version || '0.0.0';
  const productsPerPage = runtimeConfig.public.PRODUCTS_PER_PAGE || 24;
  const socialSeoAccounts = runtimeConfig.public.SOCIAL_SEO_ACCOUNTS ?? [];
  const frontEndUrl = runtimeConfig.public.SITE_URL?.replace(/\/$/, '') || requestOrigin;
  const toggleMobileMenu = useToggle(isShowingMobileMenu);
  const isDev = import.meta.dev;
  const FALLBACK_IMG = '/images/placeholder.jpg';

  const removeBodyClass = (className: string): void => {
    if (import.meta.client) document.body.classList.remove(className);
  };

  const addBodyClass = (className: string): void => {
    if (import.meta.client) document.body.classList.add(className);
  };

  const toggleBodyClass = (className: string): void => {
    if (import.meta.client) document.body.classList.toggle(className);
  };

  const formatDate = (date?: string | null): string =>
    date ? new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';

  const stripHtml = (value: string | null | undefined = ''): string => (value === null ? '' : value.replace(/<[^>]+>/g, ''));

  const formatPrice = (price: string | number | null | undefined): string => {
    const currencyCode = runtimeConfig.public.CURRENCY_CODE || 'KES';
    if (price === null || price === undefined) return '';
    if (typeof price === 'number') {
      return Number.isFinite(price) ? price.toLocaleString('en-KE', { style: 'currency', currency: currencyCode }) : '';
    }

    const normalized = stripHtml(price)
      .replace(/[^0-9,.-]/g, '')
      .trim();
    const decimalNormalized = normalized.includes(',') && !normalized.includes('.') ? normalized.replace(',', '.') : normalized.replaceAll(',', '');
    const parsed = Number.parseFloat(decimalNormalized);
    return Number.isFinite(parsed) ? parsed.toLocaleString('en-KE', { style: 'currency', currency: currencyCode }) : price;
  };

  const scrollToTop = (): void => {
    if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getErrorMessage = (error: unknown): string | undefined => {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    if (typeof error !== 'object' || error === null || !('message' in error)) return undefined;
    return typeof error.message === 'string' ? error.message : undefined;
  };

  const getDomain = (url: string): string => {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  };

  return {
    isShowingMobileMenu,
    storefrontVersionInfo,
    productsPerPage,
    socialSeoAccounts,
    frontEndUrl,
    isDev,
    FALLBACK_IMG,
    addBodyClass,
    removeBodyClass,
    toggleBodyClass,
    toggleMobileMenu,
    formatDate,
    formatPrice,
    scrollToTop,
    stripHtml,
    getErrorMessage,
    getDomain,
  };
}
