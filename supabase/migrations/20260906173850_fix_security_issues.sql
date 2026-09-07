/*
# Fix Security Issues from Advisor

1. Policy Fixes
- Drop the `insert_own_patient` FOR ALL policy on `patients` and recreate as FOR INSERT only.
- Add a DELETE policy on `patients` so authenticated users can delete their own record.
2. Function Security
- Revoke EXECUTE on `generate_patient_id` from anon and authenticated — it is only called
  internally by the `set_patient_code` trigger, never directly by API clients.
- Set `search_path` on `set_updated_at` and `set_patient_code` trigger functions to `public`.
3. Notes
- `patient_id_counters` intentionally has RLS enabled with no policies — it is only accessed
  by the `generate_patient_id` SECURITY DEFINER function which bypasses RLS. This is correct.
*/

-- Fix patients INSERT policy: drop the FOR ALL version, recreate as INSERT-only
DROP POLICY IF EXISTS "insert_own_patient" ON patients;
CREATE POLICY "insert_own_patient"
ON patients FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Add missing DELETE policy on patients
DROP POLICY IF EXISTS "delete_own_patient" ON patients;
CREATE POLICY "delete_own_patient"
ON patients FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Revoke EXECUTE on generate_patient_id from anon and authenticated
-- (it's only called by the set_patient_code trigger, not by API clients)
REVOKE EXECUTE ON FUNCTION generate_patient_id() FROM anon, authenticated;

-- Set search_path on trigger functions to satisfy the mutable search_path linter
ALTER FUNCTION set_updated_at() SET search_path = public;
ALTER FUNCTION set_patient_code() SET search_path = public;
