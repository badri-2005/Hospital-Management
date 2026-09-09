import { useEffect, useState } from 'react';
import { Users, Ticket, Clock, CheckCircle2, SkipForward, Play, RefreshCw, User, ArrowRight, AlertCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { doctorService, type ApiError } from '@/services/doctorApi';
import { classNames } from '@/lib/utils';
import type { QueueEntry } from '@/types';

interface QueueEntryWithPatient extends QueueEntry {
  patients?: {
    id: string;
    patient_code: string;
    full_name: string;
    gender: string;
    blood_group: string;
  };
}

export function DoctorQueuePage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [queue, setQueue] = useState<QueueEntryWithPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchQueue = async () => {
    try {
      const data = await doctorService.getQueue();
      setQueue(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load queue.');
    } finally {
      setLoading(false);
    }
  };

  const handleCallNext = async () => {
    setActing('next');
    try {
      const next = await doctorService.callNext();
      if (next) {
        addToast('success', `Called token ${next.token_number}. Patient notified.`);
      } else {
        addToast('info', 'No patients waiting in queue.');
      }
      fetchQueue();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to call next patient.');
    } finally {
      setActing(null);
    }
  };

  const handleCallSpecific = async (id: string) => {
    setActing(id);
    try {
      await doctorService.callSpecific(id);
      addToast('success', 'Patient called. They have been notified.');
      fetchQueue();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to call patient.');
    } finally {
      setActing(null);
    }
  };

  const handleComplete = async (id: string) => {
    setActing(id);
    try {
      await doctorService.completeConsultation(id);
      addToast('success', 'Consultation completed.');
      fetchQueue();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to complete consultation.');
    } finally {
      setActing(null);
    }
  };

  const handleSkip = async (id: string) => {
    setActing(id);
    try {
      await doctorService.skipPatient(id);
      addToast('success', 'Patient skipped. Queue positions updated.');
      fetchQueue();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to skip patient.');
    } finally {
      setActing(null);
    }
  };

  const waiting = queue.filter((e) => e.status === 'waiting');
  const inConsultation = queue.filter((e) => e.status === 'in_consultation');
  const currentPatient = inConsultation[0] || null;

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-40 bg-white rounded-xl border border-slate-200" />
        <div className="h-28 bg-white rounded-xl border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Queue Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage patients waiting for your department. Auto-refreshes every 15 seconds.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={fetchQueue}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleCallNext} disabled={acting === 'next' || waiting.length === 0}>
            <Play className="w-4 h-4 mr-1.5" />
            Call Next
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card padding="md">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-amber-50 text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{waiting.length}</p>
              <p className="text-xs text-slate-500">Waiting</p>
            </div>
          </div>
        </Card>
        <Card padding="md">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50 text-blue-600">
              <User className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{inConsultation.length}</p>
              <p className="text-xs text-slate-500">In Consultation</p>
            </div>
          </div>
        </Card>
        <Card padding="md">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{queue.length}</p>
              <p className="text-xs text-slate-500">Total Active</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Current patient in consultation */}
      {currentPatient && (
        <Card padding="lg" className="bg-gradient-to-br from-blue-50 to-white border-blue-100">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-600 text-white">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Currently Consulting</h2>
              <p className="text-xs text-slate-500">Patient in progress</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="text-center">
                <p className="text-xs text-slate-500 mb-1">Token</p>
                <p className="text-xl font-bold text-blue-700 font-mono">{currentPatient.token_number}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{currentPatient.patients?.full_name || 'Patient'}</p>
                <p className="text-xs text-slate-500">{currentPatient.patients?.patient_code} • {currentPatient.patients?.gender}, {currentPatient.patients?.blood_group || 'N/A'}</p>
                {currentPatient.is_transfer && (
                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertCircle className="w-3 h-3" />
                    Referred patient
                  </span>
                )}
              </div>
            </div>
            <Button onClick={() => handleComplete(currentPatient.id)} disabled={acting === currentPatient.id}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Complete Consultation
            </Button>
          </div>
        </Card>
      )}

      {/* Waiting queue */}
      <Card padding="md">
        <CardHeader title={`Waiting Queue (${waiting.length})`} icon={<Ticket className="w-5 h-5" />} />
        <div className="mt-3">
          {waiting.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-400">No patients waiting.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {waiting.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={classNames(
                    'flex items-center gap-3 p-3 rounded-lg border transition-all',
                    entry.is_transfer
                      ? 'border-amber-200 bg-amber-50/50'
                      : 'border-slate-200 bg-white',
                  )}
                >
                  {/* Position */}
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600 font-bold text-sm flex-shrink-0">
                    {entry.position}
                  </div>

                  {/* Token + patient info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-mono font-semibold text-slate-900">{entry.token_number}</span>
                      {entry.is_transfer && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertCircle className="w-3 h-3" />
                          Priority referral
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-0.5">{entry.patients?.full_name || 'Patient'}</p>
                    <p className="text-xs text-slate-500">{entry.patients?.patient_code} • Est. wait: {entry.estimated_wait_minutes} min</p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {idx === 0 ? (
                      <Button size="sm" onClick={() => handleCallSpecific(entry.id)} disabled={acting === entry.id}>
                        <Play className="w-3.5 h-3.5 mr-1" />
                        Call
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => handleCallSpecific(entry.id)} disabled={acting === entry.id}>
                        <Play className="w-3.5 h-3.5 mr-1" />
                        Call
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleSkip(entry.id)} disabled={acting === entry.id}>
                      <SkipForward className="w-3.5 h-3.5 mr-1 text-slate-400" />
                      Skip
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
