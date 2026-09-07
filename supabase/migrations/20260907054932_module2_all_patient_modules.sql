/*
# Hospital Patient Management System - All Modules Migration

## Overview
Extends the Module 1 schema to support full functionality for:
1. Appointments (book, reschedule, cancel) — adds INSERT/UPDATE/DELETE policies, queue token, reason fields
2. Queue Tracking — adds queue_entries table with real-time position tracking
3. Medical Reports — adds INSERT/UPDATE/DELETE policies, file_url, file_size, description fields
4. Medical History — adds INSERT/UPDATE/DELETE policies, converts to multi-row consultation records
5. Prescriptions — new table with medications, dosage, instructions, status
6. Referrals — new table for internal doctor-to-doctor referrals with priority and status
7. Notifications — already has full CRUD from Module 1

## New Tables

### queue_entries
- Real-time queue tracking per patient per doctor/department
- Token number, position, estimated wait, status

### prescriptions
- Patient prescriptions with doctor, medications, date range, status

### referrals
- Internal referrals from one doctor to another specialist
- Priority (routine/urgent/emergency), status (pending/scheduled/completed/cancelled)

## Modified Tables
### appointments
- Added queue_token_number, reason, cancellation_reason columns
- Added INSERT/UPDATE/DELETE policies

### medical_reports
- Added file_url, file_size, description, uploaded_by columns
- Added INSERT/UPDATE/DELETE policies

### medical_history
- Added visit_date, diagnosis, treatment, prescription, notes, doctor_name, department columns
- Added INSERT/UPDATE/DELETE policies
- Now stores multiple consultation records per patient (not just one summary row)

## Security
- RLS on all new tables with owner-scoped policies
- All policies verify patient ownership via patients.user_id = auth.uid()
- 4 separate CRUD policies per table (no FOR ALL)
*/

-- ============================================================================
-- 1. APPOINTMENTS — add columns + full CRUD policies
-- ============================================================================
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS queue_token_number text,
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text;

DROP POLICY IF EXISTS "insert_own_appointments" ON appointments;
CREATE POLICY "insert_own_appointments" ON appointments FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_appointments" ON appointments;
CREATE POLICY "update_own_appointments" ON appointments FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_appointments" ON appointments;
CREATE POLICY "delete_own_appointments" ON appointments FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- 2. QUEUE_ENTRIES — new table
-- ============================================================================
CREATE TABLE IF NOT EXISTS queue_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  doctor_name text NOT NULL,
  department text NOT NULL,
  token_number text NOT NULL,
  position integer NOT NULL DEFAULT 1,
  estimated_wait_minutes integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_consultation', 'completed', 'skipped')),
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  called_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_queue_entries_patient_id ON queue_entries(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_queue_entries_status ON queue_entries(status) WHERE status = 'waiting';

DROP TRIGGER IF EXISTS trg_queue_entries_updated_at ON queue_entries;
CREATE TRIGGER trg_queue_entries_updated_at
  BEFORE UPDATE ON queue_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE queue_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_queue_entries" ON queue_entries;
CREATE POLICY "select_own_queue_entries" ON queue_entries FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_queue_entries" ON queue_entries;
CREATE POLICY "insert_own_queue_entries" ON queue_entries FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_queue_entries" ON queue_entries;
CREATE POLICY "update_own_queue_entries" ON queue_entries FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_queue_entries" ON queue_entries;
CREATE POLICY "delete_own_queue_entries" ON queue_entries FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- 3. MEDICAL_REPORTS — add columns + full CRUD policies
-- ============================================================================
ALTER TABLE medical_reports
  ADD COLUMN IF NOT EXISTS file_url text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS uploaded_by text DEFAULT 'doctor';

DROP POLICY IF EXISTS "insert_own_medical_reports" ON medical_reports;
CREATE POLICY "insert_own_medical_reports" ON medical_reports FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_medical_reports" ON medical_reports;
CREATE POLICY "update_own_medical_reports" ON medical_reports FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_medical_reports" ON medical_reports;
CREATE POLICY "delete_own_medical_reports" ON medical_reports FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- 4. MEDICAL_HISTORY — add columns + full CRUD policies
-- ============================================================================
ALTER TABLE medical_history
  ADD COLUMN IF NOT EXISTS visit_date date,
  ADD COLUMN IF NOT EXISTS diagnosis text,
  ADD COLUMN IF NOT EXISTS treatment text,
  ADD COLUMN IF NOT EXISTS prescription text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS department text;

DROP POLICY IF EXISTS "insert_own_medical_history" ON medical_history;
CREATE POLICY "insert_own_medical_history" ON medical_history FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_medical_history" ON medical_history;
CREATE POLICY "update_own_medical_history" ON medical_history FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_medical_history" ON medical_history;
CREATE POLICY "delete_own_medical_history" ON medical_history FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- 5. PRESCRIPTIONS — new table
-- ============================================================================
CREATE TABLE IF NOT EXISTS prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_name text NOT NULL,
  department text NOT NULL,
  medications text NOT NULL,
  dosage text NOT NULL,
  instructions text,
  prescribed_date date NOT NULL DEFAULT CURRENT_DATE,
  valid_until date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'expired', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id, prescribed_date DESC);

DROP TRIGGER IF EXISTS trg_prescriptions_updated_at ON prescriptions;
CREATE TRIGGER trg_prescriptions_updated_at
  BEFORE UPDATE ON prescriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_prescriptions" ON prescriptions;
CREATE POLICY "select_own_prescriptions" ON prescriptions FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_prescriptions" ON prescriptions;
CREATE POLICY "insert_own_prescriptions" ON prescriptions FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_prescriptions" ON prescriptions;
CREATE POLICY "update_own_prescriptions" ON prescriptions FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_prescriptions" ON prescriptions;
CREATE POLICY "delete_own_prescriptions" ON prescriptions FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- 6. REFERRALS — new table
-- ============================================================================
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  referring_doctor text NOT NULL,
  referring_department text NOT NULL,
  specialist_name text NOT NULL,
  specialist_department text NOT NULL,
  reason text NOT NULL,
  notes text,
  priority text NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine', 'urgent', 'emergency')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'completed', 'cancelled')),
  referred_date date NOT NULL DEFAULT CURRENT_DATE,
  scheduled_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_patient_id ON referrals(patient_id, referred_date DESC);

DROP TRIGGER IF EXISTS trg_referrals_updated_at ON referrals;
CREATE TRIGGER trg_referrals_updated_at
  BEFORE UPDATE ON referrals
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_referrals" ON referrals;
CREATE POLICY "select_own_referrals" ON referrals FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_referrals" ON referrals;
CREATE POLICY "insert_own_referrals" ON referrals FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_referrals" ON referrals;
CREATE POLICY "update_own_referrals" ON referrals FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_referrals" ON referrals;
CREATE POLICY "delete_own_referrals" ON referrals FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
  );
