import { useEffect, useState, type FormEvent } from 'react';
import { FileText, Plus, X, Trash2, Download, Search, FileImage, FlaskConical, Stethoscope, AlertCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { reportService, type ApiError } from '@/services/api';
import { formatDate } from '@/lib/utils';
import type { MedicalReport, ReportFormData } from '@/types';

const REPORT_TYPES = [
  'Blood Test', 'Urine Test', 'X-Ray', 'MRI Scan', 'CT Scan',
  'Ultrasound', 'ECG', 'Biopsy', 'Pathology', 'Other',
];

const REPORT_TYPE_ICONS: Record<string, typeof FileText> = {
  'Blood Test': FlaskConical,
  'Urine Test': FlaskConical,
  'X-Ray': FileImage,
  'MRI Scan': FileImage,
  'CT Scan': FileImage,
  'Ultrasound': FileImage,
  'ECG': Stethoscope,
  'Biopsy': FlaskConical,
  'Pathology': FlaskConical,
  Other: FileText,
};

const emptyForm: ReportFormData = {
  report_name: '', report_type: '', description: '',
};

export function ReportsPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState<ReportFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const data = await reportService.getAll();
      setReports(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors: Record<string, string> = {};
    if (!formData.report_name.trim()) validationErrors.report_name = 'Report name is required.';
    if (!formData.report_type) validationErrors.report_type = 'Please select a report type.';
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await reportService.create(formData);
      addToast('success', 'Report added to your records.');
      setShowAdd(false);
      setFormData(emptyForm);
      setErrors({});
      fetchReports();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to add report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await reportService.delete(id);
      addToast('success', 'Report deleted.');
      setDeleteId(null);
      fetchReports();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to delete report.');
    }
  };

  const filtered = reports.filter((r) => {
    if (typeFilter !== 'all' && r.report_type !== typeFilter) return false;
    if (search && !r.report_name.toLowerCase().includes(search.toLowerCase()) && !r.report_type.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Medical Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">View and manage your lab results, scans, and diagnostic reports.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Report
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search reports..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-400"
          />
        </div>
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="sm:w-48">
          <option value="all">All Types</option>
          {REPORT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </div>

      {/* Reports list */}
      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {reports.length === 0 ? 'No medical reports uploaded yet.' : 'No reports match your search.'}
          </p>
          {reports.length === 0 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAdd(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add your first report
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((report) => {
            const Icon = REPORT_TYPE_ICONS[report.report_type] || FileText;
            return (
              <Card key={report.id} padding="md" className="hover:shadow-md transition-shadow group">
                <div className="flex items-start gap-3">
                  <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-teal-50 text-teal-600 flex-shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{report.report_name}</h3>
                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                      <Badge variant="info">{report.report_type}</Badge>
                      <span className="text-xs text-slate-400">{formatDate(report.upload_date)}</span>
                    </div>
                    {report.description && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-2">{report.description}</p>
                    )}
                    <div className="mt-3 flex items-center gap-2">
                      <Badge variant="neutral">
                        {report.uploaded_by === 'patient' ? 'Self-uploaded' : `By ${report.uploaded_by}`}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <Button variant="ghost" size="sm" disabled={!report.file_url}>
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download
                  </Button>
                  {report.uploaded_by === 'patient' && (
                    <button
                      onClick={() => setDeleteId(report.id)}
                      className="text-slate-400 hover:text-red-500 transition-colors p-1"
                      title="Delete report"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {deleteId === report.id && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <p className="text-xs text-slate-600 flex-1">Delete this report? This cannot be undone.</p>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(report.id)}>Delete</Button>
                    <Button variant="outline" size="sm" onClick={() => setDeleteId(null)}>Keep</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setShowAdd(false)}>
          <Card padding="lg" className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-900">Add Medical Report</h2>
                <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAdd} className="space-y-4">
                <Input
                  label="Report Name"
                  value={formData.report_name}
                  onChange={(e) => setFormData({ ...formData, report_name: e.target.value })}
                  error={errors.report_name}
                  placeholder="e.g., Complete Blood Count"
                  required
                />
                <Select
                  label="Report Type"
                  value={formData.report_type}
                  onChange={(e) => setFormData({ ...formData, report_type: e.target.value })}
                  error={errors.report_type}
                  required
                >
                  <option value="">Select type</option>
                  {REPORT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
                <TextArea
                  label="Description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Add notes about the report results or findings"
                />
                <div className="flex gap-3 pt-2">
                  <Button type="submit" disabled={submitting} fullWidth>
                    {submitting ? 'Adding...' : 'Add Report'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
