import { useEffect, useState, type FormEvent } from 'react';
import { Plus, CalendarDays, Clock, Stethoscope, X, CalendarX, RotateCw, Filter } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { appointmentService, type ApiError } from '@/services/api';
import { formatDate, relativeDate, classNames } from '@/lib/utils';
import type { Appointment, AppointmentFormData, AppointmentStatus } from '@/types';

const DEPARTMENTS = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Neurology',
  'Orthopedics', 'Pediatrics', 'Gynecology', 'ENT', 'Ophthalmology',
  'Psychiatry', 'Dental', 'Emergency',
];

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
];

const emptyForm: AppointmentFormData = {
  doctor_name: '', department: '', appointment_date: '', appointment_time: '', reason: '', notes: '',
};

export function AppointmentsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBook, setShowBook] = useState(false);
  const [formData, setFormData] = useState<AppointmentFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const data = await appointmentService.getAll();
      setAppointments(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors: Record<string, string> = {};
    if (!formData.doctor_name.trim()) validationErrors.doctor_name = 'Doctor name is required.';
    if (!formData.department) validationErrors.department = 'Please select a department.';
    if (!formData.appointment_date) validationErrors.appointment_date = 'Please select a date.';
    if (!formData.appointment_time) validationErrors.appointment_time = 'Please select a time.';
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await appointmentService.create(formData);
      addToast('success', 'Appointment booked successfully. It is pending confirmation.');
      setShowBook(false);
      setFormData(emptyForm);
      setErrors({});
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReschedule = async (id: string) => {
    if (!rescheduleDate || !rescheduleTime) {
      addToast('error', 'Please select a new date and time.');
      return;
    }
    try {
      await appointmentService.reschedule(id, rescheduleDate, rescheduleTime);
      addToast('success', 'Appointment rescheduled successfully.');
      setRescheduleId(null);
      setRescheduleDate('');
      setRescheduleTime('');
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to reschedule.');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await appointmentService.cancel(id, cancelReason);
      addToast('success', 'Appointment cancelled.');
      setCancelId(null);
      setCancelReason('');
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to cancel appointment.');
    }
  };

  const today = new Date().toISOString().split('T')[0];

  const filtered = appointments.filter((apt) => {
    if (filter === 'upcoming') return apt.appointment_date >= today && apt.status !== 'cancelled';
    if (filter === 'past') return apt.appointment_date < today || apt.status === 'completed';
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-500 mt-0.5">Book, reschedule, and manage your hospital visits.</p>
        </div>
        <Button onClick={() => setShowBook(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Book Appointment
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-slate-400" />
        {(['all', 'upcoming', 'past'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={classNames(
              'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize',
              filter === f ? 'bg-teal-50 text-teal-700' : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <CalendarDays className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {filter === 'upcoming' ? 'No upcoming appointments.' : filter === 'past' ? 'No past appointments.' : 'No appointments yet.'}
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowBook(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Book your first appointment
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((apt) => (
            <Card key={apt.id} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Date block */}
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:justify-center sm:w-20 sm:flex-shrink-0">
                  <div className="flex flex-col items-center justify-center w-14 h-14 rounded-lg bg-teal-50 text-teal-700">
                    <span className="text-xs font-medium">{new Date(apt.appointment_date).toLocaleDateString('en-US', { month: 'short' })}</span>
                    <span className="text-lg font-bold leading-none">{new Date(apt.appointment_date).getDate()}</span>
                  </div>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-slate-900">{apt.doctor_name}</h3>
                    <StatusBadge status={apt.status} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5" />
                      {apt.department}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {apt.appointment_time}
                    </span>
                    <span>{relativeDate(apt.appointment_date)}</span>
                  </div>
                  {apt.reason && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Reason:</span> {apt.reason}
                    </p>
                  )}
                  {apt.cancellation_reason && apt.status === 'cancelled' && (
                    <p className="mt-1.5 text-xs text-red-600">
                      <span className="font-medium">Cancelled:</span> {apt.cancellation_reason}
                    </p>
                  )}
                </div>

                {/* Actions */}
                {apt.status !== 'cancelled' && apt.status !== 'completed' && apt.appointment_date >= today && (
                  <div className="flex items-center gap-2 sm:flex-shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleId(apt.id);
                        setRescheduleDate(apt.appointment_date);
                        setRescheduleTime(apt.appointment_time);
                      }}
                    >
                      <RotateCw className="w-3.5 h-3.5 mr-1.5" />
                      Reschedule
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setCancelId(apt.id)}>
                      <CalendarX className="w-3.5 h-3.5 mr-1.5 text-red-500" />
                      Cancel
                    </Button>
                  </div>
                )}
              </div>

              {/* Reschedule inline */}
              {rescheduleId === apt.id && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                  <Input
                    type="date"
                    label="New Date"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="flex-1"
                  />
                  <Select
                    label="New Time"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="flex-1"
                  >
                    <option value="">Select time</option>
                    {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </Select>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleReschedule(apt.id)}>Save</Button>
                    <Button variant="outline" size="sm" onClick={() => setRescheduleId(null)}>Cancel</Button>
                  </div>
                </div>
              )}

              {/* Cancel inline */}
              {cancelId === apt.id && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                  <TextArea
                    label="Cancellation Reason (optional)"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    rows={2}
                    className="flex-1"
                    placeholder="e.g., Schedule conflict"
                  />
                  <div className="flex gap-2">
                    <Button variant="danger" size="sm" onClick={() => handleCancel(apt.id)}>
                      <CalendarX className="w-3.5 h-3.5 mr-1.5" />
                      Confirm Cancel
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { setCancelId(null); setCancelReason(''); }}>Back</Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Book modal */}
      {showBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setShowBook(false)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto" >
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-900">Book Appointment</h2>
                <button onClick={() => setShowBook(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleBook} className="space-y-4">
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
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    type="date"
                    label="Date"
                    value={formData.appointment_date}
                    onChange={(e) => setFormData({ ...formData, appointment_date: e.target.value })}
                    error={errors.appointment_date}
                    min={today}
                    required
                  />
                  <Select
                    label="Time"
                    value={formData.appointment_time}
                    onChange={(e) => setFormData({ ...formData, appointment_time: e.target.value })}
                    error={errors.appointment_time}
                    required
                  >
                    <option value="">Select time</option>
                    {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </Select>
                </div>
                <Input
                  label="Reason for Visit"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="e.g., Regular checkup"
                />
                <TextArea
                  label="Additional Notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                  placeholder="Any symptoms or information for the doctor"
                />
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={submitting} fullWidth>
                    {submitting ? 'Booking...' : 'Book Appointment'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowBook(false)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
