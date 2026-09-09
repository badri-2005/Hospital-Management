import { useEffect, useState } from 'react';
import { Users, Clock, Ticket, CheckCircle2, Activity, RefreshCw, AlertCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { queueService, appointmentService, type ApiError } from '@/services/api';
import { formatDate, relativeDate, classNames } from '@/lib/utils';
import type { QueueEntry, Appointment } from '@/types';

export function QueuePage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [activeQueue, setActiveQueue] = useState<QueueEntry[]>([]);
  const [history, setHistory] = useState<QueueEntry[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkInApt, setCheckInApt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchActiveQueue, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [active, hist, apts] = await Promise.all([
        queueService.getActive(),
        queueService.getHistory(),
        appointmentService.getAll(),
      ]);
      setActiveQueue(active);
      setHistory(hist);
      setAppointments(apts.filter((a) => a.status !== 'cancelled' && a.appointment_date >= new Date().toISOString().split('T')[0]));
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load queue information.');
    } finally {
      setLoading(false);
    }
  };

  const fetchActiveQueue = async () => {
    try {
      const active = await queueService.getActive();
      setActiveQueue(active);
    } catch {
      // silent refresh
    }
  };

  const handleCheckIn = async () => {
    if (!checkInApt) return;
    const apt = appointments.find((a) => a.id === checkInApt);
    if (!apt) return;

    setSubmitting(true);
    try {
      await queueService.checkIn(apt.id, apt.doctor_name, apt.department);
      addToast('success', 'Checked in successfully. You are now in the queue.');
      setCheckInApt(null);
      fetchData();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to check in.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-40 bg-white rounded-xl border border-slate-200" />
        <div className="h-28 bg-white rounded-xl border border-slate-200" />
      </div>
    );
  }

  const queueStatusStyles: Record<string, { variant: 'pending' | 'confirmed' | 'completed' | 'cancelled'; label: string }> = {
    waiting: { variant: 'pending', label: 'Waiting' },
    in_consultation: { variant: 'confirmed', label: 'In Consultation' },
    completed: { variant: 'completed', label: 'Completed' },
    skipped: { variant: 'cancelled', label: 'Skipped' },
  };

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Queue Tracking</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track your position and estimated wait time in real time.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={fetchData}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Active Queue Entries */}
      {activeQueue.length > 0 ? (
        <div className="space-y-3">
          {activeQueue.map((entry) => (
            <Card
              key={entry.id}
              padding="lg"
              className={classNames(
                'border',
                entry.is_transfer
                  ? 'bg-gradient-to-br from-amber-50 to-white border-amber-200'
                  : 'bg-gradient-to-br from-teal-50 to-white border-teal-100',
              )}
            >
              <div className="flex items-center gap-2 mb-4">
                <div className={classNames(
                  'flex items-center justify-center w-10 h-10 rounded-lg text-white',
                  entry.is_transfer ? 'bg-amber-600' : 'bg-teal-600',
                )}>
                  {entry.is_transfer ? <AlertCircle className="w-5 h-5" /> : <Ticket className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {entry.is_transfer ? 'Referred Queue' : 'Active Queue'}
                  </h2>
                  <p className="text-xs text-slate-500">{entry.department}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-1">Token Number</p>
                  <p className={classNames(
                    'text-2xl font-bold font-mono',
                    entry.is_transfer ? 'text-amber-700' : 'text-teal-700',
                  )}>{entry.token_number}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-1">Position</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {entry.position === 0 ? 'Now' : `#${entry.position}`}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-1">Est. Wait</p>
                  <p className="text-2xl font-bold text-slate-900">{entry.estimated_wait_minutes}</p>
                  <p className="text-[10px] text-slate-400">minutes</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-1">Status</p>
                  <div className="flex justify-center mt-1">
                    <Badge variant={queueStatusStyles[entry.status]?.variant || 'neutral'}>
                      {queueStatusStyles[entry.status]?.label || entry.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>Doctor: <span className="font-medium text-slate-900">{entry.doctor_name}</span></span>
                </div>
                {entry.is_transfer && (
                  <p className="text-xs text-amber-600 mt-1.5 font-medium">
                    Priority referral - you have been placed ahead in the queue.
                  </p>
                )}
                <p className="text-xs text-slate-400 mt-1.5">
                  Checked in at {formatDate(entry.checked_in_at)} • Auto-refreshes every 30 seconds
                </p>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card padding="lg" className="text-center py-12">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">You are not currently in any queue.</p>
          {appointments.length > 0 ? (
            <div className="mt-5">
              <p className="text-xs text-slate-400 mb-3">Check in for one of your upcoming appointments:</p>
              <div className="space-y-2 max-w-sm mx-auto">
                {appointments.map((apt) => (
                  <button
                    key={apt.id}
                    onClick={() => setCheckInApt(apt.id)}
                    className={classNames(
                      'w-full text-left p-3 rounded-lg border transition-all',
                      checkInApt === apt.id
                        ? 'border-teal-400 bg-teal-50'
                        : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{apt.doctor_name}</p>
                        <p className="text-xs text-slate-500">{apt.department} • {relativeDate(apt.appointment_date)} at {apt.appointment_time}</p>
                        {apt.reason && apt.reason.startsWith('Referred by') && (
                          <p className="text-xs text-amber-600 mt-0.5 font-medium">Referred appointment</p>
                        )}
                      </div>
                      <CheckCircle2 className={classNames('w-5 h-5', checkInApt === apt.id ? 'text-teal-600' : 'text-slate-300')} />
                    </div>
                  </button>
                ))}
              </div>
              {checkInApt && (
                <Button className="mt-4" onClick={handleCheckIn} disabled={submitting}>
                  {submitting ? 'Checking in...' : 'Confirm Check-In'}
                </Button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">Book an appointment first to join the queue.</p>
          )}
        </Card>
      )}

      {/* Queue History */}
      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Queue History</h2>
        {history.length === 0 ? (
          <Card padding="md" className="text-center py-8">
            <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-400">No queue history yet.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {history.slice(0, 10).map((entry) => (
              <Card key={entry.id} padding="sm">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={classNames(
                      'flex items-center justify-center w-10 h-10 rounded-lg flex-shrink-0',
                      entry.is_transfer ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-600',
                    )}>
                      {entry.is_transfer ? <AlertCircle className="w-4 h-4" /> : <Ticket className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{entry.doctor_name}</p>
                      <p className="text-xs text-slate-500">
                        {entry.department} • {relativeDate(entry.checked_in_at)}
                        {entry.is_transfer && ' • Referred'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs font-mono text-slate-600">{entry.token_number}</span>
                    <Badge variant={queueStatusStyles[entry.status]?.variant || 'neutral'}>
                      {queueStatusStyles[entry.status]?.label || entry.status}
                    </Badge>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
