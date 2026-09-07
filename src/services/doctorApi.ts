import { supabase } from '@/lib/supabase';
import type {
  DoctorDashboardData,
  AdminDashboardData,
  Appointment,
  Prescription,
  MedicalHistory,
  Notification,
  DoctorFormData,
} from '@/types';

export interface ApiError {
  error: string;
  fields?: Record<string, string>;
}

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

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Something went wrong. Please try again.' }));
    throw body as ApiError;
  }
  return response.json() as Promise<T>;
}

async function getDoctorId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw { error: 'You are not authorized.' } as ApiError;
  const { data, error } = await supabase
    .from('doctors')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error || !data) throw { error: 'Doctor profile not found.' } as ApiError;
  return data.id;
}

async function getDoctorProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw { error: 'You are not authorized.' } as ApiError;
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error || !data) throw { error: 'Doctor profile not found.' } as ApiError;
  return data;
}

// ============================================================
// Doctor APIs
// ============================================================

export const doctorService = {
  async getDashboard(): Promise<DoctorDashboardData> {
    const headers = await getAuthenticatedHeaders();
    const response = await fetch(`${FUNCTION_BASE}/doctor-dashboard`, {
      method: 'GET',
      headers,
    });
    return handleResponse(response);
  },

  async getAppointments(): Promise<Appointment[]> {
    const doctor = await getDoctorProfile();
    const { data, error } = await supabase
      .from('appointments')
      .select(`
        *,
        patients:patient_id ( id, patient_code, full_name, email, mobile_number, gender, date_of_birth, blood_group, allergies, medical_conditions )
      `)
      .eq('department', doctor.department)
      .order('appointment_date', { ascending: false });
    if (error) throw { error: 'Unable to load appointments.' } as ApiError;
    return (data || []) as Appointment[];
  },

  async approveAppointment(id: string, doctorId: string): Promise<void> {
    const { error } = await supabase
      .from('appointments')
      .update({
        status: 'confirmed',
        approved_by_doctor_id: doctorId,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw { error: 'Unable to approve appointment.' } as ApiError;

    // Notify patient
    const { data: apt } = await supabase
      .from('appointments')
      .select('patient_id, doctor_name, appointment_date')
      .eq('id', id)
      .single();
    if (apt) {
      await supabase.from('notifications').insert({
        patient_id: apt.patient_id,
        title: 'Appointment Confirmed',
        message: `Your appointment with ${apt.doctor_name} on ${apt.appointment_date} has been confirmed.`,
        type: 'appointment',
      });
    }
  },

  async cancelAppointment(id: string, reason: string): Promise<void> {
    const { error } = await supabase
      .from('appointments')
      .update({ status: 'cancelled', cancellation_reason: reason })
      .eq('id', id);
    if (error) throw { error: 'Unable to cancel appointment.' } as ApiError;

    const { data: apt } = await supabase
      .from('appointments')
      .select('patient_id, doctor_name')
      .eq('id', id)
      .single();
    if (apt) {
      await supabase.from('notifications').insert({
        patient_id: apt.patient_id,
        title: 'Appointment Cancelled',
        message: `Your appointment with ${apt.doctor_name} has been cancelled by the doctor. Reason: ${reason || 'N/A'}`,
        type: 'appointment',
      });
    }
  },

  async completeAppointment(id: string): Promise<void> {
    const { error } = await supabase
      .from('appointments')
      .update({ status: 'completed' })
      .eq('id', id);
    if (error) throw { error: 'Unable to update appointment.' } as ApiError;
  },

  async prescribe(data: {
    patient_id: string;
    appointment_id?: string;
    medications: string;
    dosage: string;
    instructions: string;
    valid_until: string;
  }): Promise<Prescription> {
    const doctor = await getDoctorProfile();
    const { data: rx, error } = await supabase
      .from('prescriptions')
      .insert({
        patient_id: data.patient_id,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        department: doctor.department,
        appointment_id: data.appointment_id || null,
        medications: data.medications,
        dosage: data.dosage,
        instructions: data.instructions || null,
        valid_until: data.valid_until || null,
        status: 'active',
      })
      .select('*')
      .single();
    if (error) throw { error: 'Unable to create prescription.' } as ApiError;

    await supabase.from('notifications').insert({
      patient_id: data.patient_id,
      title: 'New Prescription',
      message: `${doctor.full_name} has prescribed ${data.medications} for you.`,
      type: 'appointment',
    });

    return rx as Prescription;
  },

  async addMedicalHistory(data: {
    patient_id: string;
    diagnosis: string;
    treatment: string;
    prescription: string;
    notes: string;
    department: string;
  }): Promise<void> {
    const doctor = await getDoctorProfile();
    const { error } = await supabase
      .from('medical_history')
      .insert({
        patient_id: data.patient_id,
        doctor_name: doctor.full_name,
        department: data.department || doctor.department,
        visit_date: new Date().toISOString().split('T')[0],
        diagnosis: data.diagnosis,
        treatment: data.treatment,
        prescription: data.prescription || null,
        notes: data.notes || null,
      });
    if (error) throw { error: 'Unable to add medical history.' } as ApiError;
  },

  async getPatientHistory(patientId: string): Promise<MedicalHistory[]> {
    const { data, error } = await supabase
      .from('medical_history')
      .select('*')
      .eq('patient_id', patientId)
      .order('visit_date', { ascending: false });
    if (error) throw { error: 'Unable to load history.' } as ApiError;
    return (data || []) as MedicalHistory[];
  },

  async getPatientPrescriptions(patientId: string): Promise<Prescription[]> {
    const { data, error } = await supabase
      .from('prescriptions')
      .select('*')
      .eq('patient_id', patientId)
      .order('prescribed_date', { ascending: false });
    if (error) throw { error: 'Unable to load prescriptions.' } as ApiError;
    return (data || []) as Prescription[];
  },

  async updateAvailability(available: boolean): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw { error: 'Not authorized.' } as ApiError;
    const { error } = await supabase
      .from('doctors')
      .update({ is_available: available })
      .eq('user_id', user.id);
    if (error) throw { error: 'Unable to update availability.' } as ApiError;
  },
};

// ============================================================
// Admin APIs
// ============================================================

export const adminService = {
  async getDashboard(): Promise<AdminDashboardData> {
    const headers = await getAuthenticatedHeaders();
    const response = await fetch(`${FUNCTION_BASE}/admin-dashboard`, {
      method: 'GET',
      headers,
    });
    return handleResponse(response);
  },

  async createDoctor(formData: DoctorFormData): Promise<{ message: string; doctor_code: string }> {
    const headers = await getAuthenticatedHeaders();
    const response = await fetch(`${FUNCTION_BASE}/admin-create-doctor`, {
      method: 'POST',
      headers,
      body: JSON.stringify(formData),
    });
    return handleResponse(response);
  },

  async toggleDoctorAvailability(doctorId: string, available: boolean): Promise<void> {
    const { error } = await supabase
      .from('doctors')
      .update({ is_available: available })
      .eq('id', doctorId);
    if (error) throw { error: 'Unable to update doctor.' } as ApiError;
  },

  async getDoctors(): Promise<{ id: string; full_name: string; department: string; email: string }[]> {
    const { data, error } = await supabase
      .from('doctors')
      .select('id, full_name, department, email')
      .order('created_at', { ascending: false });
    if (error) throw { error: 'Unable to load doctors.' } as ApiError;
    return (data || []) as any;
  },
};
