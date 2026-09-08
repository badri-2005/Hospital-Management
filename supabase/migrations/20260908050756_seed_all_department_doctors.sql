/*
# Seed sample doctors for every department

Creates one doctor per department (12 total) with:
- Email: doctor name as email (e.g., dr.sarah.smith@citycare.com)
- Password: Doctor@123 for all
- Each doctor has a unique specialization matching their department

pgcrypto is in the "extensions" schema, referenced explicitly.
*/

CREATE OR REPLACE FUNCTION seed_auth_user(
  p_email text,
  p_password text,
  p_role text,
  p_full_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public, extensions
AS $$
DECLARE
  user_id uuid;
BEGIN
  SELECT id INTO user_id FROM auth.users WHERE email = p_email;
  IF user_id IS NOT NULL THEN
    RETURN user_id;
  END IF;

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    email_change_token_current,
    recovery_token,
    raw_app_meta_data,
    raw_user_meta_data
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '',
    '',
    '',
    '',
    '',
    jsonb_build_object('role', p_role),
    jsonb_build_object('role', p_role, 'full_name', p_full_name)
  ) RETURNING id INTO user_id;

  RETURN user_id;
END;
$$;

-- Seed one doctor per department
DO $$
DECLARE
  doc_user_id uuid;
BEGIN
  -- General Medicine
  SELECT seed_auth_user('dr.sarah.smith@citycare.com', 'Doctor@123', 'doctor', 'Dr. Sarah Smith') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Sarah Smith', 'dr.sarah.smith@citycare.com', 'General Physician', 'General Medicine', 'MCI-GM-10001', '+91 9000010001'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.sarah.smith@citycare.com');

  -- Cardiology
  SELECT seed_auth_user('dr.rajesh.kumar@citycare.com', 'Doctor@123', 'doctor', 'Dr. Rajesh Kumar') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Rajesh Kumar', 'dr.rajesh.kumar@citycare.com', 'Cardiologist', 'Cardiology', 'MCI-CAR-10002', '+91 9000010002'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.rajesh.kumar@citycare.com');

  -- Dermatology
  SELECT seed_auth_user('dr.priya.sharma@citycare.com', 'Doctor@123', 'doctor', 'Dr. Priya Sharma') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Priya Sharma', 'dr.priya.sharma@citycare.com', 'Dermatologist', 'Dermatology', 'MCI-DER-10003', '+91 9000010003'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.priya.sharma@citycare.com');

  -- Neurology
  SELECT seed_auth_user('dr.vikram.singh@citycare.com', 'Doctor@123', 'doctor', 'Dr. Vikram Singh') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Vikram Singh', 'dr.vikram.singh@citycare.com', 'Neurologist', 'Neurology', 'MCI-NEU-10004', '+91 9000010004'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.vikram.singh@citycare.com');

  -- Orthopedics
  SELECT seed_auth_user('dr.anita.rao@citycare.com', 'Doctor@123', 'doctor', 'Dr. Anita Rao') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Anita Rao', 'dr.anita.rao@citycare.com', 'Orthopedic Surgeon', 'Orthopedics', 'MCI-ORT-10005', '+91 9000010005'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.anita.rao@citycare.com');

  -- Pediatrics
  SELECT seed_auth_user('dr.meera.krishnan@citycare.com', 'Doctor@123', 'doctor', 'Dr. Meera Krishnan') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Meera Krishnan', 'dr.meera.krishnan@citycare.com', 'Pediatrician', 'Pediatrics', 'MCI-PED-10006', '+91 9000010006'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.meera.krishnan@citycare.com');

  -- Gynecology
  SELECT seed_auth_user('dr.lakshmi.iyer@citycare.com', 'Doctor@123', 'doctor', 'Dr. Lakshmi Iyer') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Lakshmi Iyer', 'dr.lakshmi.iyer@citycare.com', 'Gynecologist', 'Gynecology', 'MCI-GYN-10007', '+91 9000010007'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.lakshmi.iyer@citycare.com');

  -- ENT
  SELECT seed_auth_user('dr.arjun.reddy@citycare.com', 'Doctor@123', 'doctor', 'Dr. Arjun Reddy') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Arjun Reddy', 'dr.arjun.reddy@citycare.com', 'ENT Specialist', 'ENT', 'MCI-ENT-10008', '+91 9000010008'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.arjun.reddy@citycare.com');

  -- Psychiatry
  SELECT seed_auth_user('dr.deepa.nair@citycare.com', 'Doctor@123', 'doctor', 'Dr. Deepa Nair') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Deepa Nair', 'dr.deepa.nair@citycare.com', 'Psychiatrist', 'Psychiatry', 'MCI-PSY-10010', '+91 9000010010'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.deepa.nair@citycare.com');

  -- Dental
  SELECT seed_auth_user('dr.sanjay.gupta@citycare.com', 'Doctor@123', 'doctor', 'Dr. Sanjay Gupta') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Sanjay Gupta', 'dr.sanjay.gupta@citycare.com', 'Dental Surgeon', 'Dental', 'MCI-DEN-10011', '+91 9000010011'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.sanjay.gupta@citycare.com');

  -- Emergency
  SELECT seed_auth_user('dr.kavitha.menon@citycare.com', 'Doctor@123', 'doctor', 'Dr. Kavitha Menon') INTO doc_user_id;
  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Kavitha Menon', 'dr.kavitha.menon@citycare.com', 'Emergency Physician', 'Emergency', 'MCI-EMR-10012', '+91 9000010012'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'dr.kavitha.menon@citycare.com');
END $$;

-- Cleanup
DROP FUNCTION seed_auth_user(text, text, text, text);
