import type { ApiResponse, AuthResponse, CreateAccountInput, Customer, DownloadableItem, LoginClient, Order, RegisterCustomerInput, Viewer } from '#types/gql';

type ProfileRow = {
  id: string;
  display_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_seller: boolean;
  billing_address: Record<string, unknown> | null;
  shipping_address: Record<string, unknown> | null;
};

export const useAuth = () => {
  const supabase = useSupabase();
  const { refreshCart, updateCart, mergeGuestCart } = useCart();
  const { getErrorMessage } = useHelpers();
  const router = useRouter();

  const customer = useState<Customer>('customer', () => ({ billing: {}, shipping: {} }));
  const viewer = useState<Viewer | null>('viewer', () => null);
  const isPending = useState<boolean>('isPending', () => false);
  const orders = useState<Order[] | null>('orders', () => null);
  const downloads = useState<DownloadableItem[] | null>('downloads', () => null);
  const loginClients = useState<LoginClient[] | null>('loginClients', () => []);
  const returnUrl = useState<string | null>('loginReturnUrl', () => null);
  const isProfileLoaded = useState<boolean>('isProfileLoaded', () => false);

  const authError = (error: unknown): AuthResponse => ({ success: false, error: getErrorMessage(error) });

  const loadProfile = async (): Promise<void> => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw new Error(`Could not read the sign-in session: ${sessionError.message}`);
    const user = sessionData.session?.user;
    if (!user) {
      viewer.value = null;
      customer.value = { billing: {}, shipping: {} };
      isProfileLoaded.value = true;
      return;
    }

    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw new Error(`Could not load your profile: ${error.message}`);
    const profile = data as ProfileRow | null;
    const name = profile?.display_name || '';
    const [firstName = '', ...lastNameParts] = name.split(' ');
    const lastName = lastNameParts.join(' ');
    viewer.value = {
      id: user.id,
      databaseId: user.id,
      email: user.email,
      username: user.email ?? '',
      firstName,
      lastName,
      avatar: { url: profile?.avatar_url ?? null },
    };
    customer.value = {
      id: user.id,
      email: user.email,
      firstName,
      lastName,
      displayName: profile?.display_name ?? name,
      username: user.email ?? '',
      billing: { ...(profile?.billing_address ?? {}), email: user.email },
      shipping: { ...(profile?.shipping_address ?? profile?.billing_address ?? {}), email: user.email },
    };
    isProfileLoaded.value = true;
  };

  const updateCustomer = (payload: Customer): void => {
    customer.value = payload;
  };

  const updateViewer = (payload: Viewer | null): void => {
    viewer.value = payload;
  };

  const updateProfile = async (input: {
    firstName?: string;
    lastName?: string;
    email?: string | null;
    billing?: Record<string, unknown>;
    shipping?: Record<string, unknown>;
  }): Promise<void> => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error('Sign in to update your profile.');

    const displayName = [input.firstName ?? customer.value.firstName, input.lastName ?? customer.value.lastName].filter(Boolean).join(' ');
    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        ...(input.firstName !== undefined || input.lastName !== undefined ? { display_name: displayName } : {}),
        ...(input.billing ? { billing_address: input.billing, phone: String(input.billing.phone ?? '') } : {}),
        ...(input.shipping ? { shipping_address: input.shipping } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', userData.user.id)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(`Could not update your profile: ${error.message}`);
    if (!updatedProfile) throw new Error('Your profile could not be found.');
    if (input.email && input.email !== userData.user.email) {
      const { error: emailError } = await supabase.auth.updateUser({ email: input.email });
      if (emailError) throw new Error(`Could not update your email: ${emailError.message}`);
    }
    await loadProfile();
  };

  const changePassword = async (password: string): Promise<void> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(`Could not update your password: ${error.message}`);
  };

  const loginUser = async (credentials: CreateAccountInput): Promise<AuthResponse> => {
    isPending.value = true;
    try {
      const email = credentials.username;
      const { error } = await supabase.auth.signInWithPassword({ email, password: credentials.password });
      if (error) return { success: false, error: error.message };
      isProfileLoaded.value = false;
      await loadProfile();
      await mergeGuestCart();
      await refreshCart();
      return { success: true };
    } catch (error) {
      return authError(error);
    } finally {
      isPending.value = false;
    }
  };

  const loginWithProvider = async (provider: string): Promise<AuthResponse> => {
    try {
      const normalizedProvider = provider.toLowerCase();
      if (normalizedProvider !== 'google' && normalizedProvider !== 'facebook' && normalizedProvider !== 'apple') {
        return { success: false, error: 'This sign-in provider is not supported.' };
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: normalizedProvider,
        options: { redirectTo: `${window.location.origin}/my-account` },
      });
      return error ? { success: false, error: error.message } : { success: true };
    } catch (error) {
      return authError(error);
    }
  };

  const logoutUser = async (): Promise<AuthResponse> => {
    isPending.value = true;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
      viewer.value = null;
      customer.value = { billing: {}, shipping: {} };
      orders.value = null;
      downloads.value = null;
      isProfileLoaded.value = true;
      updateCart(null);
      await router.push('/');
      return { success: true };
    } catch (error) {
      return authError(error);
    } finally {
      isPending.value = false;
    }
  };

  const registerUser = async (userInfo: RegisterCustomerInput): Promise<AuthResponse> => {
    isPending.value = true;
    try {
      const { error } = await supabase.auth.signUp({
        email: userInfo.email,
        password: userInfo.password,
        options: { data: { display_name: [userInfo.firstName, userInfo.lastName].filter(Boolean).join(' ') } },
      });
      return error ? { success: false, error: error.message } : { success: true };
    } catch (error) {
      return authError(error);
    } finally {
      isPending.value = false;
    }
  };

  const sendResetPasswordEmail = async ({ username }: { username: string }): Promise<AuthResponse> => {
    const { error } = await supabase.auth.resetPasswordForEmail(username, {
      redirectTo: `${window.location.origin}/my-account/lost-password`,
    });
    return error ? { success: false, error: error.message } : { success: true };
  };

  const resetPasswordWithKey = async ({ password }: { key?: string; login?: string; password: string }): Promise<AuthResponse> => {
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { success: false, error: error.message } : { success: true };
  };

  const getOrders = async (): Promise<ApiResponse<Order[]>> => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return { success: false, error: 'Sign in to view your orders.' };
    const { data, error } = await supabase.from('orders').select('id,status,total,currency,created_at').eq('user_id', userData.user.id).order('created_at', { ascending: false });
    if (error) return { success: false, error: error.message };
    const result = ((data ?? []) as Array<{ id: string; status: string; total: number; currency: string; created_at: string }>).map((order) => ({
      id: order.id,
      databaseId: order.id,
      status: order.status.toUpperCase(),
      total: new Intl.NumberFormat('en-KE', { style: 'currency', currency: order.currency }).format(order.total),
      rawTotal: String(order.total),
      currency: order.currency,
      date: order.created_at,
      orderNumber: order.id.slice(0, 8).toUpperCase(),
    }));
    orders.value = result;
    return { success: true, data: result };
  };

  const getDownloads = async (): Promise<ApiResponse<DownloadableItem[]>> => {
    downloads.value = [];
    return { success: true, data: [] };
  };

  const updateLoginClients = (payload: LoginClient[]): void => {
    loginClients.value = payload;
  };

  const navigateToLogin = (currentRoute?: string) => {
    const route = currentRoute || (import.meta.client ? window.location.pathname + window.location.search : '');
    if (route && route !== '/my-account') returnUrl.value = route;
    return navigateTo('/my-account');
  };

  const handlePostLoginRedirect = () => {
    if (!returnUrl.value || returnUrl.value === '/my-account') return null;
    const destination = returnUrl.value;
    returnUrl.value = null;
    return navigateTo(destination);
  };

  const avatar = computed(() => viewer.value?.avatar?.url ?? null);

  return {
    viewer,
    customer,
    isPending,
    orders,
    downloads,
    avatar,
    loginUser,
    loginClients,
    loginWithProvider,
    updateCustomer,
    updateViewer,
    updateProfile,
    changePassword,
    logoutUser,
    registerUser,
    sendResetPasswordEmail,
    resetPasswordWithKey,
    getOrders,
    getDownloads,
    updateLoginClients,
    navigateToLogin,
    handlePostLoginRedirect,
    loadProfile,
    isProfileLoaded,
  };
};
