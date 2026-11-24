export const useAuthTokens = () => {
  const supabase = useSupabase();

  const refreshAuthToken = async (): Promise<boolean> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Could not refresh the sign-in session: ${error.message}`);
    return !!data.session;
  };

  const getAuthTokenForRequest = async (): Promise<string | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Could not read the sign-in session: ${error.message}`);
    return data.session?.access_token ?? null;
  };

  const clearAuthSession = async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(`Could not sign out: ${error.message}`);
  };

  return { refreshAuthToken, getAuthTokenForRequest, clearAuthSession };
};
