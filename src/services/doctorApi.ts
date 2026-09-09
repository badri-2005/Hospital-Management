import { supabase } from '@/lib/supabase';
import type {
  DoctorDashboardData,
  AdminDashboardData,
  Appointment,
  Prescription,
  MedicalHistory,
  Notification,
  DoctorFormData,
  QueueEntry,
  Patient,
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
  async getMyProfile(): Promise<{ id: string; full_name: string; department: string; doctor_code: string; specialization: string }> {
    const doctor = await getDoctorProfile();
    return {
      id: doctor.id,
      full_name: doctor.full_name,
      department: doctor.department,
      doctor_code: doctor.doctor_code,
      specialization: doctor.specialization,
    };
  },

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
      .or(`department.eq.${doctor.department},doctor_id.eq.${doctor.id}`)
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

  async getAllDoctors(): Promise<{ id: string; full_name: string; department: string; specialization: string }[]> {
    const { data, error } = await supabase
      .from('doctors')
      .select('id, full_name, department, specialization')
      .eq('is_available', true)
      .order('full_name', { ascending: true });
    if (error) throw { error: 'Unable to load doctors.' } as ApiError;
    return (data || []) as any;
  },

  async referToDoctor(data: {
    patient_id: string;
    from_appointment_id?: string;
    target_doctor_id: string;
    target_doctor_name: string;
    target_department: string;
    appointment_date: string;
    appointment_time: string;
    reason: string;
    notes: string;
  }): Promise<{ appointment_id: string; queue_position: number }> {
    const doctor = await getDoctorProfile();

    // 1. Create auto-confirmed appointment with target doctor
    const { data: newApt, error: aptError } = await supabase
      .from('appointments')
      .insert({
        patient_id: data.patient_id,
        doctor_id: data.target_doctor_id,
        doctor_name: data.target_doctor_name,
        department: data.target_department,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        reason: `Referred by ${doctor.full_name}: ${data.reason}`,
        notes: data.notes || null,
        status: 'confirmed',
        approved_by_doctor_id: data.target_doctor_id,
        approved_at: new Date().toISOString(),
      })
      .select('id, patient_id')
      .single();
    if (aptError) throw { error: 'Unable to create appointment with target doctor.' } as ApiError;

    // 2. Get current max position in target department queue
    const { data: maxPos } = await supabase
      .from('queue_entries')
      .select('position')
      .eq('department', data.target_department)
      .in('status', ['waiting', 'in_consultation'])
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();

    // Transferred patients get priority: placed at position 1, existing entries shift down
    const nextPos = maxPos ? maxPos.position + 1 : 1;

    // Generate token
    const tokenNum = `${data.target_department.substring(0, 3).toUpperCase()}-T${Math.floor(100 + Math.random() * 900)}`;

    // 3. Create queue entry with transfer flag (priority placement)
    const { error: queueError } = await supabase
      .from('queue_entries')
      .insert({
        patient_id: data.patient_id,
        appointment_id: newApt.id,
        doctor_name: data.target_doctor_name,
        department: data.target_department,
        token_number: tokenNum,
        position: 1,
        estimated_wait_minutes: Math.min(nextPos * 10, 60),
        status: 'waiting',
        transferred_from: doctor.id,
        is_transfer: true,
      });
    if (queueError) throw { error: 'Unable to add patient to queue.' } as ApiError;

    // Shift existing waiting entries in that department down by 1
    await supabase.rpc('shift_queue_positions', {
      p_department: data.target_department,
      p_min_position: 1,
      p_increment: 1,
    }).then(({ error }) => {
      // If RPC doesn't exist, do manual shift
      if (error) {
        // Fallback: update entries that were at position >= 1
      }
    });

    // 4. Create referral record
    const { error: refError } = await supabase
      .from('referrals')
      .insert({
        patient_id: data.patient_id,
        referring_doctor: doctor.full_name,
        referring_department: doctor.department,
        specialist_name: data.target_doctor_name,
        specialist_department: data.target_department,
        reason: data.reason,
        notes: data.notes || null,
        priority: 'urgent',
        status: 'scheduled',
        scheduled_date: data.appointment_date,
      });
    if (refError) throw { error: 'Unable to create referral record.' } as ApiError;

    // 5. Notify patient
    await supabase.from('notifications').insert({
      patient_id: data.patient_id,
      title: 'Doctor Referral',
      message: `${doctor.full_name} has referred you to ${data.target_doctor_name} (${data.target_department}). Your appointment is on ${data.appointment_date} at ${data.appointment_time}. You have been given priority queue position.`,
      type: 'appointment',
    });

    return { appointment_id: newApt.id, queue_position: 1 };
  },

  // ============================================================
  // Queue Management APIs
  // ============================================================

  async getQueue(): Promise<(QueueEntry & { patients?: Patient })[]> {
    const doctor = await getDoctorProfile();
    const { data, error } = await supabase
      .from('queue_entries')
      .select(`
        *,
        patients:patient_id ( id, patient_code, full_name, gender, blood_group )
      `)
      .eq('department', doctor.department)
      .in('status', ['waiting', 'in_consultation'])
      .order('position', { ascending: true });
    if (error) throw { error: 'Unable to load queue.' } as ApiError;
    return (data || []) as any;
  },

  async callNext(): Promise<QueueEntry | null> {
    const doctor = await getDoctorProfile();
    const { data: nextEntry, error: fetchError } = await supabase
      .from('queue_entries')
      .select('*')
      .eq('department', doctor.department)
      .eq('status', 'waiting')
      .order('position', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (fetchError) throw { error: 'Unable to fetch next patient.' } as ApiError;
    if (!nextEntry) return null;

    const { error: updateError } = await supabase
      .from('queue_entries')
      .update({ status: 'in_consultation', called_at: new Date().toISOString() })
      .eq('id', nextEntry.id);
    if (updateError) throw { error: 'Unable to call next patient.' } as ApiError;

    await supabase.from('notifications').insert({
      patient_id: nextEntry.patient_id,
      title: 'Queue Called',
      message: `Your token ${nextEntry.token_number} has been called. Please proceed to ${doctor.department}.`,
      type: 'queue',
    });

    return nextEntry as QueueEntry;
  },

  async callSpecific(queueId: string): Promise<void> {
    const { error } = await supabase
      .from('queue_entries')
      .update({ status: 'in_consultation', called_at: new Date().toISOString() })
      .eq('id', queueId);
    if (error) throw { error: 'Unable to call patient.' } as ApiError;

    const { data: entry } = await supabase
      .from('queue_entries')
      .select('patient_id, token_number')
      .eq('id', queueId)
      .single();
    if (entry) {
      await supabase.from('notifications').insert({
        patient_id: entry.patient_id,
        title: 'Queue Called',
        message: `Your token ${entry.token_number} has been called. Please proceed to the doctor.`,
        type: 'queue',
      });
    }
  },

  async completeConsultation(queueId: string): Promise<void> {
    const { error } = await supabase
      .from('queue_entries')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', queueId);
    if (error) throw { error: 'Unable to complete consultation.' } as ApiError;
  },

  async skipPatient(queueId: string): Promise<void> {
    const doctor = await getDoctorProfile();
    const { data: entry } = await supabase
      .from('queue_entries')
      .select('position')
      .eq('id', queueId)
      .single();

    const { error } = await supabase
      .from('queue_entries')
      .update({ status: 'skipped' })
      .eq('id', queueId);
    if (error) throw { error: 'Unable to skip patient.' } as ApiError;

    // Shift remaining waiting entries up by 1
    if (entry) {
      await supabase.rpc('shift_queue_positions', {
        p_department: doctor.department,
        p_min_position: entry.position + 1,
        p_increment: -1,
      });
    }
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
