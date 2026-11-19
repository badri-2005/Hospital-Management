import { supabase } from '@/lib/supabase';
import type {
  RegistrationData,
  Patient,
  ProfileUpdateData,
  DashboardData,
  Appointment,
  AppointmentFormData,
  MedicalReport,
  ReportFormData,
  MedicalHistory,
  Prescription,
  PrescriptionFormData,
  Referral,
  ReferralFormData,
  QueueEntry,
  Notification,
  PrescriptionImage,
} from '@/types';

const FUNCTION_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

async function getAuthenticatedHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
  };
  if (data.session?.access_token) {
    headers['Authorization'] = `Bearer ${data.session.access_token}`;
  }
  return headers;
}

export interface ApiError {
  error: string;
  fields?: Record<string, string>;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Something went wrong. Please try again.' }));
    throw body as ApiError;
  }
  return response.json() as Promise<T>;
}

async function getPatientId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw { error: 'You are not authorized to access this resource.' } as ApiError;
  const { data, error } = await supabase
    .from('patients')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error || !data) throw { error: 'Patient record not found.' } as ApiError;
  return data.id;
}

async function logActivity(patientId: string, type: string, description: string) {
  await supabase.from('activity_logs').insert({
    patient_id: patientId,
    activity_type: type,
    description,
    status: 'completed',
  });
}

async function createNotification(patientId: string, title: string, message: string, type: string) {
  await supabase.from('notifications').insert({
    patient_id: patientId,
    title,
    message,
    type,
  });
}

// ============================================================
// Authentication APIs
// ============================================================

export const authService = {
  async register(data: RegistrationData): Promise<{ message: string; patient_id: string }> {
    if (data.password !== data.confirm_password) {
      throw { error: 'Passwords do not match.', fields: { confirm_password: 'Passwords do not match.' } } as ApiError;
    }

    const response = await fetch(`${FUNCTION_BASE}/patient-register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        full_name: data.full_name,
        date_of_birth: data.date_of_birth,
        gender: data.gender,
        mobile_number: data.mobile_number,
        address: data.address,
        emergency_contact_name: data.emergency_contact_name,
        emergency_contact_number: data.emergency_contact_number,
        blood_group: data.blood_group,
        allergies: data.allergies,
        medical_conditions: data.medical_conditions,
      }),
    });

    return handleResponse(response);
  },

  async login(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.includes('Invalid login') || error.message.includes('Invalid credentials')) {
        throw { error: 'Invalid email or password.' } as ApiError;
      }
      throw { error: 'Something went wrong. Please try again.' } as ApiError;
    }
    return data;
  },

  async logout() {
    await supabase.auth.signOut();
  },

  async forgotPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      throw { error: 'Something went wrong. Please try again.' } as ApiError;
    }
  },

  async resetPassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw { error: 'Something went wrong. Please try again.' } as ApiError;
    }
  },
};

// ============================================================
// Patient APIs
// ============================================================

export const patientService = {
  async getMyProfile(): Promise<Patient> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw { error: 'You are not authorized to access this resource.' } as ApiError;

    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !data) {
      throw { error: 'Patient record not found.' } as ApiError;
    }
    return data as Patient;
  },

  async updateProfile(updates: ProfileUpdateData): Promise<Patient> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw { error: 'You are not authorized to access this resource.' } as ApiError;

    const { data, error } = await supabase
      .from('patients')
      .update({
        full_name: updates.full_name,
        mobile_number: updates.mobile_number,
        address: updates.address,
        emergency_contact_name: updates.emergency_contact_name,
        emergency_contact_number: updates.emergency_contact_number,
        blood_group: updates.blood_group,
        allergies: updates.allergies,
        medical_conditions: updates.medical_conditions,
      })
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (error) {
      throw { error: 'Please correct the highlighted fields.' } as ApiError;
    }

    await logActivity(data.id, 'profile_update', 'Profile updated');
    await createNotification(data.id, 'Profile Updated', 'Your patient profile was successfully updated.', 'profile');

    return data as Patient;
  },
};

// ============================================================
// Dashboard API
// ============================================================

export const dashboardService = {
  async getDashboard(): Promise<DashboardData> {
    const headers = await getAuthenticatedHeaders();
    const response = await fetch(`${FUNCTION_BASE}/patient-dashboard`, {
      method: 'GET',
      headers,
    });
    return handleResponse(response);
  },
};

// ============================================================
// Appointment APIs
// ============================================================

export const appointmentService = {
  async getDoctors(): Promise<{ id: string; full_name: string; specialization: string; department: string; is_available: boolean; doctor_code: string }[]> {
    const { data, error } = await supabase
      .from('doctors')
      .select('id, full_name, specialization, department, is_available, doctor_code')
      .eq('is_available', true)
      .order('department', { ascending: true })
      .order('full_name', { ascending: true });
    if (error) throw { error: 'Unable to load doctors.' } as ApiError;
    return (data || []) as any;
  },

  async getAll(): Promise<Appointment[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('patient_id', patientId)
      .order('appointment_date', { ascending: false });
    if (error) throw { error: 'Unable to load appointments.' } as ApiError;
    return (data || []) as Appointment[];
  },

  async create(formData: AppointmentFormData): Promise<Appointment> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientId,
        doctor_id: formData.doctor_id || null,
        doctor_name: formData.doctor_name,
        department: formData.department,
        appointment_date: formData.appointment_date,
        appointment_time: formData.appointment_time,
        reason: formData.reason || null,
        notes: formData.notes || null,
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) throw { error: 'Unable to book appointment. Please try again.' } as ApiError;

    await logActivity(patientId, 'appointment', `Appointment booked with ${formData.doctor_name}`);
    await createNotification(patientId, 'Appointment Booked', `Your appointment with ${formData.doctor_name} on ${formData.appointment_date} is pending confirmation.`, 'appointment');

    return data as Appointment;
  },

  async reschedule(id: string, date: string, time: string): Promise<Appointment> {
    const { data, error } = await supabase
      .from('appointments')
      .update({ appointment_date: date, appointment_time: time, status: 'pending' })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw { error: 'Unable to reschedule appointment.' } as ApiError;
    return data as Appointment;
  },

  async cancel(id: string, reason: string): Promise<void> {
    const { error } = await supabase
      .from('appointments')
      .update({ status: 'cancelled', cancellation_reason: reason })
      .eq('id', id);
    if (error) throw { error: 'Unable to cancel appointment.' } as ApiError;
  },
};

// ============================================================
// Queue APIs
// ============================================================

export const queueService = {
  async getActive(): Promise<QueueEntry[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('queue_entries')
      .select('*')
      .eq('patient_id', patientId)
      .in('status', ['waiting', 'in_consultation'])
      .order('created_at', { ascending: false });
    if (error) throw { error: 'Unable to load queue information.' } as ApiError;
    return (data || []) as QueueEntry[];
  },

  async getHistory(): Promise<QueueEntry[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('queue_entries')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });
    if (error) throw { error: 'Unable to load queue history.' } as ApiError;
    return (data || []) as QueueEntry[];
  },

  async checkIn(appointmentId: string, doctorName: string, department: string): Promise<QueueEntry> {
    const patientId = await getPatientId();
    const tokenNum = `${department.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const { data: existing } = await supabase
      .from('queue_entries')
      .select('id')
      .eq('patient_id', patientId)
      .in('status', ['waiting', 'in_consultation'])
      .maybeSingle();

    if (existing) throw { error: 'You are already in a queue.' } as ApiError;

    const { count } = await supabase
      .from('queue_entries')
      .select('id', { count: 'exact', head: true })
      .eq('department', department)
      .eq('status', 'waiting');

    const position = (count || 0) + 1;

    const { data, error } = await supabase
      .from('queue_entries')
      .insert({
        patient_id: patientId,
        appointment_id: appointmentId || null,
        doctor_name: doctorName,
        department,
        token_number: tokenNum,
        position,
        estimated_wait_minutes: position * 15,
        status: 'waiting',
      })
      .select('*')
      .single();

    if (error) throw { error: 'Unable to check in. Please try again.' } as ApiError;

    await createNotification(patientId, 'Queue Checked In', `You have been added to the ${department} queue. Your token is ${tokenNum}.`, 'queue');
    return data as QueueEntry;
  },
};

// ============================================================
// Medical Report APIs
// ============================================================

export const reportService = {
  async getAll(): Promise<MedicalReport[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('medical_reports')
      .select('*')
      .eq('patient_id', patientId)
      .order('upload_date', { ascending: false });
    if (error) throw { error: 'Unable to load medical reports.' } as ApiError;
    return (data || []) as MedicalReport[];
  },

  async create(formData: ReportFormData): Promise<MedicalReport> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('medical_reports')
      .insert({
        patient_id: patientId,
        report_name: formData.report_name,
        report_type: formData.report_type,
        description: formData.description || null,
        uploaded_by: 'patient',
      })
      .select('*')
      .single();
    if (error) throw { error: 'Unable to add report.' } as ApiError;

    await logActivity(patientId, 'report', `Report added: ${formData.report_name}`);
    await createNotification(patientId, 'Report Added', `Your report "${formData.report_name}" has been added to your records.`, 'report');
    return data as MedicalReport;
  },

  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('medical_reports')
      .delete()
      .eq('id', id);
    if (error) throw { error: 'Unable to delete report.' } as ApiError;
  },
};

// ============================================================
// Medical History APIs
// ============================================================

export const historyService = {
  async getAll(): Promise<MedicalHistory[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('medical_history')
      .select('*')
      .eq('patient_id', patientId)
      .order('visit_date', { ascending: false, nullsFirst: false });
    if (error) throw { error: 'Unable to load medical history.' } as ApiError;
    return (data || []) as MedicalHistory[];
  },
};

// ============================================================
// Prescription APIs
// ============================================================

export const prescriptionService = {
  async getAll(): Promise<Prescription[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('prescriptions')
      .select('*')
      .eq('patient_id', patientId)
      .order('prescribed_date', { ascending: false });
    if (error) throw { error: 'Unable to load prescriptions.' } as ApiError;
    return (data || []) as Prescription[];
  },

  async create(formData: PrescriptionFormData): Promise<Prescription> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('prescriptions')
      .insert({
        patient_id: patientId,
        doctor_name: formData.doctor_name,
        department: formData.department,
        medications: formData.medications,
        dosage: formData.dosage,
        instructions: formData.instructions || null,
        valid_until: formData.valid_until || null,
        status: 'active',
      })
      .select('*')
      .single();
    if (error) throw { error: 'Unable to add prescription.' } as ApiError;
    return data as Prescription;
  },
};

// ============================================================
// Referral APIs
// ============================================================

export const referralService = {
  async getAll(): Promise<Referral[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('referrals')
      .select('*')
      .eq('patient_id', patientId)
      .order('referred_date', { ascending: false });
    if (error) throw { error: 'Unable to load referrals.' } as ApiError;
    return (data || []) as Referral[];
  },

  async create(formData: ReferralFormData): Promise<Referral> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('referrals')
      .insert({
        patient_id: patientId,
        referring_doctor: formData.referring_doctor,
        referring_department: formData.referring_department,
        specialist_name: formData.specialist_name,
        specialist_department: formData.specialist_department,
        reason: formData.reason,
        notes: formData.notes || null,
        priority: formData.priority,
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) throw { error: 'Unable to create referral.' } as ApiError;
    return data as Referral;
  },

  async updateStatus(id: string, status: string, scheduledDate?: string): Promise<Referral> {
    const updates: Record<string, string> = { status };
    if (scheduledDate) updates.scheduled_date = scheduledDate;
    const { data, error } = await supabase
      .from('referrals')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw { error: 'Unable to update referral.' } as ApiError;
    return data as Referral;
  },
};

// ============================================================
// Notification APIs
// ============================================================

export const notificationService = {
  async getAll(): Promise<Notification[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });
    if (error) throw { error: 'Unable to load notifications.' } as ApiError;
    return (data || []) as Notification[];
  },

  async markAsRead(id: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);
    if (error) throw { error: 'Unable to update notification.' } as ApiError;
  },

  async markAllAsRead(): Promise<void> {
    const patientId = await getPatientId();
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('patient_id', patientId)
      .eq('is_read', false);
    if (error) throw { error: 'Unable to update notifications.' } as ApiError;
  },

  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', id);
    if (error) throw { error: 'Unable to delete notification.' } as ApiError;
  },
};

// ============================================================
// Prescription Image APIs
// ============================================================

export const demoDataService = {
  async generate(): Promise<void> {
    const patientId = await getPatientId();
    const { data: doctor, error: doctorError } = await supabase
      .from('doctors')
      .select('id, full_name, department')
      .eq('is_available', true)
      .order('full_name', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (doctorError || !doctor) throw { error: 'No available doctor is configured for the sample data.' } as ApiError;

    const now = new Date();
    const dateFromNow = (days: number) => {
      const date = new Date(now);
      date.setDate(date.getDate() + days);
      return date.toISOString().split('T')[0];
    };

    const { data: appointment, error: appointmentError } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientId,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        department: doctor.department,
        appointment_date: dateFromNow(3),
        appointment_time: '10:30 AM',
        status: 'confirmed',
        reason: 'Routine health review',
        notes: 'Sample appointment created for module testing.',
      })
      .select('id')
      .single();
    if (appointmentError || !appointment) throw { error: 'Unable to create the sample appointment.' } as ApiError;

    const inserts = [
      supabase.from('queue_entries').insert({
        patient_id: patientId,
        appointment_id: appointment.id,
        doctor_name: doctor.full_name,
        department: doctor.department,
        token_number: 'DEMO-014',
        position: 2,
        estimated_wait_minutes: 30,
        status: 'waiting',
        is_transfer: false,
      }),
      supabase.from('medical_reports').insert({
        patient_id: patientId,
        report_name: 'Demo Complete Blood Count',
        report_type: 'Blood Test',
        description: 'Sample lab report for testing the reports module.',
        uploaded_by: 'patient',
      }),
      supabase.from('medical_history').insert({
        patient_id: patientId,
        visit_date: dateFromNow(-14),
        diagnosis: 'Seasonal allergy review',
        treatment: 'Continue hydration and avoid known triggers.',
        prescription: 'Cetirizine 10mg',
        notes: 'Sample consultation record.',
        doctor_name: doctor.full_name,
        department: doctor.department,
      }),
      supabase.from('prescriptions').insert({
        patient_id: patientId,
        doctor_name: doctor.full_name,
        department: doctor.department,
        medications: 'Amoxicillin 500mg',
        dosage: '1 tablet three times daily',
        instructions: 'Take after meals with water.',
        valid_until: dateFromNow(10),
        status: 'active',
      }),
      supabase.from('referrals').insert({
        patient_id: patientId,
        referring_doctor: doctor.full_name,
        referring_department: doctor.department,
        specialist_name: 'Dr. Maya Patel',
        specialist_department: 'Cardiology',
        reason: 'Sample specialist review',
        notes: 'Generated for testing the referral workflow.',
        priority: 'routine',
        status: 'scheduled',
        scheduled_date: dateFromNow(7),
      }),
      supabase.from('notifications').insert({
        patient_id: patientId,
        title: 'Demo data generated',
        message: 'Sample records are ready across your patient portal modules.',
        type: 'info',
        is_read: false,
      }),
      supabase.from('activity_logs').insert({
        patient_id: patientId,
        activity_type: 'consultation',
        description: 'Demo consultation added for module testing',
        status: 'completed',
      }),
    ];

    const results = await Promise.all(inserts);
    if (results.some(({ error }) => error)) {
      throw { error: 'Some sample records could not be created. Please try again.' } as ApiError;
    }
  },
};

export const prescriptionImageService = {
  async getAll(): Promise<PrescriptionImage[]> {
    const patientId = await getPatientId();
    const { data, error } = await supabase
      .from('prescription_images')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });
    if (error) throw { error: 'Unable to load prescription images.' } as ApiError;
    return (data || []) as PrescriptionImage[];
  },

  async upload(file: File, doctorName: string, medications: { name: string; dosage: string; timing: string }[], rawText: string): Promise<PrescriptionImage> {
    const patientId = await getPatientId();
    const fileExt = file.name.split('.').pop() || 'jpg';
    const fileName = `${patientId}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('prescription-images')
      .upload(fileName, file, { cacheControl: '3600', upsert: false });
    if (uploadError) throw { error: 'Unable to upload image. Please try again.' } as ApiError;

    const { data: urlData } = supabase.storage
      .from('prescription-images')
      .getPublicUrl(fileName);

    const { data, error } = await supabase
      .from('prescription_images')
      .insert({
        patient_id: patientId,
        image_url: urlData.publicUrl,
        image_path: fileName,
        doctor_name: doctorName || null,
        medications: medications,
        raw_text: rawText || null,
        status: 'active',
      })
      .select('*')
      .single();
    if (error) {
      await supabase.storage.from('prescription-images').remove([fileName]);
      throw { error: 'Unable to save prescription record.' } as ApiError;
    }

    await createNotification(patientId, 'Prescription Uploaded', 'Your prescription image has been uploaded and saved to your records.', 'info');
    return data as PrescriptionImage;
  },

  async update(id: string, updates: { doctor_name?: string; medications?: { name: string; dosage: string; timing: string }[]; raw_text?: string }): Promise<PrescriptionImage> {
    const { data, error } = await supabase
      .from('prescription_images')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw { error: 'Unable to update prescription record.' } as ApiError;
    return data as PrescriptionImage;
  },

  async delete(id: string, imagePath: string): Promise<void> {
    await supabase.storage.from('prescription-images').remove([imagePath]);
    const { error } = await supabase
      .from('prescription_images')
      .delete()
      .eq('id', id);
    if (error) throw { error: 'Unable to delete prescription record.' } as ApiError;
  },
};
