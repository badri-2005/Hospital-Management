import { useEffect, useState } from 'react';
import { ClipboardList, Search, Stethoscope, Calendar, ChevronRight, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { doctorService, type ApiError } from '@/services/doctorApi';
import { supabase } from '@/lib/supabase';
import { formatDate, formatDateLong } from '@/lib/utils';
import type { MedicalHistory } from '@/types';

export function DoctorHistoryPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [records, setRecords] = useState<MedicalHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MedicalHistory | null>(null);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: doc } = await supabase.from('doctors').select('department').eq('user_id', user.id).maybeSingle();
      if (!doc) return;

      const { data, error } = await supabase
        .from('medical_history')
        .select('*')
        .eq('department', doc.department)
        .order('visit_date', { ascending: false, nullsFirst: false });

      if (error) throw { error: 'Unable to load history.' } as ApiError;
      setRecords((data || []) as MedicalHistory[]);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load history.');
    } finally {
      setLoading(false);
    }
  };

  const filtered = records.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (r.diagnosis?.toLowerCase().includes(q)) ||
      (r.doctor_name?.toLowerCase().includes(q)) ||
      (r.treatment?.toLowerCase().includes(q))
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
        <h1 className="text-xl font-bold text-slate-900">Patient History</h1>
        <p className="text-sm text-slate-500 mt-0.5">Consultation records for patients in your department.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by diagnosis, doctor, or treatment..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
        />
      </div>

      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No history records found.</p>
        </Card>
      ) : (
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-px bg-slate-200 hidden sm:block" />
          <div className="space-y-3">
            {filtered.map((record) => (
              <div key={record.id} className="relative sm:pl-12">
                <div className="absolute left-0 top-4 w-8 h-8 rounded-full bg-blue-50 border-2 border-blue-200 flex items-center justify-center hidden sm:flex">
                  <Stethoscope className="w-4 h-4 text-blue-600" />
                </div>
                <Card padding="md" className="hover:shadow-md transition-shadow cursor-pointer">
                  <button onClick={() => setSelected(record)} className="w-full text-left">
                    <h3 className="text-sm font-semibold text-slate-900">{record.diagnosis || 'Consultation'}</h3>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Stethoscope className="w-3.5 h-3.5" />
                        {record.doctor_name || 'Unknown'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {record.visit_date ? formatDate(record.visit_date) : formatDate(record.created_at)}
                      </span>
                    </div>
                    {record.treatment && (
                      <p className="mt-1.5 text-xs text-slate-600 line-clamp-1">
                        <span className="font-medium text-slate-700">Treatment:</span> {record.treatment}
                      </p>
                    )}
                  </button>
                </Card>
              </div>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setSelected(null)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-900">Consultation Details</h2>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <Field label="Date" value={selected.visit_date ? formatDateLong(selected.visit_date) : formatDateLong(selected.created_at)} />
                <Field label="Doctor" value={selected.doctor_name || 'N/A'} />
                <Field label="Department" value={selected.department || 'N/A'} />
                <Field label="Diagnosis" value={selected.diagnosis || 'N/A'} />
                <Field label="Treatment" value={selected.treatment || 'N/A'} />
                {selected.prescription && <Field label="Prescription" value={selected.prescription} />}
                {selected.notes && <Field label="Notes" value={selected.notes} />}
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100">
                <button onClick={() => setSelected(null)} className="w-full px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50">
                  Close
                </button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-sm text-slate-900">{value}</p>
    </div>
  );
}
