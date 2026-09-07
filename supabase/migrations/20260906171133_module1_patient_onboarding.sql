/*
# Hospital Patient Management System - Module 1: Patient Onboarding & Dashboard

## Overview
Creates the complete database foundation for patient onboarding and dashboard.
Designed to be extensible for future modules (Appointments, Reports, History, etc.).

## New Tables

### patients
- Core patient profile linked to Supabase Auth via user_id
- Auto-generates unique patient codes in format PAT-YYYY-NNNN (e.g. PAT-2026-0001)
- Stores demographics, emergency contact, blood group, allergies, conditions

### notifications
- Patient-specific notifications for the dashboard notification panel
- Tracks read/unread state and notification type

### activity_logs
- Patient activity history for the recent activity feed
- Tracks activity type, description, and status

### appointments (stub - minimal for Module 1 dashboard)
- Basic appointment data for dashboard summary card
- Full appointment management arrives in Module 2

### medical_reports (stub - minimal for Module 1 dashboard)
- Basic report metadata for dashboard summary card
- Full report management arrives in Module 3

### medical_history (stub - minimal for Module 1 dashboard)
- Basic history summary for dashboard summary card
- Full medical history arrives in Module 4

### patient_id_counters
- Internal table supporting atomic per-year sequential patient ID generation

## Security
- RLS enabled on ALL tables
- Owner-scoped policies on every table: a patient can only access rows linked to their own patient record
- All ownership checks use auth.uid() (never current_user)
- user_id on patients defaults to auth.uid() so client inserts succeed without explicitly passing it
- No cross-patient data access is possible through any policy

## Patient ID Generation
- Format: PAT-YYYY-NNNN (e.g., PAT-2026-0001)
- Auto-generated via BEFORE INSERT trigger on patients table
- Atomic counter in patient_id_counters ensures uniqueness under concurrent registrations
- Sequential within each calendar year
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- Patient ID generation (counter table + function + trigger)
-- ============================================================================
CREATE TABLE IF NOT EXISTS patient_id_counters (
  year text PRIMARY KEY,
  counter integer NOT NULL DEFAULT 0
);

ALTER TABLE patient_id_counters ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION generate_patient_id()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_year text := EXTRACT(YEAR FROM now())::text;
  next_seq integer;
BEGIN
  INSERT INTO patient_id_counters (year, counter)
  VALUES (current_year, 1)
  ON CONFLICT (year)
  DO UPDATE SET counter = patient_id_counters.counter + 1
  RETURNING counter INTO next_seq;

  RETURN 'PAT-' || current_year || '-' || lpad(next_seq::text, 4, '0');
END;
$$;

-- ============================================================================
-- Updated-at trigger function (shared)
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- patients table
-- ============================================================================
CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_code text UNIQUE NOT NULL,
  full_name text NOT NULL,
  date_of_birth date NOT NULL,
  gender text NOT NULL CHECK (gender IN ('male', 'female', 'other')),
  mobile_number text NOT NULL,
  email text NOT NULL,
  address text,
  emergency_contact_name text,
  emergency_contact_number text,
  blood_group text CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown')),
  allergies text DEFAULT 'None',
  medical_conditions text DEFAULT 'None',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);
CREATE INDEX IF NOT EXISTS idx_patients_patient_code ON patients(patient_code);
CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(email);

CREATE OR REPLACE FUNCTION set_patient_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.patient_code IS NULL OR NEW.patient_code = '' THEN
    NEW.patient_code := generate_patient_id();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_patient_code ON patients;
CREATE TRIGGER trg_set_patient_code
  BEFORE INSERT ON patients
  FOR EACH ROW EXECUTE FUNCTION set_patient_code();

DROP TRIGGER IF EXISTS trg_patients_updated_at ON patients;
CREATE TRIGGER trg_patients_updated_at
  BEFORE UPDATE ON patients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_patient" ON patients;
CREATE POLICY "select_own_patient" ON patients FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_patient" ON patients;
CREATE POLICY "insert_own_patient" ON patients
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_patient" ON patients;
CREATE POLICY "update_own_patient" ON patients FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- notifications table
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('appointment', 'report', 'profile', 'queue', 'info')),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_patient_id ON notifications(patient_id, created_at DESC);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_notifications" ON notifications;
CREATE POLICY "select_own_notifications" ON notifications FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_notifications" ON notifications;
CREATE POLICY "insert_own_notifications" ON notifications FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_notifications" ON notifications;
CREATE POLICY "update_own_notifications" ON notifications FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_own_notifications" ON notifications;
CREATE POLICY "delete_own_notifications" ON notifications FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = notifications.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- activity_logs table
-- ============================================================================
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('registration', 'profile_update', 'appointment', 'report', 'consultation', 'login', 'logout')),
  description text NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_patient_id ON activity_logs(patient_id, created_at DESC);

ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_activity_logs" ON activity_logs;
CREATE POLICY "select_own_activity_logs" ON activity_logs FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = activity_logs.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_activity_logs" ON activity_logs;
CREATE POLICY "insert_own_activity_logs" ON activity_logs FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = activity_logs.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- appointments table (stub - minimal for Module 1 dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_name text NOT NULL,
  department text NOT NULL,
  appointment_date date NOT NULL,
  appointment_time text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('confirmed', 'pending', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id, appointment_date DESC);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_appointments" ON appointments;
CREATE POLICY "select_own_appointments" ON appointments FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = appointments.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- medical_reports table (stub - minimal for Module 1 dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS medical_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  report_name text NOT NULL,
  report_type text NOT NULL,
  upload_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_reports_patient_id ON medical_reports(patient_id, upload_date DESC);

ALTER TABLE medical_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_medical_reports" ON medical_reports;
CREATE POLICY "select_own_medical_reports" ON medical_reports FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_reports.patient_id AND patients.user_id = auth.uid())
  );

-- ============================================================================
-- medical_history table (stub - minimal for Module 1 dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS medical_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  last_consultation date,
  last_diagnosis text,
  last_prescription text,
  last_visit date,
  doctor_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_history_patient_id ON medical_history(patient_id, last_visit DESC);

DROP TRIGGER IF EXISTS trg_medical_history_updated_at ON medical_history;
CREATE TRIGGER trg_medical_history_updated_at
  BEFORE UPDATE ON medical_history
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE medical_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_medical_history" ON medical_history;
CREATE POLICY "select_own_medical_history" ON medical_history FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = medical_history.patient_id AND patients.user_id = auth.uid())
  );
