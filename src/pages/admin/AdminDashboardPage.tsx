import { useEffect, useState } from 'react';
import { Users, CalendarDays, Stethoscope, Activity, Building2, TrendingUp } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { adminService, type ApiError } from '@/services/doctorApi';
import { formatDate, classNames } from '@/lib/utils';
import type { AdminDashboardData } from '@/types';
import { useNavigate } from 'react-router-dom';

export function AdminDashboardPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const result = await adminService.getDashboard();
      setData(result);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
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

  if (!data) return null;

  const { stats, doctors, departmentDistribution } = data;

  const statCards = [
    { label: 'Total Doctors', value: stats.totalDoctors, icon: Stethoscope, color: 'bg-blue-50 text-blue-600' },
    { label: 'Total Patients', value: stats.totalPatients, icon: Users, color: 'bg-teal-50 text-teal-600' },
    { label: 'Total Appointments', value: stats.totalAppointments, icon: CalendarDays, color: 'bg-amber-50 text-amber-600' },
    { label: "Today's Appointments", value: stats.todaysAppointments, icon: Activity, color: 'bg-emerald-50 text-emerald-600' },
  ];

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-xl px-6 py-5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/10 backdrop-blur-sm">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-slate-300">Hospital operations overview</p>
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

      {/* Department distribution + Recent doctors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department distribution */}
        <Card padding="md">
          <CardHeader title="Department Distribution" icon={<TrendingUp className="w-5 h-5" />} />
          <div className="mt-4 space-y-3">
            {Object.entries(departmentDistribution).length > 0 ? (
              Object.entries(departmentDistribution).map(([dept, count]) => (
                <div key={dept} className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">{dept}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-700 rounded-full"
                        style={{ width: `${Math.min((count / Math.max(...Object.values(departmentDistribution))) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-slate-900 w-6 text-right">{count}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400 py-4 text-center">No departments yet.</p>
            )}
          </div>
        </Card>

        {/* Recent doctors */}
        <Card padding="md">
          <CardHeader
            title="Doctors"
            icon={<Stethoscope className="w-5 h-5" />}
            action={
              <button
                onClick={() => navigate('/admin/doctors')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                View all
              </button>
            }
          />
          <div className="mt-3 space-y-2">
            {doctors.slice(0, 5).map((doc) => (
              <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{doc.full_name}</p>
                    <p className="text-xs text-slate-500">{doc.department}</p>
                  </div>
                </div>
                <span className={classNames(
                  'text-xs px-2 py-0.5 rounded-full',
                  doc.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                )}>
                  {doc.is_available ? 'Available' : 'Unavailable'}
                </span>
              </div>
            ))}
            {doctors.length === 0 && (
              <p className="text-sm text-slate-400 py-4 text-center">No doctors yet.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
