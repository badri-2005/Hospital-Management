import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X, Stethoscope, Mail, Phone, Building2, Search, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { adminService, type ApiError } from '@/services/doctorApi';
import { supabase } from '@/lib/supabase';
import { formatDate, classNames } from '@/lib/utils';
import type { Doctor, DoctorFormData } from '@/types';

const DEPARTMENTS = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Neurology',
  'Orthopedics', 'Pediatrics', 'Gynecology', 'ENT', 'Ophthalmology',
  'Psychiatry', 'Dental', 'Emergency',
];

const emptyForm: DoctorFormData = {
  full_name: '', email: '', password: '', specialization: '',
  department: '', license_number: '', phone: '',
};

export function AdminDoctorsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState<DoctorFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('doctors')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw { error: 'Unable to load doctors.' } as ApiError;
      setDoctors((data || []) as Doctor[]);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load doctors.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.full_name.trim()) errs.full_name = 'Full name is required.';
    if (!formData.email.trim()) errs.email = 'Email is required.';
    if (!formData.password.trim()) errs.password = 'Password is required.';
    if (formData.password.length < 8) errs.password = 'Password must be at least 8 characters.';
    if (!formData.specialization.trim()) errs.specialization = 'Specialization is required.';
    if (!formData.department) errs.department = 'Department is required.';
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    try {
      const result = await adminService.createDoctor(formData);
      addToast('success', `Doctor created successfully. Doctor ID: ${result.doctor_code}`);
      setShowAdd(false);
      setFormData(emptyForm);
      setErrors({});
      fetchDoctors();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.fields) {
        setErrors(apiErr.fields);
      } else {
        addToast('error', apiErr.error || 'Unable to create doctor.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAvailability = async (doc: Doctor) => {
    try {
      await adminService.toggleDoctorAvailability(doc.id, !doc.is_available);
      setDoctors((prev) => prev.map((d) => d.id === doc.id ? { ...d, is_available: !d.is_available } : d));
      addToast('success', `${doc.full_name} is now ${!doc.is_available ? 'available' : 'unavailable'}.`);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update.');
    }
  };

  const filtered = doctors.filter((d) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return d.full_name.toLowerCase().includes(q) || d.department.toLowerCase().includes(q) || d.email.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manage Doctors</h1>
          <p className="text-sm text-slate-500 mt-0.5">Add, view, and manage doctor accounts.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Doctor
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by name, department, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400"
        />
      </div>

      {/* Doctor list */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Stethoscope className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {doctors.length === 0 ? 'No doctors added yet.' : 'No doctors match your search.'}
          </p>
          {doctors.length === 0 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add your first doctor
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((doc) => (
            <Card key={doc.id} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex items-start gap-3">
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-slate-900">{doc.full_name}</h3>
                    <span className="text-xs font-mono text-slate-400">{doc.doctor_code}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{doc.specialization}</p>
                  <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      {doc.department}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" />
                      {doc.email}
                    </span>
                    {doc.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {doc.phone}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <Badge variant={doc.is_available ? 'confirmed' : 'neutral'}>
                      {doc.is_available ? 'Available' : 'Unavailable'}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Joined {formatDate(doc.created_at)}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleAvailability(doc)}
                      >
                        {doc.is_available ? 'Set Unavailable' : 'Set Available'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add doctor modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setShowAdd(false)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50 text-blue-600">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">Add New Doctor</h2>
                </div>
                <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAdd} className="space-y-4">
                <Input
                  label="Full Name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  error={errors.full_name}
                  placeholder="e.g., Dr. Sivakumar"
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    error={errors.email}
                    placeholder="doctor@citycare.com"
                    required
                  />
                  <Input
                    label="Password"
                    type="text"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    error={errors.password}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Specialization"
                    value={formData.specialization}
                    onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                    error={errors.specialization}
                    placeholder="e.g., Ophthalmologist"
                    required
                  />
                  <Select
                    label="Department"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    error={errors.department}
                    required
                  >
                    <option value="">Select department</option>
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="License Number (optional)"
                    value={formData.license_number}
                    onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                    placeholder="e.g., MCI-12345"
                  />
                  <Input
                    label="Phone (optional)"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g., +91 9876543210"
                  />
                </div>
                <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-3">
                  <p className="text-xs text-blue-800">
                    The doctor will use this email and password to sign in via the Doctor portal. A unique Doctor ID will be auto-generated.
                  </p>
                </div>
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={submitting} fullWidth>
                    {submitting ? 'Creating...' : 'Create Doctor'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
