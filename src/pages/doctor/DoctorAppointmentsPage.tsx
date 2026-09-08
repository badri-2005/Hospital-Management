import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, XCircle, Clock, Stethoscope, Pill, X, FileText, User, ChevronRight, Share2, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { doctorService, type ApiError } from '@/services/doctorApi';
import { supabase } from '@/lib/supabase';
import { formatDate, relativeDate, classNames } from '@/lib/utils';
import type { Appointment, Prescription, MedicalHistory } from '@/types';

export function DoctorAppointmentsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'confirmed' | 'today' | 'all'>('pending');
  const [prescribeApt, setPrescribeApt] = useState<Appointment | null>(null);
  const [viewPatient, setViewPatient] = useState<Appointment | null>(null);
  const [patientHistory, setPatientHistory] = useState<MedicalHistory[]>([]);
  const [patientRx, setPatientRx] = useState<Prescription[]>([]);
  const [loadingPatient, setLoadingPatient] = useState(false);

  // Prescribe form state
  const [rxForm, setRxForm] = useState({ medications: '', dosage: '', instructions: '', valid_until: '' });
  const [rxErrors, setRxErrors] = useState<Record<string, string>>({});
  const [rxSubmitting, setRxSubmitting] = useState(false);
  const [cancelApt, setCancelApt] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Refer to doctor state
  const [referApt, setReferApt] = useState<Appointment | null>(null);
  const [allDoctors, setAllDoctors] = useState<{ id: string; full_name: string; department: string; specialization: string }[]>([]);
  const [referForm, setReferForm] = useState({ target_doctor_id: '', appointment_date: '', appointment_time: '', reason: '', notes: '' });
  const [referErrors, setReferErrors] = useState<Record<string, string>>({});
  const [referSubmitting, setReferSubmitting] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const data = await doctorService.getAppointments();
      setAppointments(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  const filtered = appointments.filter((a) => {
    if (filter === 'pending') return a.status === 'pending';
    if (filter === 'confirmed') return a.status === 'confirmed';
    if (filter === 'today') return a.appointment_date === today && a.status !== 'cancelled';
    return true;
  });

  const handleApprove = async (apt: Appointment) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: doc } = await supabase.from('doctors').select('id').eq('user_id', user!.id).maybeSingle();
      if (!doc) throw { error: 'Doctor profile not found.' } as ApiError;

      await doctorService.approveAppointment(apt.id, doc.id);
      addToast('success', 'Appointment approved. Patient notified.');
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to approve.');
    }
  };

  const handleCancel = async () => {
    if (!cancelApt) return;
    try {
      await doctorService.cancelAppointment(cancelApt.id, cancelReason);
      addToast('success', 'Appointment cancelled. Patient notified.');
      setCancelApt(null);
      setCancelReason('');
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to cancel.');
    }
  };

  const handleComplete = async (apt: Appointment) => {
    try {
      await doctorService.completeAppointment(apt.id);
      addToast('success', 'Appointment marked as completed.');
      fetchAppointments();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update.');
    }
  };

  const openPrescribe = (apt: Appointment) => {
    setPrescribeApt(apt);
    setRxForm({ medications: '', dosage: '', instructions: '', valid_until: '' });
    setRxErrors({});
  };

  const handlePrescribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!prescribeApt) return;
    const errs: Record<string, string> = {};
    if (!rxForm.medications.trim()) errs.medications = 'Medication is required.';
    if (!rxForm.dosage.trim()) errs.dosage = 'Dosage is required.';
    if (Object.keys(errs).length > 0) { setRxErrors(errs); return; }

    setRxSubmitting(true);
    try {
      await doctorService.prescribe({
        patient_id: prescribeApt.patient_id,
        appointment_id: prescribeApt.id,
        medications: rxForm.medications,
        dosage: rxForm.dosage,
        instructions: rxForm.instructions,
        valid_until: rxForm.valid_until,
      });
      addToast('success', 'Prescription created. Patient notified.');
      setPrescribeApt(null);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to prescribe.');
    } finally {
      setRxSubmitting(false);
    }
  };

  const openPatientDetails = async (apt: Appointment) => {
    setViewPatient(apt);
    setLoadingPatient(true);
    try {
      const [hist, rxs] = await Promise.all([
        doctorService.getPatientHistory(apt.patient_id),
        doctorService.getPatientPrescriptions(apt.patient_id),
      ]);
      setPatientHistory(hist);
      setPatientRx(rxs);
    } catch {
      // silent
    } finally {
      setLoadingPatient(false);
    }
  };

  const openReferModal = async (apt: Appointment) => {
    setReferApt(apt);
    setReferForm({ target_doctor_id: '', appointment_date: today, appointment_time: '10:00', reason: '', notes: '' });
    setReferErrors({});
    try {
      const docs = await doctorService.getAllDoctors();
      // Exclude current doctor
      const { data: { user } } = await supabase.auth.getUser();
      const filtered = docs.filter((d) => d.id !== user?.id);
      setAllDoctors(filtered);
    } catch {
      addToast('error', 'Unable to load doctor list.');
    }
  };

  const handleRefer = async (e: FormEvent) => {
    e.preventDefault();
    if (!referApt) return;
    const errs: Record<string, string> = {};
    if (!referForm.target_doctor_id) errs.target_doctor_id = 'Please select a doctor.';
    if (!referForm.appointment_date) errs.appointment_date = 'Date is required.';
    if (!referForm.appointment_time) errs.appointment_time = 'Time is required.';
    if (!referForm.reason.trim()) errs.reason = 'Reason is required.';
    if (Object.keys(errs).length > 0) { setReferErrors(errs); return; }

    const targetDoc = allDoctors.find((d) => d.id === referForm.target_doctor_id);
    if (!targetDoc) { setReferErrors({ target_doctor_id: 'Invalid doctor selected.' }); return; }

    setReferSubmitting(true);
    try {
      await doctorService.referToDoctor({
        patient_id: referApt.patient_id,
        from_appointment_id: referApt.id,
        target_doctor_id: targetDoc.id,
        target_doctor_name: targetDoc.full_name,
        target_department: targetDoc.department,
        appointment_date: referForm.appointment_date,
        appointment_time: referForm.appointment_time,
        reason: referForm.reason,
        notes: referForm.notes,
      });
      addToast('success', `Patient referred to ${targetDoc.full_name}. Priority queue position assigned. Patient notified.`);
      setReferApt(null);
      setViewPatient(null);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to refer patient.');
    } finally {
      setReferSubmitting(false);
    }
  };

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

      <div>
        <h1 className="text-xl font-bold text-slate-900">Appointments</h1>
        <p className="text-sm text-slate-500 mt-0.5">Review, approve, and manage patient appointments for your department.</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['pending', 'confirmed', 'today', 'all'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={classNames(
              'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize',
              filter === f ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            {f === 'today' ? "Today" : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No {filter !== 'all' ? filter : ''} appointments.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((apt) => (
            <Card key={apt.id} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {/* Patient info */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900">{apt.patients?.full_name || 'Patient'}</h3>
                      <StatusBadge status={apt.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {apt.patients?.patient_code} • {apt.patients?.gender}, {apt.patients?.blood_group}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {apt.appointment_time} • {relativeDate(apt.appointment_date)}
                      </span>
                    </div>
                    {apt.reason && (
                      <p className="mt-1.5 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">Reason:</span> {apt.reason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap sm:flex-shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => openPatientDetails(apt)}>
                    <FileText className="w-3.5 h-3.5 mr-1" />
                    Details
                  </Button>
                  {apt.status === 'pending' && (
                    <>
                      <Button size="sm" onClick={() => handleApprove(apt)}>
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setCancelApt(apt)}>
                        <XCircle className="w-3.5 h-3.5 mr-1 text-red-500" />
                        Decline
                      </Button>
                    </>
                  )}
                  {apt.status === 'confirmed' && apt.appointment_date === today && (
                    <>
                      <Button size="sm" onClick={() => openPrescribe(apt)}>
                        <Pill className="w-3.5 h-3.5 mr-1" />
                        Prescribe
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openReferModal(apt)}>
                        <Share2 className="w-3.5 h-3.5 mr-1" />
                        Refer
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleComplete(apt)}>
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Complete
                      </Button>
                    </>
                  )}
                  {apt.status === 'confirmed' && apt.appointment_date !== today && (
                    <>
                      <Button size="sm" onClick={() => openPrescribe(apt)}>
                        <Pill className="w-3.5 h-3.5 mr-1" />
                        Prescribe
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openReferModal(apt)}>
                        <Share2 className="w-3.5 h-3.5 mr-1" />
                        Refer
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Prescribe modal */}
      {prescribeApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setPrescribeApt(null)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Prescribe Medication</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Patient: {prescribeApt.patients?.full_name}</p>
                </div>
                <button onClick={() => setPrescribeApt(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handlePrescribe} className="space-y-4">
                <Input
                  label="Medication"
                  value={rxForm.medications}
                  onChange={(e) => setRxForm({ ...rxForm, medications: e.target.value })}
                  error={rxErrors.medications}
                  placeholder="e.g., Amoxicillin 500mg"
                  required
                />
                <Input
                  label="Dosage"
                  value={rxForm.dosage}
                  onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })}
                  error={rxErrors.dosage}
                  placeholder="e.g., 1 tablet twice daily"
                  required
                />
                <TextArea
                  label="Instructions"
                  value={rxForm.instructions}
                  onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })}
                  rows={2}
                  placeholder="e.g., Take after meals with water"
                />
                <Input
                  type="date"
                  label="Valid Until (optional)"
                  value={rxForm.valid_until}
                  onChange={(e) => setRxForm({ ...rxForm, valid_until: e.target.value })}
                  min={today}
                />
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={rxSubmitting} fullWidth>
                    {rxSubmitting ? 'Prescribing...' : 'Create Prescription'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setPrescribeApt(null)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}

      {/* Cancel modal */}
      {cancelApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setCancelApt(null)}>
          <Card padding="lg" className="w-full max-w-md">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Decline Appointment</h2>
                <button onClick={() => setCancelApt(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-slate-600 mb-4">Patient: {cancelApt.patients?.full_name}</p>
              <TextArea
                label="Reason (optional)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={2}
                placeholder="e.g., Schedule conflict"
              />
              <div className="flex gap-3 mt-4">
                <Button variant="danger" fullWidth onClick={handleCancel}>
                  <XCircle className="w-4 h-4 mr-2" />
                  Decline Appointment
                </Button>
                <Button variant="outline" onClick={() => setCancelApt(null)}>Back</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Patient details modal */}
      {viewPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setViewPatient(null)}>
          <Card padding="lg" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50 text-blue-600">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{viewPatient.patients?.full_name}</h2>
                    <p className="text-xs text-slate-500">{viewPatient.patients?.patient_code}</p>
                  </div>
                </div>
                <button onClick={() => setViewPatient(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Patient info grid */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <InfoField label="Email" value={viewPatient.patients?.email || 'N/A'} />
                <InfoField label="Phone" value={viewPatient.patients?.mobile_number || 'N/A'} />
                <InfoField label="Gender" value={viewPatient.patients?.gender || 'N/A'} />
                <InfoField label="Blood Group" value={viewPatient.patients?.blood_group || 'N/A'} />
                <InfoField label="Allergies" value={viewPatient.patients?.allergies || 'None'} />
                <InfoField label="Conditions" value={viewPatient.patients?.medical_conditions || 'None'} />
              </div>

              {/* History */}
              <div className="mb-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-2">Medical History</h3>
                {loadingPatient ? (
                  <div className="h-20 bg-slate-50 rounded-lg animate-pulse" />
                ) : patientHistory.length > 0 ? (
                  <div className="space-y-2">
                    {patientHistory.slice(0, 5).map((h) => (
                      <div key={h.id} className="p-3 rounded-lg border border-slate-100">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-slate-900">{h.diagnosis || 'Consultation'}</p>
                          <span className="text-xs text-slate-400">{h.visit_date ? formatDate(h.visit_date) : ''}</span>
                        </div>
                        {h.treatment && <p className="text-xs text-slate-600 mt-1">Treatment: {h.treatment}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">No medical history records.</p>
                )}
              </div>

              {/* Prescriptions */}
              <div className="mb-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-2">Prescriptions</h3>
                {loadingPatient ? (
                  <div className="h-20 bg-slate-50 rounded-lg animate-pulse" />
                ) : patientRx.length > 0 ? (
                  <div className="space-y-2">
                    {patientRx.slice(0, 5).map((rx) => (
                      <div key={rx.id} className="p-3 rounded-lg border border-slate-100">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-slate-900">{rx.medications}</p>
                          <span className="text-xs text-slate-400">{formatDate(rx.prescribed_date)}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{rx.dosage}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">No prescriptions yet.</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-100">
                <Button fullWidth onClick={() => { openPrescribe(viewPatient); setViewPatient(null); }}>
                  <Pill className="w-4 h-4 mr-2" />
                  Prescribe
                </Button>
                <Button variant="outline" fullWidth onClick={() => { openReferModal(viewPatient); setViewPatient(null); }}>
                  <Share2 className="w-4 h-4 mr-2" />
                  Refer to Doctor
                </Button>
                <Button variant="ghost" fullWidth onClick={() => setViewPatient(null)}>Close</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Refer to doctor modal */}
      {referApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setReferApt(null)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-amber-50 text-amber-600">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Refer to Another Doctor</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Patient: {referApt.patients?.full_name}</p>
                  </div>
                </div>
                <button onClick={() => setReferApt(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Priority notice */}
              <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800">
                  The patient will be given a <strong>priority queue position</strong> with the target doctor. They will not have to wait from the back of the queue.
                </p>
              </div>

              <form onSubmit={handleRefer} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Select Doctor <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={referForm.target_doctor_id}
                    onChange={(e) => setReferForm({ ...referForm, target_doctor_id: e.target.value })}
                    className={classNames(
                      'w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white transition-all duration-200',
                      'focus:outline-none focus:ring-2 focus:ring-offset-0',
                      referErrors.target_doctor_id
                        ? 'border-red-300 focus:ring-red-400 focus:border-red-400'
                        : 'border-slate-300 focus:ring-blue-400 focus:border-blue-400',
                    )}
                  >
                    <option value="">Choose a doctor...</option>
                    {allDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.full_name} — {doc.specialization} ({doc.department})
                      </option>
                    ))}
                  </select>
                  {referErrors.target_doctor_id && <p className="mt-1 text-xs text-red-600">{referErrors.target_doctor_id}</p>}
                  {allDoctors.length === 0 && (
                    <p className="mt-1 text-xs text-slate-500">No other available doctors found.</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    type="date"
                    label="Appointment Date"
                    value={referForm.appointment_date}
                    onChange={(e) => setReferForm({ ...referForm, appointment_date: e.target.value })}
                    error={referErrors.appointment_date}
                    min={today}
                    required
                  />
                  <Input
                    type="time"
                    label="Appointment Time"
                    value={referForm.appointment_time}
                    onChange={(e) => setReferForm({ ...referForm, appointment_time: e.target.value })}
                    error={referErrors.appointment_time}
                    required
                  />
                </div>

                <TextArea
                  label="Reason for Referral"
                  value={referForm.reason}
                  onChange={(e) => setReferForm({ ...referForm, reason: e.target.value })}
                  error={referErrors.reason}
                  rows={2}
                  placeholder="e.g., Patient needs specialized eye surgery consultation"
                  required
                />

                <TextArea
                  label="Notes (optional)"
                  value={referForm.notes}
                  onChange={(e) => setReferForm({ ...referForm, notes: e.target.value })}
                  rows={2}
                  placeholder="Additional clinical notes for the receiving doctor"
                />

                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={referSubmitting || allDoctors.length === 0} fullWidth>
                    {referSubmitting ? 'Referring...' : 'Refer Patient'}
                    {!referSubmitting && <Share2 className="w-4 h-4 ml-2" />}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setReferApt(null)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-slate-900">{value}</p>
    </div>
  );
}
