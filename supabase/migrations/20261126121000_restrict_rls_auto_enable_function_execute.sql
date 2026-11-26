-- Event-trigger functions are invoked by PostgreSQL event triggers, not by the API.
-- Keep the trigger installed while removing direct RPC execution privileges.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
