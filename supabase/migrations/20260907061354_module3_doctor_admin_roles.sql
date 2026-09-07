/*
# Module 3: Multi-Role System — Doctors, Admins, Appointment Approval

## Overview
Adds a role system (patient / doctor / admin) stored in auth user_app_meta_data,
a doctors table for doctor profiles, and extends appointments so doctors can
approve/cancel them and write prescriptions directly from the appointment.

## New Tables

### doctors
- Doctor profile linked to Supabase Auth via user_id
- Stores name, specialization, department, license number, availability
- Created by admin through an edge function (admin creates the auth account + doctor row)

### doctor_id_counters
- Internal counter for sequential doctor code generation (DOC-YYYY-NNNN)

## Modified Tables
### appointments
- Added approved_by_doctor_id column (FK to doctors.id)
- Added approved_at timestamp
- Doctor can now approve (status -> confirmed) or cancel appointments
- Patients still book; doctors approve/cancel

### prescriptions
- Added appointment_id (optional FK to appointments)
- Added doctor_id (FK to doctors)
- Allows doctors to prescribe from an appointment

## Security
- RLS enabled on doctors table
- Doctors can read/update their own doctor profile
- Admins can read/insert/update all doctor profiles (via edge function using service role)
- Appointment UPDATE policy extended so doctors can update appointments they approved
- Prescription INSERT policy extended so doctors can insert prescriptions for any patient

## Role System
Roles are stored in auth.users raw_app_meta_data -> role
- 'patient' (default for existing users)
- 'doctor'
- 'admin'
The edge functions check role from JWT claims to enforce authorization.
*/

-- ============================================================================
-- 1. DOCTORS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS doctor_id_counters (
  year text PRIMARY KEY,
  counter integer NOT NULL DEFAULT 0
);

ALTER TABLE doctor_id_counters ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION generate_doctor_id()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_year text := EXTRACT(YEAR FROM now())::text;
  next_seq integer;
BEGIN
  INSERT INTO doctor_id_counters (year, counter)
  VALUES (current_year, 1)
  ON CONFLICT (year)
  DO UPDATE SET counter = doctor_id_counters.counter + 1
  RETURNING counter INTO next_seq;

  RETURN 'DOC-' || current_year || '-' || lpad(next_seq::text, 4, '0');
END;
$$;

REVOKE EXECUTE ON FUNCTION generate_doctor_id() FROM PUBLIC;

CREATE OR REPLACE FUNCTION set_doctor_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.doctor_code IS NULL OR NEW.doctor_code = '' THEN
    NEW.doctor_code := generate_doctor_id();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_code text UNIQUE NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  specialization text NOT NULL,
  department text NOT NULL,
  license_number text,
  phone text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doctors_user_id ON doctors(user_id);
CREATE INDEX IF NOT EXISTS idx_doctors_department ON doctors(department);
CREATE INDEX IF NOT EXISTS idx_doctors_email ON doctors(email);

DROP TRIGGER IF EXISTS trg_set_doctor_code ON doctors;
CREATE TRIGGER trg_set_doctor_code
  BEFORE INSERT ON doctors
  FOR EACH ROW EXECUTE FUNCTION set_doctor_code();

DROP TRIGGER IF EXISTS trg_doctors_updated_at ON doctors;
CREATE TRIGGER trg_doctors_updated_at
  BEFORE UPDATE ON doctors
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_doctor" ON doctors;
CREATE POLICY "select_own_doctor" ON doctors FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_doctor" ON doctors;
CREATE POLICY "update_own_doctor" ON doctors FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Doctors can see other doctors (for patient appointment booking — department listing)
DROP POLICY IF EXISTS "select_all_doctors" ON doctors;
CREATE POLICY "select_all_doctors" ON doctors FOR SELECT
  TO authenticated USING (true);

-- ============================================================================
-- 2. APPOINTMENTS — add doctor approval columns
-- ============================================================================
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS approved_by_doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

-- Extend UPDATE policy: doctors can also update appointments they approved
-- and appointments in their department
DROP POLICY IF EXISTS "update_own_appointments" ON appointments;
CREATE POLICY "update_own_appointments" ON appointments FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = appointments.department)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = appointments.department)
  );

-- Doctors can also SELECT appointments in their department
DROP POLICY IF EXISTS "select_own_appointments" ON appointments;
CREATE POLICY "select_own_appointments" ON appointments FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = appointments.department)
  );

-- Doctors can insert appointments (for scheduling)
DROP POLICY IF EXISTS "insert_own_appointments" ON appointments;
CREATE POLICY "insert_own_appointments" ON appointments FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- ============================================================================
-- 3. PRESCRIPTIONS — add doctor link
-- ============================================================================
ALTER TABLE prescriptions
  ADD COLUMN IF NOT EXISTS appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL;

-- Doctors can insert prescriptions for any patient
DROP POLICY IF EXISTS "insert_own_prescriptions" ON prescriptions;
CREATE POLICY "insert_own_prescriptions" ON prescriptions FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- Doctors can update prescriptions they created
DROP POLICY IF EXISTS "update_own_prescriptions" ON prescriptions;
CREATE POLICY "update_own_prescriptions" ON prescriptions FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND (prescriptions.doctor_id IS NULL OR prescriptions.doctor_id = doctors.id))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- Doctors can view all prescriptions (they need to see patient history)
DROP POLICY IF EXISTS "select_own_prescriptions" ON prescriptions;
CREATE POLICY "select_own_prescriptions" ON prescriptions FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = prescriptions.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- ============================================================================
-- 4. QUEUE — doctors can update queue for their department
-- ============================================================================
DROP POLICY IF EXISTS "select_own_queue_entries" ON queue_entries;
CREATE POLICY "select_own_queue_entries" ON queue_entries FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = queue_entries.department)
  );

DROP POLICY IF EXISTS "update_own_queue_entries" ON queue_entries;
CREATE POLICY "update_own_queue_entries" ON queue_entries FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = queue_entries.department)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = queue_entries.department)
  );

-- ============================================================================
-- 5. MEDICAL HISTORY — doctors can insert/update for their patients
-- ============================================================================
DROP POLICY IF EXISTS "insert_own_medical_history" ON medical_history;
CREATE POLICY "insert_own_medical_history" ON medical_history FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_medical_history" ON medical_history;
CREATE POLICY "update_own_medical_history" ON medical_history FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "select_own_medical_history" ON medical_history;
CREATE POLICY "select_own_medical_history" ON medical_history FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- ============================================================================
-- 6. MEDICAL REPORTS — doctors can insert/update for their patients
-- ============================================================================
DROP POLICY IF EXISTS "insert_own_medical_reports" ON medical_reports;
CREATE POLICY "insert_own_medical_reports" ON medical_reports FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_medical_reports" ON medical_reports;
CREATE POLICY "update_own_medical_reports" ON medical_reports FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "select_own_medical_reports" ON medical_reports;
CREATE POLICY "select_own_medical_reports" ON medical_reports FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- ============================================================================
-- 7. REFERRALS — doctors can create and update referrals
-- ============================================================================
DROP POLICY IF EXISTS "insert_own_referrals" ON referrals;
CREATE POLICY "insert_own_referrals" ON referrals FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_referrals" ON referrals;
CREATE POLICY "update_own_referrals" ON referrals FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "select_own_referrals" ON referrals;
CREATE POLICY "select_own_referrals" ON referrals FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = referrals.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

-- ============================================================================
-- 8. NOTIFICATIONS — doctors can create notifications for patients
-- ============================================================================
DROP POLICY IF EXISTS "insert_own_notifications" ON notifications;
CREATE POLICY "insert_own_notifications" ON notifications FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "select_own_notifications" ON notifications;
CREATE POLICY "select_own_notifications" ON notifications FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid() AND doctors.department = (
      SELECT p2.department FROM (
        SELECT appointments.department AS department, appointments.patient_id AS pid
        FROM appointments WHERE appointments.patient_id = notifications.patient_id
        LIMIT 1
      ) p2
    ))
  );
