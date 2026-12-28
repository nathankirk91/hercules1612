-- Enable Row Level Security on application tables in public.
-- No anon/authenticated policies are created, so PostgREST with the anon key
-- cannot read or write these tables. Prisma connects as the postgres role,
-- which bypasses RLS as table owner, so the app continues to work.
-- ENABLE ROW LEVEL SECURITY is idempotent.

ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permit_sign_off_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permit_sign_off_slot_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."calculations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."calculation_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_run_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."inspection_actions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permit_number_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permit_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_notification_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tanks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tank_level_readings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tank_level_reading_audits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
