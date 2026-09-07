/*
# Seed sample doctor and admin accounts

Creates auth users with app_metadata roles for:
1. Dr. Sivakumar — Ophthalmology doctor (sivakumar@citycare.com / Doctor123)
2. Hospital Admin (admin@citycare.com / Admin123)

These are sample/demo accounts for testing the multi-role system.
pgcrypto is installed in the "extensions" schema, so we reference
extensions.crypt() and extensions.gen_salt() explicitly.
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

-- Create Dr. Sivakumar
DO $$
DECLARE
  doc_user_id uuid;
BEGIN
  SELECT seed_auth_user('sivakumar@citycare.com', 'Doctor123', 'doctor', 'Dr. Sivakumar') INTO doc_user_id;

  INSERT INTO doctors (user_id, full_name, email, specialization, department, license_number, phone)
  SELECT doc_user_id, 'Dr. Sivakumar', 'sivakumar@citycare.com', 'Ophthalmologist', 'Ophthalmology', 'MCI-OPH-54321', '+91 9876543210'
  WHERE NOT EXISTS (SELECT 1 FROM doctors WHERE email = 'sivakumar@citycare.com');
END $$;

-- Create Admin
DO $$
BEGIN
  PERFORM seed_auth_user('admin@citycare.com', 'Admin123', 'admin', 'Hospital Admin');
END $$;

-- Cleanup seeding function
DROP FUNCTION seed_auth_user(text, text, text, text);
