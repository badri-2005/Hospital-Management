/*
# Make doctor referrals atomic and assign the existing appointment

1. Purpose
- Fix doctor-to-doctor referrals that currently fail during one of several separate browser writes.
- Keep the patient on one appointment record instead of creating a duplicate appointment.
- Make the receiving doctor's panel show the referred patient through the target doctor and department.

2. Modified tables
- `appointments`
  - The existing appointment is reassigned to the receiving doctor, department, date, and time.
  - It remains confirmed and records the receiving doctor as the approver.
- `referrals`
  - Add `appointment_id` to link the referral to the reassigned appointment.
  - Add `referring_doctor_id` and `specialist_doctor_id` for reliable doctor-to-doctor tracking.

3. New database function
- `refer_patient_to_doctor`
  - Verifies that the signed-in caller is a doctor.
  - Verifies the source appointment belongs to that doctor and is confirmed.
  - Verifies the target doctor exists and is available.
  - Atomically updates the appointment, shifts the target queue, creates a priority queue entry, creates the referral, and notifies the patient.
  - Returns the appointment id and priority queue position.

4. Security
- The function runs as `SECURITY DEFINER` with a fixed `public` search path.
- Anonymous execution is revoked; only authenticated users can call it.
- Authorization is based on the signed-in user's doctor profile, never on a caller-supplied referring doctor id.
- Existing table RLS policies remain in place for normal reads and writes.

5. Important notes
- The migration is additive and preserves existing patient, appointment, queue, referral, and notification records.
- Existing referrals remain valid because all new tracking columns are nullable.
*/

ALTER TABLE referrals
  ADD COLUMN IF NOT EXISTS appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referring_doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS specialist_doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_referrals_specialist_doctor_id ON referrals(specialist_doctor_id);
CREATE INDEX IF NOT EXISTS idx_referrals_appointment_id ON referrals(appointment_id);

CREATE OR REPLACE FUNCTION refer_patient_to_doctor(
  p_appointment_id uuid,
  p_target_doctor_id uuid,
  p_appointment_date date,
  p_appointment_time text,
  p_reason text,
  p_notes text DEFAULT NULL
)
RETURNS TABLE (appointment_id uuid, queue_position integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_source_doctor doctors%ROWTYPE;
  v_target_doctor doctors%ROWTYPE;
  v_appointment appointments%ROWTYPE;
  v_position integer;
  v_token text;
BEGIN
  SELECT * INTO v_source_doctor
  FROM doctors
  WHERE user_id = auth.uid();

  IF v_source_doctor.id IS NULL THEN
    RAISE EXCEPTION 'Only doctors can create referrals';
  END IF;

  SELECT * INTO v_appointment
  FROM appointments
  WHERE id = p_appointment_id
    AND doctor_id = v_source_doctor.id
    AND status = 'confirmed'
  FOR UPDATE;

  IF v_appointment.id IS NULL THEN
    RAISE EXCEPTION 'Appointment is not eligible for referral';
  END IF;

  SELECT * INTO v_target_doctor
  FROM doctors
  WHERE id = p_target_doctor_id
    AND is_available = true;

  IF v_target_doctor.id IS NULL THEN
    RAISE EXCEPTION 'Target doctor is not available';
  END IF;

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'Referral reason is required';
  END IF;

  SELECT COALESCE(MAX(position), 0) + 1 INTO v_position
  FROM queue_entries
  WHERE department = v_target_doctor.department
    AND status IN ('waiting', 'in_consultation');

  PERFORM shift_queue_positions(v_target_doctor.department, 1, 1);

  v_token := upper(left(v_target_doctor.department, 3)) || '-T' || lpad((floor(random() * 900) + 100)::integer::text, 3, '0');

  UPDATE appointments
  SET doctor_id = v_target_doctor.id,
      doctor_name = v_target_doctor.full_name,
      department = v_target_doctor.department,
      appointment_date = p_appointment_date,
      appointment_time = p_appointment_time,
      reason = 'Referred by ' || v_source_doctor.full_name || ': ' || btrim(p_reason),
      notes = NULLIF(btrim(p_notes), ''),
      status = 'confirmed',
      approved_by_doctor_id = v_target_doctor.id,
      approved_at = now(),
      updated_at = now()
  WHERE id = v_appointment.id;

  INSERT INTO queue_entries (
    patient_id, appointment_id, doctor_name, department, token_number,
    position, estimated_wait_minutes, status, transferred_from, is_transfer
  ) VALUES (
    v_appointment.patient_id, v_appointment.id, v_target_doctor.full_name,
    v_target_doctor.department, v_token, 1, LEAST(v_position * 10, 60),
    'waiting', v_source_doctor.id, true
  );

  INSERT INTO referrals (
    patient_id, appointment_id, referring_doctor_id, referring_doctor,
    referring_department, specialist_doctor_id, specialist_name,
    specialist_department, reason, notes, priority, status, scheduled_date
  ) VALUES (
    v_appointment.patient_id, v_appointment.id, v_source_doctor.id,
    v_source_doctor.full_name, v_source_doctor.department, v_target_doctor.id,
    v_target_doctor.full_name, v_target_doctor.department, btrim(p_reason),
    NULLIF(btrim(p_notes), ''), 'urgent', 'scheduled', p_appointment_date
  );

  INSERT INTO notifications (patient_id, title, message, type)
  VALUES (
    v_appointment.patient_id,
    'Doctor Referral',
    v_source_doctor.full_name || ' has referred you to ' || v_target_doctor.full_name ||
      ' (' || v_target_doctor.department || '). Your appointment is on ' ||
      p_appointment_date::text || ' at ' || p_appointment_time ||
      '. You have been given priority queue position 1.',
    'appointment'
  );

  RETURN QUERY SELECT v_appointment.id, 1;
END;
$$;

REVOKE EXECUTE ON FUNCTION refer_patient_to_doctor(uuid, uuid, date, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION refer_patient_to_doctor(uuid, uuid, date, text, text, text) TO authenticated;