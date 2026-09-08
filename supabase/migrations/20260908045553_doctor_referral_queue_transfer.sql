/*
# Doctor-to-Doctor Referral with Priority Queue Transfer

When a doctor refers a patient to another doctor:
1. A new appointment is created with the target doctor (auto-confirmed)
2. A queue entry is created with priority positioning (not starting from the back)
3. A referral record is created
4. The patient is notified

This migration adds:
- transferred_from column to queue_entries to track transfer origin
- is_transfer flag to mark priority-transferred queue entries
- Referral INSERT policy for doctors (already exists from module3)
*/

-- Add transfer tracking to queue_entries
ALTER TABLE queue_entries
  ADD COLUMN IF NOT EXISTS transferred_from uuid REFERENCES doctors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_transfer boolean NOT NULL DEFAULT false;

-- Doctors can insert queue entries for their department (already has policy from module3,
-- but let's ensure the INSERT policy covers doctors)
DROP POLICY IF EXISTS "insert_own_queue_entries" ON queue_entries;
CREATE POLICY "insert_own_queue_entries" ON queue_entries FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM patients WHERE patients.id = queue_entries.patient_id AND patients.user_id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM doctors WHERE doctors.user_id = auth.uid())
  );
