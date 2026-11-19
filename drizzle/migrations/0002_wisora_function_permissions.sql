REVOKE EXECUTE ON FUNCTION public.create_profile() FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_content_change() FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE POLICY admin_profile_read ON public.profiles FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));