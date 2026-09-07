import { useEffect, useState, type FormEvent } from 'react';
import { Share2, Plus, X, Stethoscope, Calendar, ArrowRight, Building2, AlertCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { referralService, type ApiError } from '@/services/api';
import { formatDate, classNames } from '@/lib/utils';
import type { Referral, ReferralFormData, ReferralStatus, ReferralPriority } from '@/types';

const DEPARTMENTS = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Neurology',
  'Orthopedics', 'Pediatrics', 'Gynecology', 'ENT', 'Ophthalmology',
  'Psychiatry', 'Dental', 'Emergency',
];

const emptyForm: ReferralFormData = {
  referring_doctor: '', referring_department: '', specialist_name: '',
  specialist_department: '', reason: '', notes: '', priority: 'routine',
};

const statusVariant: Record<ReferralStatus, 'pending' | 'confirmed' | 'completed' | 'cancelled'> = {
  pending: 'pending',
  scheduled: 'confirmed',
  completed: 'completed',
  cancelled: 'cancelled',
};

const priorityStyles: Record<ReferralPriority, string> = {
  routine: 'bg-slate-100 text-slate-600 border-slate-200',
  urgent: 'bg-amber-50 text-amber-700 border-amber-200',
  emergency: 'bg-red-50 text-red-700 border-red-200',
};

export function ReferralsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState<ReferralFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  useEffect(() => {
    fetchReferrals();
  }, []);

  const fetchReferrals = async () => {
    try {
      const data = await referralService.getAll();
      setReferrals(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load referrals.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors: Record<string, string> = {};
    if (!formData.referring_doctor.trim()) validationErrors.referring_doctor = 'Referring doctor is required.';
    if (!formData.referring_department) validationErrors.referring_department = 'Please select a department.';
    if (!formData.specialist_name.trim()) validationErrors.specialist_name = 'Specialist name is required.';
    if (!formData.specialist_department) validationErrors.specialist_department = 'Please select a specialist department.';
    if (!formData.reason.trim()) validationErrors.reason = 'Reason for referral is required.';
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await referralService.create(formData);
      addToast('success', 'Referral created successfully.');
      setShowAdd(false);
      setFormData(emptyForm);
      setErrors({});
      fetchReferrals();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to create referral.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: ReferralStatus) => {
    try {
      await referralService.updateStatus(id, status);
      addToast('success', `Referral marked as ${status}.`);
      fetchReferrals();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update referral.');
    }
  };

  const filtered = referrals.filter((r) => {
    if (filter === 'active') return r.status === 'pending' || r.status === 'scheduled';
    if (filter === 'completed') return r.status === 'completed' || r.status === 'cancelled';
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Referrals</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track internal referrals to specialists within the hospital network.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-2" />
          New Referral
        </Button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        {(['all', 'active', 'completed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={classNames(
              'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize',
              filter === f ? 'bg-teal-50 text-teal-700' : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Completed'}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Share2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {referrals.length === 0 ? 'No referrals yet.' : 'No referrals in this category.'}
          </p>
          {referrals.length === 0 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create your first referral
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((ref) => (
            <Card key={ref.id} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex flex-col gap-3">
                {/* Top: referral flow */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600">
                      <Stethoscope className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">From</p>
                      <p className="text-sm font-medium text-slate-900">{ref.referring_doctor}</p>
                      <p className="text-xs text-slate-500">{ref.referring_department}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-300" />
                  <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-600">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">To</p>
                      <p className="text-sm font-medium text-slate-900">{ref.specialist_name}</p>
                      <p className="text-xs text-slate-500">{ref.specialist_department}</p>
                    </div>
                  </div>
                </div>

                {/* Reason */}
                <p className="text-sm text-slate-700">
                  <span className="font-medium text-slate-900">Reason:</span> {ref.reason}
                </p>

                {ref.notes && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                    {ref.notes}
                  </p>
                )}

                {/* Bottom: meta + actions */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={statusVariant[ref.status]}>
                      {ref.status.charAt(0).toUpperCase() + ref.status.slice(1)}
                    </Badge>
                    <span className={classNames('inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border capitalize', priorityStyles[ref.priority])}>
                      <AlertCircle className="w-3 h-3" />
                      {ref.priority}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(ref.referred_date)}
                    </span>
                    {ref.scheduled_date && (
                      <span className="text-xs text-teal-600 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Scheduled: {formatDate(ref.scheduled_date)}
                      </span>
                    )}
                  </div>

                  {ref.status === 'pending' && (
                    <Button variant="outline" size="sm" onClick={() => handleUpdateStatus(ref.id, 'scheduled')}>
                      Mark Scheduled
                    </Button>
                  )}
                  {(ref.status === 'pending' || ref.status === 'scheduled') && (
                    <Button variant="ghost" size="sm" onClick={() => handleUpdateStatus(ref.id, 'completed')}>
                      Mark Completed
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setShowAdd(false)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-900">New Referral</h2>
                <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Referring Doctor"
                    value={formData.referring_doctor}
                    onChange={(e) => setFormData({ ...formData, referring_doctor: e.target.value })}
                    error={errors.referring_doctor}
                    placeholder="e.g., Dr. Smith"
                    required
                  />
                  <Select
                    label="Referring Department"
                    value={formData.referring_department}
                    onChange={(e) => setFormData({ ...formData, referring_department: e.target.value })}
                    error={errors.referring_department}
                    required
                  >
                    <option value="">Select department</option>
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Specialist Name"
                    value={formData.specialist_name}
                    onChange={(e) => setFormData({ ...formData, specialist_name: e.target.value })}
                    error={errors.specialist_name}
                    placeholder="e.g., Dr. Jones"
                    required
                  />
                  <Select
                    label="Specialist Department"
                    value={formData.specialist_department}
                    onChange={(e) => setFormData({ ...formData, specialist_department: e.target.value })}
                    error={errors.specialist_department}
                    required
                  >
                    <option value="">Select department</option>
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </div>
                <Input
                  label="Reason for Referral"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  error={errors.reason}
                  placeholder="e.g., Further evaluation of cardiac symptoms"
                  required
                />
                <Select
                  label="Priority"
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as ReferralPriority })}
                >
                  <option value="routine">Routine</option>
                  <option value="urgent">Urgent</option>
                  <option value="emergency">Emergency</option>
                </Select>
                <TextArea
                  label="Clinical Notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  placeholder="Additional clinical information for the specialist"
                />
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={submitting} fullWidth>
                    {submitting ? 'Creating...' : 'Create Referral'}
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
