-- Reset + stabilize auth provisioning foundation

-- 1) PROFILES: stop persisting email (keep column for compatibility but allow null)
ALTER TABLE public.profiles
  ALTER COLUMN email DROP NOT NULL;

UPDATE public.profiles
SET email = NULL;

-- 2) Ensure exactly one profile per user (dedupe then unique)
WITH ranked AS (
  SELECT id,
         user_id,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
  FROM public.profiles
)
DELETE FROM public.profiles p
USING ranked r
WHERE p.id = r.id
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_user_id_uidx
  ON public.profiles (user_id);

-- 3) Ensure exactly one role row per user (dedupe then unique)
WITH ranked AS (
  SELECT id,
         user_id,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
  FROM public.user_roles
)
DELETE FROM public.user_roles ur
USING ranked r
WHERE ur.id = r.id
  AND r.rn > 1;

-- 4) Canonicalize any legacy role strings (safe even if already canonical)
UPDATE public.user_roles
SET role = CASE
  WHEN role::text IN ('account manager', 'account-manager') THEN 'account_manager'::public.app_role
  WHEN role::text IN ('content creator', 'content-creator') THEN 'content_creator'::public.app_role
  ELSE role
END;

CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_id_uidx
  ON public.user_roles (user_id);

-- 5) Account Manager directory view (no email)
CREATE OR REPLACE VIEW public.account_managers_public AS
SELECT
  p.user_id,
  p.first_name,
  p.full_name
FROM public.profiles p
JOIN public.user_roles ur
  ON ur.user_id = p.user_id
WHERE ur.role = 'account_manager'::public.app_role
ORDER BY COALESCE(p.first_name, p.full_name);

GRANT SELECT ON public.account_managers_public TO authenticated;

-- 6) Single server-side, transactional provisioning function (idempotent)
CREATE OR REPLACE FUNCTION public.provision_user(
  _user_id uuid,
  _role public.app_role,
  _first_name text DEFAULT NULL,
  _full_name text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow self-provisioning, unless called by service_role
  IF auth.role() <> 'service_role' AND auth.uid() IS DISTINCT FROM _user_id THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  -- Upsert profile, never null-out existing names; never persist email
  INSERT INTO public.profiles (user_id, first_name, full_name, email, created_at, updated_at)
  VALUES (
    _user_id,
    NULLIF(_first_name, ''),
    NULLIF(_full_name, ''),
    NULL,
    now(),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    first_name = COALESCE(NULLIF(EXCLUDED.first_name, ''), public.profiles.first_name),
    full_name  = COALESCE(NULLIF(EXCLUDED.full_name, ''),  public.profiles.full_name),
    updated_at = now(),
    email      = NULL;

  -- Upsert role (one role per user)
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, _role)
  ON CONFLICT (user_id) DO UPDATE
  SET role = EXCLUDED.role;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.provision_user(uuid, public.app_role, text, text) TO authenticated;
