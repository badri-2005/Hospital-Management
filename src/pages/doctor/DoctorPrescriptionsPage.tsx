import { useEffect, useState } from 'react';
import { Pill, Search, User } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { doctorService, type ApiError } from '@/services/doctorApi';
import { formatDate } from '@/lib/utils';
import { supabase } from '@/lib/supabase';
import type { Prescription } from '@/types';

export function DoctorPrescriptionsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [prescriptions, setPrescriptions] = useState<(Prescription & { patients?: { full_name: string; patient_code: string } })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const fetchPrescriptions = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw { error: 'Not authorized.' } as ApiError;
      const { data: doc } = await supabase.from('doctors').select('id').eq('user_id', user.id).maybeSingle();
      if (!doc) throw { error: 'Doctor profile not found.' } as ApiError;

      const { data, error } = await supabase
        .from('prescriptions')
        .select(`
          *,
          patients:patient_id ( full_name, patient_code )
        `)
        .eq('doctor_id', doc.id)
        .order('prescribed_date', { ascending: false });

      if (error) throw { error: 'Unable to load prescriptions.' } as ApiError;
      setPrescriptions((data || []) as any);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load prescriptions.');
    } finally {
      setLoading(false);
    }
  };

  const filtered = prescriptions.filter((rx) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      rx.medications.toLowerCase().includes(q) ||
      rx.patients?.full_name?.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-white rounded-xl border border-slate-200" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div>
        <h1 className="text-xl font-bold text-slate-900">Prescriptions</h1>
        <p className="text-sm text-slate-500 mt-0.5">All prescriptions you have issued to patients.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by medication or patient name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
        />
      </div>

      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <Pill className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No prescriptions found.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((rx) => (
            <Card key={rx.id} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex items-start gap-3">
                <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
                  <Pill className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">{rx.medications}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{rx.dosage}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {rx.patients?.full_name || 'Patient'} ({rx.patients?.patient_code})
                    </span>
                    <span>{formatDate(rx.prescribed_date)}</span>
                  </div>
                  {rx.instructions && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Instructions:</span> {rx.instructions}
                    </p>
                  )}
                </div>
                <Badge variant={rx.status === 'active' ? 'confirmed' : 'neutral'}>
                  {rx.status.charAt(0).toUpperCase() + rx.status.slice(1)}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
