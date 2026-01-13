-- Make provisioning idempotent via real UPSERT targets.
-- Adds unique keys required for upsert on user_id.

-- 1) profiles: ensure one row per user_id
DELETE FROM public.profiles a
USING public.profiles b
WHERE a.user_id = b.user_id
  AND a.ctid < b.ctid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'profiles_user_id_uidx'
  ) THEN
    EXECUTE 'CREATE UNIQUE INDEX profiles_user_id_uidx ON public.profiles (user_id)';
  END IF;
END $$;

-- 2) user_roles: enforce a single canonical role row per user.
-- Keep the newest role if duplicates exist.
DELETE FROM public.user_roles ur
USING public.user_roles ur2
WHERE ur.user_id = ur2.user_id
  AND (
    ur.created_at < ur2.created_at
    OR (ur.created_at = ur2.created_at AND ur.ctid < ur2.ctid)
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'user_roles_user_id_uidx'
  ) THEN
    EXECUTE 'CREATE UNIQUE INDEX user_roles_user_id_uidx ON public.user_roles (user_id)';
  END IF;
END $$;