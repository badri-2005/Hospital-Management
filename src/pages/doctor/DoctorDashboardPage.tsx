import { useEffect, useState } from 'react';
import { CalendarDays, Clock, Pill, Users, CheckCircle2, AlertCircle, Activity, X } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { doctorService, type ApiError } from '@/services/doctorApi';
import { formatDate, relativeDate, classNames } from '@/lib/utils';
import type { DoctorDashboardData } from '@/types';

export function DoctorDashboardPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [data, setData] = useState<DoctorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [availUpdating, setAvailUpdating] = useState(false);

  const fetchData = async () => {
    try {
      const result = await doctorService.getDashboard();
      setData(result);
    } catch (err) {
      setError((err as ApiError).error || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleAvailability = async () => {
    if (!data) return;
    setAvailUpdating(true);
    try {
      await doctorService.updateAvailability(!data.doctor.is_available);
      setData({ ...data, doctor: { ...data.doctor, is_available: !data.doctor.is_available } });
      addToast('success', `You are now ${!data.doctor.is_available ? 'available' : 'unavailable'} for appointments.`);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to update availability.');
    } finally {
      setAvailUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white rounded-xl border border-slate-200" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />)}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mb-3" />
        <p className="text-sm text-slate-600">{error || 'Unable to load dashboard.'}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={fetchData}>Try again</Button>
      </div>
    );
  }

  const { doctor, stats, todaysAppointments, pendingAppointments, queueEntries, recentPrescriptions } = data;

  const statCards = [
    { label: "Today's Appointments", value: stats.todaysCount, icon: CalendarDays, color: 'bg-blue-50 text-blue-600' },
    { label: 'Pending Approvals', value: stats.pendingCount, icon: Clock, color: 'bg-amber-50 text-amber-600' },
    { label: 'In Queue', value: stats.queueCount, icon: Users, color: 'bg-teal-50 text-teal-600' },
    { label: 'Prescriptions', value: stats.totalPrescriptions, icon: Pill, color: 'bg-emerald-50 text-emerald-600' },
  ];

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Welcome header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl px-6 py-5 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-blue-100 text-sm">Welcome back,</p>
            <h1 className="text-2xl font-bold">{doctor.full_name}</h1>
            <p className="text-sm text-blue-100 mt-1">{doctor.specialization} • {doctor.department}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-white/15 backdrop-blur-sm rounded-lg px-4 py-2.5">
              <p className="text-xs text-blue-100">Doctor ID</p>
              <p className="text-lg font-bold font-mono">{doctor.doctor_code}</p>
            </div>
            <Button
              variant={doctor.is_available ? 'primary' : 'outline'}
              size="sm"
              onClick={toggleAvailability}
              disabled={availUpdating}
              className={doctor.is_available ? 'bg-white text-blue-700 hover:bg-blue-50' : 'bg-white/10 text-white border-white/30 hover:bg-white/20'}
            >
              <span className={classNames('w-2 h-2 rounded-full mr-2', doctor.is_available ? 'bg-emerald-500' : 'bg-slate-400')} />
              {doctor.is_available ? 'Available' : 'Unavailable'}
            </Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} padding="md">
            <div className="flex items-center gap-3">
              <div className={classNames('flex items-center justify-center w-11 h-11 rounded-lg flex-shrink-0', stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                <p className="text-xs text-slate-500">{stat.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Pending appointments + Today's schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending approvals */}
        <Card padding="md">
          <CardHeader title="Pending Appointments" icon={<Clock className="w-5 h-5" />} />
          <div className="mt-3 space-y-2">
            {pendingAppointments.length > 0 ? (
              pendingAppointments.map((apt) => (
                <div key={apt.id} className="flex items-center justify-between p-3 rounded-lg border border-amber-100 bg-amber-50/50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{apt.patients?.full_name || 'Patient'}</p>
                    <p className="text-xs text-slate-500">{apt.appointment_time} • {relativeDate(apt.appointment_date)}</p>
                    {apt.reason && <p className="text-xs text-slate-600 mt-0.5">{apt.reason}</p>}
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No pending appointments.</p>
            )}
          </div>
        </Card>

        {/* Today's schedule */}
        <Card padding="md">
          <CardHeader title="Today's Schedule" icon={<CalendarDays className="w-5 h-5" />} />
          <div className="mt-3 space-y-2">
            {todaysAppointments.length > 0 ? (
              todaysAppointments.map((apt) => (
                <div key={apt.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{apt.patients?.full_name || 'Patient'}</p>
                    <p className="text-xs text-slate-500">{apt.appointment_time} • {apt.patients?.patient_code}</p>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No appointments scheduled today.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Queue + Recent prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="md">
          <CardHeader title="Current Queue" icon={<Users className="w-5 h-5" />} />
          <div className="mt-3 space-y-2">
            {queueEntries.length > 0 ? (
              queueEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-semibold text-slate-900">{entry.token_number}</span>
                    <span className="text-xs text-slate-500">Position #{entry.position}</span>
                  </div>
                  <StatusBadge status={entry.status === 'waiting' ? 'pending' : entry.status === 'in_consultation' ? 'confirmed' : 'completed'} />
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No patients in queue.</p>
            )}
          </div>
        </Card>

        <Card padding="md">
          <CardHeader title="Recent Prescriptions" icon={<Pill className="w-5 h-5" />} />
          <div className="mt-3 space-y-2">
            {recentPrescriptions.length > 0 ? (
              recentPrescriptions.slice(0, 5).map((rx) => (
                <div key={rx.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{rx.medications}</p>
                    <p className="text-xs text-slate-500">{rx.patients?.full_name || 'Patient'} • {formatDate(rx.prescribed_date)}</p>
                  </div>
                  <span className="text-xs text-slate-400">{rx.dosage}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No recent prescriptions.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
