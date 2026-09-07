import { useEffect, useState, type FormEvent } from 'react';
import { Pill, Plus, X, Clock, Stethoscope, Calendar, FileText, Download } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { prescriptionService, type ApiError } from '@/services/api';
import { formatDate, classNames } from '@/lib/utils';
import type { Prescription, PrescriptionFormData, PrescriptionStatus } from '@/types';

const DEPARTMENTS = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Neurology',
  'Orthopedics', 'Pediatrics', 'Gynecology', 'ENT', 'Ophthalmology',
  'Psychiatry', 'Dental', 'Emergency',
];

const emptyForm: PrescriptionFormData = {
  doctor_name: '', department: '', medications: '', dosage: '', instructions: '', valid_until: '',
};

const statusVariant: Record<PrescriptionStatus, 'confirmed' | 'completed' | 'cancelled' | 'pending'> = {
  active: 'confirmed',
  completed: 'completed',
  expired: 'cancelled',
  cancelled: 'cancelled',
};

export function PrescriptionsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState<PrescriptionFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'past'>('all');
  const [selected, setSelected] = useState<Prescription | null>(null);

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const fetchPrescriptions = async () => {
    try {
      const data = await prescriptionService.getAll();
      setPrescriptions(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load prescriptions.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors: Record<string, string> = {};
    if (!formData.doctor_name.trim()) validationErrors.doctor_name = 'Doctor name is required.';
    if (!formData.department) validationErrors.department = 'Please select a department.';
    if (!formData.medications.trim()) validationErrors.medications = 'Medication name is required.';
    if (!formData.dosage.trim()) validationErrors.dosage = 'Dosage is required.';
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await prescriptionService.create(formData);
      addToast('success', 'Prescription added successfully.');
      setShowAdd(false);
      setFormData(emptyForm);
      setErrors({});
      fetchPrescriptions();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to add prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  const filtered = prescriptions.filter((p) => {
    if (filter === 'active') return p.status === 'active' && (!p.valid_until || p.valid_until >= today);
    if (filter === 'past') return p.status !== 'active' || (p.valid_until && p.valid_until < today);
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Prescriptions</h1>
          <p className="text-sm text-slate-500 mt-0.5">View your current and past medications prescribed by your doctors.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Prescription
        </Button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        {(['all', 'active', 'past'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={classNames(
              'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize',
              filter === f ? 'bg-teal-50 text-teal-700' : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Past'}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Pill className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {prescriptions.length === 0 ? 'No prescriptions yet.' : 'No prescriptions in this category.'}
          </p>
          {prescriptions.length === 0 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add your first prescription
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((rx) => {
            const isActive = rx.status === 'active' && (!rx.valid_until || rx.valid_until >= today);
            return (
              <Card key={rx.id} padding="md" className="hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  <div className={classNames(
                    'flex items-center justify-center w-11 h-11 rounded-lg flex-shrink-0',
                    isActive ? 'bg-teal-50 text-teal-600' : 'bg-slate-100 text-slate-400',
                  )}>
                    <Pill className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900">{rx.medications}</h3>
                      <Badge variant={statusVariant[rx.status] || 'neutral'}>
                        {rx.status.charAt(0).toUpperCase() + rx.status.slice(1)}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{rx.dosage}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Stethoscope className="w-3.5 h-3.5" />
                        {rx.doctor_name}
                      </span>
                      <span>{rx.department}</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(rx.prescribed_date)}
                      </span>
                      {rx.valid_until && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Valid until {formatDate(rx.valid_until)}
                        </span>
                      )}
                    </div>
                    {rx.instructions && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-1">
                        <span className="font-medium text-slate-700">Instructions:</span> {rx.instructions}
                      </p>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelected(rx)}>
                    <FileText className="w-3.5 h-3.5 mr-1" />
                    Details
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setShowAdd(false)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-900">Add Prescription</h2>
                <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Doctor Name"
                    value={formData.doctor_name}
                    onChange={(e) => setFormData({ ...formData, doctor_name: e.target.value })}
                    error={errors.doctor_name}
                    placeholder="e.g., Dr. Sarah Smith"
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
                <Input
                  label="Medication"
                  value={formData.medications}
                  onChange={(e) => setFormData({ ...formData, medications: e.target.value })}
                  error={errors.medications}
                  placeholder="e.g., Amoxicillin 500mg"
                  required
                />
                <Input
                  label="Dosage"
                  value={formData.dosage}
                  onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                  error={errors.dosage}
                  placeholder="e.g., 1 tablet twice daily"
                  required
                />
                <TextArea
                  label="Instructions"
                  value={formData.instructions}
                  onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                  rows={2}
                  placeholder="e.g., Take after meals with water"
                />
                <Input
                  type="date"
                  label="Valid Until (optional)"
                  value={formData.valid_until}
                  onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                  min={today}
                />
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={submitting} fullWidth>
                    {submitting ? 'Adding...' : 'Add Prescription'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setSelected(null)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-600">
                    <Pill className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">Prescription Details</h2>
                </div>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <DetailField label="Medication" value={selected.medications} />
                <DetailField label="Dosage" value={selected.dosage} />
                <DetailField label="Doctor" value={selected.doctor_name} />
                <DetailField label="Department" value={selected.department} />
                <DetailField label="Prescribed Date" value={formatDate(selected.prescribed_date)} />
                {selected.valid_until && <DetailField label="Valid Until" value={formatDate(selected.valid_until)} />}
                <DetailField label="Status" value={selected.status.charAt(0).toUpperCase() + selected.status.slice(1)} />
                {selected.instructions && <DetailField label="Instructions" value={selected.instructions} />}
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex gap-3">
                <Button variant="outline" fullWidth onClick={() => window.print()}>
                  <Download className="w-4 h-4 mr-2" />
                  Print
                </Button>
                <Button variant="outline" fullWidth onClick={() => setSelected(null)}>Close</Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-sm text-slate-900">{value}</p>
    </div>
  );
}
