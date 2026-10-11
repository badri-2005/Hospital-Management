export type UserRole = 'patient' | 'doctor' | 'admin';

export type Gender = 'male' | 'female' | 'other';

export type BloodGroup =
  | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type AppointmentStatus =
  | 'confirmed' | 'pending' | 'completed' | 'cancelled';

export type QueueStatus = 'waiting' | 'in_consultation' | 'completed' | 'skipped';

export type PrescriptionStatus = 'active' | 'completed' | 'expired' | 'cancelled';

export type ReferralStatus = 'pending' | 'scheduled' | 'completed' | 'cancelled';

export type ReferralPriority = 'routine' | 'urgent' | 'emergency';

export type NotificationType =
  | 'appointment' | 'report' | 'profile' | 'queue' | 'info';

export type ActivityType =
  | 'registration' | 'profile_update' | 'appointment'
  | 'report' | 'consultation' | 'login' | 'logout';

export type ActivityStatus = 'completed' | 'pending' | 'failed';

export interface Patient {
  id: string;
  patient_code: string;
  full_name: string;
  date_of_birth: string;
  gender: Gender;
  mobile_number: string;
  email: string;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_number: string | null;
  blood_group: BloodGroup | null;
  allergies: string | null;
  medical_conditions: string | null;
  created_at: string;
  updated_at: string;
}

export interface Doctor {
  id: string;
  user_id: string;
  doctor_code: string;
  full_name: string;
  email: string;
  specialization: string;
  department: string;
  license_number: string | null;
  phone: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_name: string;
  department: string;
  appointment_date: string;
  appointment_time: string;
  status: AppointmentStatus;
  notes: string | null;
  reason: string | null;
  queue_token_number: string | null;
  cancellation_reason: string | null;
  approved_by_doctor_id: string | null;
  approved_at: string | null;
  doctor_id: string | null;
  created_at: string;
  updated_at: string;
  patients?: Patient;
}

export interface MedicalReport {
  id: string;
  patient_id: string;
  report_name: string;
  report_type: string;
  upload_date: string;
  file_url: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface MedicalHistory {
  id: string;
  patient_id: string;
  last_consultation: string | null;
  last_diagnosis: string | null;
  last_prescription: string | null;
  last_visit: string | null;
  doctor_name: string | null;
  visit_date: string | null;
  diagnosis: string | null;
  treatment: string | null;
  prescription: string | null;
  notes: string | null;
  department: string | null;
  created_at: string;
  updated_at: string;
}

export interface Prescription {
  id: string;
  patient_id: string;
  doctor_name: string;
  department: string;
  medications: string;
  dosage: string;
  instructions: string | null;
  prescribed_date: string;
  valid_until: string | null;
  status: PrescriptionStatus;
  appointment_id: string | null;
  doctor_id: string | null;
  created_at: string;
  updated_at: string;
  patients?: Patient;
}

export interface Referral {
  id: string;
  patient_id: string;
  referring_doctor: string;
  referring_department: string;
  specialist_name: string;
  specialist_department: string;
  reason: string;
  notes: string | null;
  priority: ReferralPriority;
  status: ReferralStatus;
  referred_date: string;
  scheduled_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface QueueEntry {
  id: string;
  patient_id: string;
  appointment_id: string | null;
  doctor_name: string;
  department: string;
  token_number: string;
  position: number;
  estimated_wait_minutes: number;
  status: QueueStatus;
  checked_in_at: string;
  called_at: string | null;
  completed_at: string | null;
  is_transfer: boolean;
  transferred_from: string | null;
  created_at: string;
  updated_at: string;
  patients?: Patient;
}

export interface Notification {
  id: string;
  patient_id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  patient_id: string;
  activity_type: ActivityType;
  description: string;
  status: ActivityStatus;
  created_at: string;
}

export interface PrescriptionMedication {
  name: string;
  dosage: string;
  timing: string;
}

export interface PrescriptionImage {
  id: string;
  patient_id: string;
  image_url: string;
  image_path: string;
  doctor_name: string | null;
  medications: PrescriptionMedication[];
  raw_text: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface QueueSummary {
  doctor: string;
  token_number: string;
  position: number;
  estimated_wait_minutes: number;
  available: boolean;
}

export interface DashboardData {
  patient: Patient;
  upcoming_appointment: Appointment | null;
  queue_summary: QueueSummary;
  medical_reports: {
    total: number;
    latest: Pick<MedicalReport, 'report_name' | 'report_type' | 'upload_date'> | null;
  };
  medical_history: MedicalHistory | null;
  recent_activities: ActivityLog[];
  notifications: Notification[];
}

export interface DoctorDashboardData {
  doctor: Doctor;
  stats: {
    totalPatients: number;
    totalAppointments: number;
    totalPrescriptions: number;
    todaysCount: number;
    pendingCount: number;
    upcomingCount: number;
    queueCount: number;
  };
  todaysAppointments: Appointment[];
  pendingAppointments: Appointment[];
  upcomingAppointments: Appointment[];
  queueEntries: QueueEntry[];
  recentPrescriptions: (Prescription & { patients?: Patient })[];
}

export interface AdminDashboardData {
  stats: {
    totalDoctors: number;
    totalPatients: number;
    totalAppointments: number;
    todaysAppointments: number;
  };
  doctors: Doctor[];
  departmentDistribution: Record<string, number>;
}

export interface RegistrationData {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  date_of_birth: string;
  gender: Gender;
  mobile_number: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_number: string;
  blood_group: BloodGroup;
  allergies: string;
  medical_conditions: string;
}

export interface ProfileUpdateData {
  full_name: string;
  mobile_number: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_number: string;
  blood_group: BloodGroup;
  allergies: string;
  medical_conditions: string;
}

export interface AppointmentFormData {
  doctor_id: string;
  doctor_name: string;
  department: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  notes: string;
}

export interface ReportFormData {
  report_name: string;
  report_type: string;
  description: string;
}

export interface PrescriptionFormData {
  doctor_name: string;
  department: string;
  medications: string;
  dosage: string;
  instructions: string;
  valid_until: string;
}

export interface ReferralFormData {
  referring_doctor: string;
  referring_department: string;
  specialist_name: string;
  specialist_department: string;
  reason: string;
  notes: string;
  priority: ReferralPriority;
}

export interface DoctorFormData {
  full_name: string;
  email: string;
  password: string;
  specialization: string;
  department: string;
  license_number: string;
  phone: string;
}
