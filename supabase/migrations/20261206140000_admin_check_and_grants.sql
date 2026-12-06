-- Run if admin login says "does not have admin access" but user_roles is correct.

grant usage on schema public to anon, authenticated;

grant select on public.user_roles to authenticated;
grant select on public.profiles to authenticated;

create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.current_user_is_admin() to authenticated;