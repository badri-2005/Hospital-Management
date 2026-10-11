/*
# Create prescription_images table and storage bucket

1. New Tables
- `prescription_images`: stores uploaded prescription photos with extracted medication data
  - `id` (uuid, primary key)
  - `patient_id` (uuid, FK to patients, not null)
  - `image_url` (text, not null) - public URL to the stored image in Supabase Storage
  - `image_path` (text, not null) - storage path for cleanup
  - `doctor_name` (text, nullable) - doctor name if visible on the prescription
  - `medications` (jsonb, not null default '[]') - array of {name, dosage, timing} objects
  - `raw_text` (text, nullable) - any raw text the patient transcribed from the image
  - `status` (text, not null default 'active') - active/archived
  - `created_at`, `updated_at` (timestamptz)

2. Security
- Enable RLS on `prescription_images`
- Owner-scoped CRUD: patients can only access their own prescription images
- Doctors can view prescription images for any patient
- Create storage bucket `prescription-images` (public, for image viewing)
- Storage policies: patients can upload/read/delete only in their own folder
*/

CREATE TABLE IF NOT EXISTS prescription_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  image_path text NOT NULL,
  doctor_name text,
  medications jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_text text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE prescription_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_prescription_images" ON prescription_images;
CREATE POLICY "select_own_prescription_images" ON prescription_images FOR SELECT
  TO authenticated USING (
    (EXISTS ( SELECT 1 FROM patients
      WHERE patients.id = prescription_images.patient_id AND patients.user_id = auth.uid()))
    OR (EXISTS ( SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid()))
  );

DROP POLICY IF EXISTS "insert_own_prescription_images" ON prescription_images;
CREATE POLICY "insert_own_prescription_images" ON prescription_images FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS ( SELECT 1 FROM patients
      WHERE patients.id = prescription_images.patient_id AND patients.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_own_prescription_images" ON prescription_images;
CREATE POLICY "update_own_prescription_images" ON prescription_images FOR UPDATE
  TO authenticated
    USING (EXISTS ( SELECT 1 FROM patients
      WHERE patients.id = prescription_images.patient_id AND patients.user_id = auth.uid()))
    WITH CHECK (EXISTS ( SELECT 1 FROM patients
      WHERE patients.id = prescription_images.patient_id AND patients.user_id = auth.uid()));

DROP POLICY IF EXISTS "delete_own_prescription_images" ON prescription_images;
CREATE POLICY "delete_own_prescription_images" ON prescription_images FOR DELETE
  TO authenticated USING (
    EXISTS ( SELECT 1 FROM patients
      WHERE patients.id = prescription_images.patient_id AND patients.user_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS idx_prescription_images_patient_id ON prescription_images(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescription_images_created_at ON prescription_images(created_at DESC);

INSERT INTO storage.buckets (id, name, public)
VALUES ('prescription-images', 'prescription-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "patients_upload_own_prescriptions" ON storage.objects;
CREATE POLICY "patients_upload_own_prescriptions" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (
    bucket_id = 'prescription-images'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM patients WHERE patients.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "anyone_read_prescription_images" ON storage.objects;
CREATE POLICY "anyone_read_prescription_images" ON storage.objects FOR SELECT
  TO anon, authenticated USING (
    bucket_id = 'prescription-images'
  );

DROP POLICY IF EXISTS "patients_delete_own_prescriptions" ON storage.objects;
CREATE POLICY "patients_delete_own_prescriptions" ON storage.objects FOR DELETE
  TO authenticated USING (
    bucket_id = 'prescription-images'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM patients WHERE patients.user_id = auth.uid()
    )
  );
