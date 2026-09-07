import type { RegistrationData } from '@/types';

export interface ValidationErrors {
  [key: string]: string;
}

export function validateRegistration(data: Partial<RegistrationData>): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!data.full_name || data.full_name.trim().length < 2) {
    errors.full_name = 'Full name is required (minimum 2 characters).';
  }

  if (!data.email) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!data.mobile_number) {
    errors.mobile_number = 'Mobile number is required.';
  } else if (!/^[0-9+\-\s()]{7,15}$/.test(data.mobile_number)) {
    errors.mobile_number = 'Please enter a valid mobile number (7-15 digits).';
  }

  if (!data.date_of_birth) {
    errors.date_of_birth = 'Date of birth is required.';
  } else {
    const dob = new Date(data.date_of_birth);
    const now = new Date();
    if (dob >= now) {
      errors.date_of_birth = 'Date of birth must be in the past.';
    } else {
      const age = now.getFullYear() - dob.getFullYear();
      if (age > 130) {
        errors.date_of_birth = 'Please enter a valid date of birth.';
      }
    }
  }

  if (!data.gender) {
    errors.gender = 'Please select a gender.';
  }

  if (!data.password) {
    errors.password = 'Password is required.';
  } else if (data.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (!/[A-Z]/.test(data.password) || !/[a-z]/.test(data.password) || !/[0-9]/.test(data.password)) {
    errors.password = 'Password must include uppercase, lowercase, and a number.';
  }

  if (!data.confirm_password) {
    errors.confirm_password = 'Please confirm your password.';
  } else if (data.password !== data.confirm_password) {
    errors.confirm_password = 'Passwords do not match.';
  }

  if (!data.emergency_contact_name || data.emergency_contact_name.trim().length < 2) {
    errors.emergency_contact_name = 'Emergency contact name is required.';
  }

  if (!data.emergency_contact_number) {
    errors.emergency_contact_number = 'Emergency contact number is required.';
  } else if (!/^[0-9+\-\s()]{7,15}$/.test(data.emergency_contact_number)) {
    errors.emergency_contact_number = 'Please enter a valid contact number.';
  }

  if (!data.blood_group) {
    errors.blood_group = 'Please select your blood group.';
  }

  return errors;
}

export function validateLogin(email: string, password: string): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score <= 4) return { score, label: 'Fair', color: 'bg-amber-500' };
  return { score, label: 'Strong', color: 'bg-emerald-500' };
}
