import { useEffect, useState, type FormEvent } from 'react';
import {
  User, Mail, Phone, MapPin, Calendar, Droplet, AlertTriangle,
  Heart, Save, X, Edit3, Shield, Clock, Pill, Stethoscope,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { patientService, prescriptionService, type ApiError } from '@/services/api';
import { calculateAge, formatDate, formatDateLong, classNames } from '@/lib/utils';
import type { Patient, ProfileUpdateData, BloodGroup, Prescription } from '@/types';

export function ProfilePage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<ProfileUpdateData | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [profile, rx] = await Promise.all([
          patientService.getMyProfile(),
          prescriptionService.getAll(),
        ]);
        setPatient(profile);
        setPrescriptions(rx);
      } catch (err) {
        const apiError = err as ApiError;
        addToast('error', apiError.error || 'Unable to load your profile.');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const startEditing = () => {
    if (!patient) return;
    setFormData({
      full_name: patient.full_name,
      mobile_number: patient.mobile_number,
      address: patient.address || '',
      emergency_contact_name: patient.emergency_contact_name || '',
      emergency_contact_number: patient.emergency_contact_number || '',
      blood_group: patient.blood_group || 'Unknown',
      allergies: patient.allergies || '',
      medical_conditions: patient.medical_conditions || '',
    });
    setErrors({});
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setFormData(null);
    setErrors({});
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData) return;

    const validationErrors: Record<string, string> = {};
    if (!formData.full_name || formData.full_name.trim().length < 2) {
      validationErrors.full_name = 'Full name is required.';
    }
    if (!formData.mobile_number || !/^[0-9+\-\s()]{7,15}$/.test(formData.mobile_number)) {
      validationErrors.mobile_number = 'Please enter a valid mobile number.';
    }
    if (formData.emergency_contact_number && !/^[0-9+\-\s()]{7,15}$/.test(formData.emergency_contact_number)) {
      validationErrors.emergency_contact_number = 'Please enter a valid contact number.';
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      const updated = await patientService.updateProfile(formData);
      setPatient(updated);
      setEditing(false);
      setFormData(null);
      addToast('success', 'Your profile has been successfully updated.');
    } catch (err) {
      const apiError = err as ApiError;
      if (apiError.fields) {
        setErrors(apiError.fields);
      }
      addToast('error', apiError.error || 'Please correct the highlighted fields.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-white rounded-xl border border-slate-200" />
        <div className="h-64 bg-white rounded-xl border border-slate-200" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <User className="w-10 h-10 text-slate-300 mb-3" />
        <p className="text-sm text-slate-600">Unable to load your profile.</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header card */}
      <Card padding="lg" className="bg-gradient-to-br from-teal-50 to-white border-teal-100">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center justify-center w-16 h-16 rounded-full bg-teal-600 text-white text-xl font-bold flex-shrink-0">
            {patient.full_name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-slate-900">{patient.full_name}</h1>
            <p className="text-sm text-slate-600">{patient.email}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="info">{patient.patient_code}</Badge>
              <Badge variant="neutral">{calculateAge(patient.date_of_birth)} years old</Badge>
              <Badge variant="neutral" className="capitalize">{patient.gender}</Badge>
              {patient.blood_group && patient.blood_group !== 'Unknown' && (
                <Badge variant="confirmed">Blood: {patient.blood_group}</Badge>
              )}
            </div>
          </div>
          {!editing && (
            <Button variant="outline" onClick={startEditing}>
              <Edit3 className="w-4 h-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </Card>

      {editing && formData ? (
        /* Edit mode */
        <form onSubmit={handleSave}>
          <Card padding="lg">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-slate-900">Edit Profile Information</h2>
              <Badge variant="info">Patient ID: {patient.patient_code} (read-only)</Badge>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  name="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  error={errors.full_name}
                  required
                />
                <Input
                  label="Mobile Number"
                  name="mobile_number"
                  value={formData.mobile_number}
                  onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                  error={errors.mobile_number}
                  required
                />
              </div>

              <TextArea
                label="Address"
                name="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                rows={2}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Emergency Contact Name"
                  name="emergency_contact_name"
                  value={formData.emergency_contact_name}
                  onChange={(e) => setFormData({ ...formData, emergency_contact_name: e.target.value })}
                />
                <Input
                  label="Emergency Contact Number"
                  name="emergency_contact_number"
                  value={formData.emergency_contact_number}
                  onChange={(e) => setFormData({ ...formData, emergency_contact_number: e.target.value })}
                  error={errors.emergency_contact_number}
                />
              </div>

              <Select
                label="Blood Group"
                name="blood_group"
                value={formData.blood_group}
                onChange={(e) => setFormData({ ...formData, blood_group: e.target.value as BloodGroup })}
              >
                {(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as BloodGroup[]).map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </Select>

              <Input
                label="Allergies"
                name="allergies"
                value={formData.allergies}
                onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                placeholder="List allergies or 'None'"
              />

              <TextArea
                label="Existing Medical Conditions"
                name="medical_conditions"
                value={formData.medical_conditions}
                onChange={(e) => setFormData({ ...formData, medical_conditions: e.target.value })}
                rows={2}
                placeholder="List conditions or 'None'"
              />
            </div>

            <div className="flex items-center gap-3 mt-6 pt-5 border-t border-slate-100">
              <Button type="submit" disabled={saving}>
                <Save className="w-4 h-4 mr-2" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button type="button" variant="outline" onClick={cancelEditing} disabled={saving}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </Card>
        </form>
      ) : (
        /* View mode */
        <div className="space-y-4">
          {/* Personal Information */}
          <Card padding="lg">
            <CardHeader title="Personal Information" icon={<User className="w-5 h-5" />} />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <InfoField icon={<Shield className="w-4 h-4" />} label="Patient ID" value={patient.patient_code} mono />
              <InfoField icon={<Calendar className="w-4 h-4" />} label="Date of Birth" value={formatDate(patient.date_of_birth)} />
              <InfoField icon={<User className="w-4 h-4" />} label="Gender" value={patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)} />
              <InfoField icon={<Droplet className="w-4 h-4" />} label="Blood Group" value={patient.blood_group || 'Unknown'} />
            </div>
          </Card>

          {/* Contact Information */}
          <Card padding="lg">
            <CardHeader title="Contact Information" icon={<Phone className="w-5 h-5" />} />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <InfoField icon={<Mail className="w-4 h-4" />} label="Email" value={patient.email} />
              <InfoField icon={<Phone className="w-4 h-4" />} label="Mobile Number" value={patient.mobile_number} />
              <InfoField icon={<MapPin className="w-4 h-4" />} label="Address" value={patient.address || 'Not provided'} fullWidth />
            </div>
          </Card>

          {/* Emergency Contact */}
          <Card padding="lg">
            <CardHeader title="Emergency Contact" icon={<Heart className="w-5 h-5" />} />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <InfoField icon={<User className="w-4 h-4" />} label="Contact Name" value={patient.emergency_contact_name || 'Not provided'} />
              <InfoField icon={<Phone className="w-4 h-4" />} label="Contact Number" value={patient.emergency_contact_number || 'Not provided'} />
            </div>
          </Card>

          {/* Medical Information */}
          <Card padding="lg">
            <CardHeader title="Medical Information" icon={<AlertTriangle className="w-5 h-5" />} />
            <div className="mt-4 space-y-4">
              <InfoField icon={<AlertTriangle className="w-4 h-4" />} label="Allergies" value={patient.allergies || 'None'} fullWidth />
              <InfoField icon={<Heart className="w-4 h-4" />} label="Existing Medical Conditions" value={patient.medical_conditions || 'None'} fullWidth />
            </div>
          </Card>

          {/* Prescriptions */}
          <Card padding="lg">
            <CardHeader title="Prescriptions" icon={<Pill className="w-5 h-5" />} />
            {prescriptions.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No prescriptions on record.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {prescriptions.map((rx) => {
                  const isActive = rx.status === 'active' && (!rx.valid_until || rx.valid_until >= new Date().toISOString().split('T')[0]);
                  return (
                    <div key={rx.id} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors">
                      <div className={classNames(
                        'flex items-center justify-center w-9 h-9 rounded-lg flex-shrink-0',
                        isActive ? 'bg-teal-50 text-teal-600' : 'bg-slate-100 text-slate-400',
                      )}>
                        <Pill className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-semibold text-slate-900">{rx.medications}</h4>
                          <span className={classNames(
                            'inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full',
                            isActive ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500',
                          )}>
                            {rx.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{rx.dosage}</p>
                        <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Stethoscope className="w-3 h-3" />
                            {rx.doctor_name}
                          </span>
                          <span>{rx.department}</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(rx.prescribed_date)}
                          </span>
                          {rx.valid_until && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Until {formatDate(rx.valid_until)}
                            </span>
                          )}
                        </div>
                        {rx.instructions && (
                          <p className="mt-1 text-xs text-slate-600">
                            <span className="font-medium text-slate-700">Instructions:</span> {rx.instructions}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Account Info */}
          <Card padding="lg">
            <CardHeader title="Account Information" icon={<Clock className="w-5 h-5" />} />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <InfoField icon={<Clock className="w-4 h-4" />} label="Account Created" value={formatDateLong(patient.created_at)} />
              <InfoField icon={<Clock className="w-4 h-4" />} label="Last Updated" value={formatDateLong(patient.updated_at)} />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function InfoField({
  icon,
  label,
  value,
  mono = false,
  fullWidth = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  fullWidth?: boolean;
}) {
  return (
    <div className={fullWidth ? 'sm:col-span-2' : ''}>
      <div className="flex items-center gap-2 text-slate-400 mb-1">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className={`text-sm text-slate-900 ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}
