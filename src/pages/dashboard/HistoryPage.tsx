import { useEffect, useState } from 'react';
import { ClipboardList, Stethoscope, Calendar, Activity, Search, FileText, ChevronRight, X } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { historyService, type ApiError } from '@/services/api';
import { formatDate, formatDateLong, classNames } from '@/lib/utils';
import type { MedicalHistory } from '@/types';

export function HistoryPage() {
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
      const data = await historyService.getAll();
      setRecords(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load medical history.');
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
      (r.department?.toLowerCase().includes(q)) ||
      (r.treatment?.toLowerCase().includes(q))
    );
  });

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div>
        <h1 className="text-xl font-bold text-slate-900">Medical History</h1>
        <p className="text-sm text-slate-500 mt-0.5">Your complete consultation history, diagnoses, and treatments.</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by diagnosis, doctor, or department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-400"
        />
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {records.length === 0 ? 'No medical history records yet.' : 'No records match your search.'}
          </p>
          {records.length === 0 && (
            <p className="text-xs text-slate-400 mt-2">Your consultation records will appear here after your visits.</p>
          )}
        </Card>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-px bg-slate-200 hidden sm:block" />

          <div className="space-y-3">
            {filtered.map((record) => (
              <div key={record.id} className="relative sm:pl-12">
                {/* Timeline dot */}
                <div className="absolute left-0 top-4 w-8 h-8 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center hidden sm:flex">
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                </div>

                <Card padding="md" className="hover:shadow-md transition-shadow cursor-pointer" >
                  <button onClick={() => setSelected(record)} className="w-full text-left">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {record.diagnosis || 'Consultation'}
                        </h3>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Stethoscope className="w-3.5 h-3.5" />
                            {record.doctor_name || 'Unknown doctor'}
                          </span>
                          {record.department && (
                            <span className="flex items-center gap-1">
                              <Activity className="w-3.5 h-3.5" />
                              {record.department}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {record.visit_date ? formatDate(record.visit_date) : formatDate(record.created_at)}
                          </span>
                        </div>
                        {record.treatment && (
                          <p className="mt-2 text-xs text-slate-600 line-clamp-1">
                            <span className="font-medium text-slate-700">Treatment:</span> {record.treatment}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0 mt-1" />
                    </div>
                  </button>
                </Card>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setSelected(null)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-600">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">Consultation Details</h2>
                </div>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <DetailField label="Date" value={selected.visit_date ? formatDateLong(selected.visit_date) : formatDateLong(selected.created_at)} />
                <DetailField label="Doctor" value={selected.doctor_name || 'N/A'} />
                <DetailField label="Department" value={selected.department || 'N/A'} />
                <DetailField label="Diagnosis" value={selected.diagnosis || 'N/A'} />
                <DetailField label="Treatment" value={selected.treatment || 'N/A'} />
                {selected.prescription && <DetailField label="Prescription" value={selected.prescription} />}
                {selected.notes && <DetailField label="Notes" value={selected.notes} />}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                <Button variant="outline" fullWidth onClick={() => setSelected(null)}>Close</Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-sm text-slate-900">{value}</p>
    </div>
  );
}
