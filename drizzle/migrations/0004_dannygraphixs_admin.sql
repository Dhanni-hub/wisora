-- Grant Wisora administration to Danny Graphixs when this email has an auth account.
-- Run after the Supabase auth user has been created.
DO $$
DECLARE
  target_user_id uuid;
BEGIN
  SELECT id INTO target_user_id
  FROM auth.users
  WHERE lower(email)='dannygraphixs@gmail.com'
  LIMIT 1;

  IF target_user_id IS NOT NULL THEN
    INSERT INTO public.user_roles(user_id,role)
    VALUES(target_user_id,'admin')
    ON CONFLICT(user_id,role) DO NOTHING;

    INSERT INTO public.profiles(id,display_name)
    VALUES(target_user_id,'Danny Graphixs')
    ON CONFLICT(id) DO UPDATE
      SET display_name=COALESCE(NULLIF(public.profiles.display_name,''),'Danny Graphixs');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_dannygraphixs_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF lower(NEW.email)='dannygraphixs@gmail.com' THEN
    INSERT INTO public.user_roles(user_id,role)
    VALUES(NEW.id,'admin')
    ON CONFLICT(user_id,role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS wisora_dannygraphixs_admin ON auth.users;
CREATE TRIGGER wisora_dannygraphixs_admin
AFTER INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.promote_dannygraphixs_admin();
