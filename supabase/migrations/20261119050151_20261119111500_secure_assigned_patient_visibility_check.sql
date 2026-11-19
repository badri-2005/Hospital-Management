/*
# Secure the assigned patient visibility check

1. Purpose
- Ensure the doctor patient-detail policy does not create circular checks between `patients` and `appointments`.
- Keep doctor access limited to patients connected to that doctor's work.

2. New database function
- `doctor_can_view_patient`
  - Uses the signed-in user's doctor profile.
  - Returns true only when the patient has an appointment assigned to that doctor or in that doctor's department.
  - Runs with a fixed search path and cannot be called by anonymous users.

3. Security
- Replace the direct nested table check with the protected authorization function.
- Preserve patient self-access.
- Grant only SELECT on patients and only EXECUTE on the authorization function to authenticated users.
- No patient insert, update, or delete access is added.

4. Important notes
- This migration changes access evaluation only; it does not change patient records or appointments.
*/

CREATE OR REPLACE FUNCTION doctor_can_view_patient(p_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM appointments
    JOIN doctors ON doctors.id = appointments.doctor_id
    WHERE appointments.patient_id = p_patient_id
      AND doctors.user_id = auth.uid()
      AND (
        appointments.doctor_id = doctors.id
        OR appointments.department = doctors.department
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION doctor_can_view_patient(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION doctor_can_view_patient(uuid) TO authenticated;

DROP POLICY IF EXISTS "doctors_view_assigned_patients" ON patients;
CREATE POLICY "doctors_view_assigned_patients" ON patients FOR SELECT
  TO authenticated
  USING (
    auth.uid() = patients.user_id
    OR doctor_can_view_patient(patients.id)
  );