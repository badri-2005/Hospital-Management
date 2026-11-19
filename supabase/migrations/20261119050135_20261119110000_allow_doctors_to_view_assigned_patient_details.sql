/*
# Allow doctors to view assigned patient details

1. Purpose
- Make the patient name and full profile details appear in doctor appointments, referrals, queue entries, prescriptions, and patient detail views.

2. Modified tables
- `patients`
  - No columns are added, removed, or changed.
  - Add a SELECT policy allowing a signed-in doctor to read patients connected to an appointment in that doctor's department or directly assigned to that doctor.

3. Security
- The policy is limited to authenticated users.
- The caller must have a matching doctor profile.
- A doctor can only read patients linked through the doctor's own department or assigned appointments.
- Patient-owned access remains unchanged.
- No write access is added.

4. Important notes
- This fixes nested patient records returning empty in doctor screens while preserving patient ownership rules.
- The rule applies to existing and future appointments without changing patient data.
*/

GRANT SELECT ON patients TO authenticated;

DROP POLICY IF EXISTS "doctors_view_assigned_patients" ON patients;
CREATE POLICY "doctors_view_assigned_patients" ON patients FOR SELECT
  TO authenticated
  USING (
    auth.uid() = patients.user_id
    OR EXISTS (
      SELECT 1
      FROM appointments
      JOIN doctors ON doctors.id = appointments.doctor_id
      WHERE appointments.patient_id = patients.id
        AND doctors.user_id = auth.uid()
        AND (
          appointments.doctor_id = doctors.id
          OR appointments.department = doctors.department
        )
    )
  );