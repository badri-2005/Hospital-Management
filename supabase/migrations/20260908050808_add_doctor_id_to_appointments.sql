/*
# Add doctor_id to appointments for direct doctor booking
*/
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL;
