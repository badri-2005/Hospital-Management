import { useEffect, useState } from 'react';
import {
  CalendarDays, Users, FileText, ClipboardList,
  Clock, Stethoscope, Activity, Bell, ArrowRight,
  CheckCircle2, Circle, User,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { dashboardService, type ApiError } from '@/services/api';
import { formatDate, relativeDate, classNames } from '@/lib/utils';
import type { DashboardData } from '@/types';
import { useNavigate } from 'react-router-dom';

export function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const result = await dashboardService.getDashboard();
        setData(result);
      } catch (err) {
        const apiError = err as ApiError;
        setError(apiError.error || 'Something went wrong. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white rounded-xl border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-48 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
          <Activity className="w-6 h-6 text-red-500" />
        </div>
        <p className="text-sm text-slate-600">{error || 'Unable to load your dashboard.'}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  }

  const { patient, upcoming_appointment, queue_summary, medical_reports, medical_history, recent_activities, notifications } = data;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const activityIcons: Record<string, typeof CheckCircle2> = {
    registration: CheckCircle2,
    profile_update: User,
    appointment: CalendarDays,
    report: FileText,
    consultation: Stethoscope,
    login: Activity,
    logout: Activity,
  };

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="bg-gradient-to-r from-teal-600 to-cyan-700 rounded-xl px-6 py-5 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-teal-100 text-sm">Welcome back,</p>
            <h1 className="text-2xl font-bold">{patient.full_name}</h1>
          </div>
          <div className="bg-white/15 backdrop-blur-sm rounded-lg px-4 py-2.5 self-start">
            <p className="text-xs text-teal-100">Patient ID</p>
            <p className="text-lg font-bold font-mono">{patient.patient_code}</p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Upcoming Appointment */}
        <Card padding="md" className="hover:shadow-md transition-shadow">
          <CardHeader
            title="Upcoming Appointment"
            icon={<CalendarDays className="w-5 h-5" />}
          />
          <div className="mt-4">
            {upcoming_appointment ? (
              <div className="space-y-3">
                <div>
                  <p className="text-lg font-semibold text-slate-900">{upcoming_appointment.doctor_name}</p>
                  <p className="text-sm text-slate-500">{upcoming_appointment.department}</p>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>
                    {relativeDate(upcoming_appointment.appointment_date)} • {upcoming_appointment.appointment_time}
                  </span>
                </div>
                <div>
                  <StatusBadge status={upcoming_appointment.status} />
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <CalendarDays className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-500">No upcoming appointments</p>
              </div>
            )}
          </div>
        </Card>

        {/* Current Queue */}
        <Card padding="md" className="hover:shadow-md transition-shadow">
          <CardHeader
            title="Current Queue"
            icon={<Users className="w-5 h-5" />}
          />
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Doctor</span>
              <span className="text-sm font-medium text-slate-900">{queue_summary.doctor}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Token Number</span>
              <span className="text-sm font-mono font-semibold text-slate-900">{queue_summary.token_number}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Position</span>
              <span className="text-sm font-semibold text-teal-600">{queue_summary.position}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Est. Wait</span>
              <span className="text-sm font-medium text-slate-900">{queue_summary.estimated_wait_minutes} min</span>
            </div>
            <Button
              variant="outline"
              fullWidth
              size="sm"
              className="mt-2"
              onClick={() => navigate('/patient/queue')}
            >
              Track Queue
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        </Card>

        {/* Medical Reports */}
        <Card padding="md" className="hover:shadow-md transition-shadow">
          <CardHeader
            title="Medical Reports"
            icon={<FileText className="w-5 h-5" />}
          />
          <div className="mt-4 space-y-3">
            <div>
              <p className="text-3xl font-bold text-slate-900">{medical_reports.total}</p>
              <p className="text-sm text-slate-500">Total uploaded reports</p>
            </div>
            {medical_reports.latest ? (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500 mb-1">Most recent</p>
                <p className="text-sm font-medium text-slate-900">{medical_reports.latest.report_name}</p>
                <p className="text-xs text-slate-500">{formatDate(medical_reports.latest.upload_date)}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">No reports uploaded yet.</p>
            )}
            <Button
              variant="outline"
              fullWidth
              size="sm"
              onClick={() => navigate('/patient/reports')}
            >
              View Reports
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        </Card>

        {/* Medical History */}
        <Card padding="md" className="hover:shadow-md transition-shadow">
          <CardHeader
            title="Medical History"
            icon={<ClipboardList className="w-5 h-5" />}
          />
          <div className="mt-4 space-y-3">
            {medical_history ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Last visit</span>
                  <span className="text-sm font-medium text-slate-900">
                    {medical_history.last_visit ? formatDate(medical_history.last_visit) : 'N/A'}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm text-slate-500 flex-shrink-0">Diagnosis</span>
                  <span className="text-sm font-medium text-slate-900 text-right">
                    {medical_history.last_diagnosis || 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Doctor</span>
                  <span className="text-sm font-medium text-slate-900">
                    {medical_history.doctor_name || 'N/A'}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-400">No medical history recorded yet.</p>
            )}
            <Button
              variant="outline"
              fullWidth
              size="sm"
              onClick={() => navigate('/patient/history')}
            >
              View Medical History
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent Activity & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Activity */}
        <Card padding="md">
          <CardHeader
            title="Recent Activity"
            icon={<Activity className="w-5 h-5" />}
          />
          <div className="mt-4 space-y-1">
            {recent_activities.length > 0 ? (
              recent_activities.map((activity, index) => {
                const Icon = activityIcons[activity.activity_type] || CheckCircle2;
                return (
                  <div
                    key={activity.id}
                    className={classNames(
                      'flex items-start gap-3 py-2.5 px-2 rounded-lg hover:bg-slate-50 transition-colors',
                      index === 0 && 'bg-slate-50',
                    )}
                  >
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-teal-50 text-teal-600 flex-shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-900">{activity.description}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {relativeDate(activity.created_at)} • {activity.status}
                      </p>
                    </div>
                    {activity.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-1" />
                    ) : (
                      <Circle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-1" />
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No recent activity.</p>
            )}
          </div>
        </Card>

        {/* Notifications */}
        <Card padding="md">
          <CardHeader
            title="Notifications"
            icon={<Bell className="w-5 h-5" />}
            action={
              unreadCount > 0 && (
                <span className="text-xs font-semibold px-2 py-1 rounded-full bg-teal-100 text-teal-700">
                  {unreadCount} new
                </span>
              )
            }
          />
          <div className="mt-4 space-y-2">
            {notifications.length > 0 ? (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={classNames(
                    'flex items-start gap-3 p-3 rounded-lg border transition-colors',
                    notif.is_read
                      ? 'bg-white border-slate-100'
                      : 'bg-teal-50/50 border-teal-100',
                  )}
                >
                  <div className={classNames(
                    'flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0',
                    notif.is_read ? 'bg-slate-100 text-slate-400' : 'bg-teal-100 text-teal-600',
                  )}>
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{notif.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{notif.message}</p>
                    <p className="text-xs text-slate-400 mt-1">{relativeDate(notif.created_at)}</p>
                  </div>
                  {!notif.is_read && <div className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0 mt-1.5" />}
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No notifications.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
