import { type ReactNode } from 'react';
import { HeartPulse } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex">
      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-72 h-72 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-cyan-300 blur-3xl" />
        </div>
        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm">
              <HeartPulse className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold">CityCare Hospital</h1>
              <p className="text-sm text-teal-100">Patient Portal</p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-3xl font-bold leading-tight">
              Your health,<br />connected and cared for.
            </h2>
            <p className="text-teal-100 text-lg leading-relaxed max-w-md">
              Manage appointments, track your queue, access medical reports, and stay informed — all in one secure patient portal.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-4">
              {[
                { label: 'Appointments', desc: 'Book & track' },
                { label: 'Medical Reports', desc: 'View anytime' },
                { label: 'Queue Tracking', desc: 'Real-time wait' },
                { label: 'Prescriptions', desc: 'Digital access' },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-white/10 backdrop-blur-sm p-4">
                  <p className="font-semibold text-sm">{item.label}</p>
                  <p className="text-xs text-teal-100 mt-0.5">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-sm text-teal-200">
            Your health information is protected with hospital-grade security.
          </p>
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 sm:px-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-600 text-white">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">CityCare Hospital</h1>
              <p className="text-xs text-slate-500">Patient Portal</p>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
            <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
