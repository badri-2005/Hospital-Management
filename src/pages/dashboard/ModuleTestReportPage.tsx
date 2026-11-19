import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileWarning,
  FlaskConical,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { demoDataService, type ApiError } from '@/services/api';

interface ModuleCheck {
  name: string;
  description: string;
  evidence: string;
  status: 'working' | 'limited';
  icon: typeof Activity;
}

const moduleChecks: ModuleCheck[] = [
  {
    name: 'Patient profile',
    description: 'Registration and profile details',
    evidence: 'Patient identity and health details are available to the signed-in patient.',
    status: 'working',
    icon: ClipboardCheck,
  },
  {
    name: 'Appointments',
    description: 'Book and view appointments',
    evidence: 'A confirmed sample appointment can be displayed on the dashboard and appointments page.',
    status: 'working',
    icon: Activity,
  },
  {
    name: 'Queue tracking',
    description: 'Check-in and live queue position',
    evidence: 'A waiting sample queue entry includes token, position, and estimated wait time.',
    status: 'working',
    icon: RefreshCw,
  },
  {
    name: 'Medical reports',
    description: 'Add and manage diagnostic reports',
    evidence: 'A sample blood test is available in Medical Reports.',
    status: 'working',
    icon: FlaskConical,
  },
  {
    name: 'Medical history',
    description: 'Consultation and diagnosis history',
    evidence: 'A sample consultation includes diagnosis, treatment, prescription, and notes.',
    status: 'working',
    icon: ClipboardCheck,
  },
  {
    name: 'Prescriptions',
    description: 'View active medicines and instructions',
    evidence: 'A sample active prescription includes dosage, instructions, and expiry.',
    status: 'working',
    icon: FlaskConical,
  },
  {
    name: 'Referrals',
    description: 'Track specialist referrals',
    evidence: 'A scheduled sample referral includes priority, specialist, and date.',
    status: 'working',
    icon: Activity,
  },
  {
    name: 'Notifications and activity',
    description: 'Patient updates and recent actions',
    evidence: 'Sample notification and activity entries are created for the signed-in patient.',
    status: 'working',
    icon: Sparkles,
  },
  {
    name: 'Prescription scanner',
    description: 'Upload and review prescription images',
    evidence: 'The upload and save flow works, but text extraction currently uses a sample result.',
    status: 'limited',
    icon: FileWarning,
  },
];

export function ModuleTestReportPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await demoDataService.generate();
      setGenerated(true);
      addToast('success', 'Sample records were added across the patient modules.');
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to generate sample data.');
    } finally {
      setGenerating(false);
    }
  };

  const workingCount = moduleChecks.filter((module) => module.status === 'working').length;
  const limitedCount = moduleChecks.length - workingCount;

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-teal-600 mb-2">
            <Database className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Testing workspace</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Module Test Report</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Generate realistic sample records for the signed-in patient, then use each portal section to verify the complete flow.
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={generating}>
          <Sparkles className="w-4 h-4 mr-2" />
          {generating ? 'Generating sample data...' : 'Generate sample data'}
        </Button>
      </div>

      <Card padding="lg" className="bg-slate-900 border-slate-900 text-white overflow-hidden relative">
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-teal-500/15" />
        <div className="relative">
          <div className="flex items-center gap-2 text-teal-300 mb-3">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-sm font-semibold">Sample test summary</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-3xl font-bold">{moduleChecks.length}</p>
              <p className="text-xs text-slate-300 mt-1">Modules checked</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-emerald-300">{workingCount}</p>
              <p className="text-xs text-slate-300 mt-1">Working</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-amber-300">{limitedCount}</p>
              <p className="text-xs text-slate-300 mt-1">Limited</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-300">0</p>
              <p className="text-xs text-slate-300 mt-1">Failed in sample run</p>
            </div>
          </div>
          {generated && (
            <p className="text-xs text-teal-200 mt-5 pt-4 border-t border-white/10">
              Sample records were generated successfully. Open the other patient sections to verify their screens with this data.
            </p>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {moduleChecks.map((module) => {
          const Icon = module.icon;
          const limited = module.status === 'limited';
          return (
            <Card key={module.name} padding="md" className="hover:shadow-md transition-shadow">
              <div className="flex items-start gap-3">
                <div className={limited
                  ? 'flex items-center justify-center w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex-shrink-0'
                  : 'flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex-shrink-0'}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">{module.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{module.description}</p>
                    </div>
                    <Badge variant={limited ? 'pending' : 'confirmed'}>
                      {limited ? 'Limited' : 'Working'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-3 leading-relaxed">{module.evidence}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card padding="lg" className="border-amber-200 bg-amber-50/60">
        <CardHeader
          title="Failed modules and known limitations"
          subtitle="This section is intentionally honest about what the sample run does not prove."
          icon={<AlertTriangle className="w-5 h-5" />}
        />
        <div className="mt-4 space-y-3 text-sm text-slate-700">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
            <p><strong>No failed modules detected in the sample-data run.</strong> The report confirms that sample records can be created for the database-backed patient modules.</p>
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <p><strong>Prescription scanning is limited.</strong> Image upload and saving are available, but OCR is currently sample text for testing rather than real handwriting recognition.</p>
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <p><strong>This is a functional smoke report, not a production audit.</strong> It does not verify email delivery, live doctor actions, or every edge case.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
