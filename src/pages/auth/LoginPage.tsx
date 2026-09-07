import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle, User, Stethoscope, Shield } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { authService, type ApiError } from '@/services/api';
import { validateLogin } from '@/utils/validation';
import { classNames } from '@/lib/utils';
import type { UserRole } from '@/types';

const roles: { key: UserRole; label: string; icon: typeof User; color: string }[] = [
  { key: 'patient', label: 'Patient', icon: User, color: 'teal' },
  { key: 'doctor', label: 'Doctor', icon: Stethoscope, color: 'blue' },
  { key: 'admin', label: 'Admin', icon: Shield, color: 'slate' },
];

const roleConfig: Record<UserRole, { home: string; subtitle: string }> = {
  patient: { home: '/patient/dashboard', subtitle: 'Sign in to access your patient dashboard.' },
  doctor: { home: '/doctor/dashboard', subtitle: 'Sign in to manage your patients and appointments.' },
  admin: { home: '/admin/dashboard', subtitle: 'Sign in to manage doctors and hospital operations.' },
};

export function LoginPage() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<UserRole>('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    const validationErrors = validateLogin(email, password);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const result = await authService.login(email, password);
      const role = (result.user?.app_metadata?.role as UserRole) || 'patient';

      if (role !== selectedRole) {
        setGeneralError(`This account is registered as a ${role}, not a ${selectedRole}. Please select the correct role.`);
        await authService.logout();
        setLoading(false);
        return;
      }

      navigate(roleConfig[role].home);
    } catch (err) {
      const apiError = err as ApiError;
      setGeneralError(apiError.error || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const subtitle = roleConfig[selectedRole].subtitle;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={subtitle}
      footer={
        selectedRole === 'patient' ? (
          <>
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold text-teal-600 hover:text-teal-700">
              Register here
            </Link>
          </>
        ) : selectedRole === 'doctor' ? (
          <span className="text-slate-500">Doctor accounts are created by the hospital admin.</span>
        ) : (
          <span className="text-slate-500">Admin access is restricted to authorized personnel.</span>
        )
      }
    >
      {/* Role selector */}
      <div className="mb-5">
        <p className="text-sm font-medium text-slate-700 mb-2.5">Sign in as</p>
        <div className="grid grid-cols-3 gap-2">
          {roles.map((r) => {
            const active = selectedRole === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  setSelectedRole(r.key);
                  setGeneralError('');
                }}
                className={classNames(
                  'flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border-2 transition-all duration-200',
                  active
                    ? r.key === 'patient'
                      ? 'border-teal-500 bg-teal-50 text-teal-700'
                      : r.key === 'doctor'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-600 bg-slate-50 text-slate-700'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                <r.icon className={classNames(
                  'w-5 h-5',
                  active
                    ? r.key === 'patient' ? 'text-teal-600'
                    : r.key === 'doctor' ? 'text-blue-600'
                    : 'text-slate-700'
                    : 'text-slate-400',
                )} />
                <span className="text-xs font-semibold">{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {generalError && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 animate-fade-in">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{generalError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <Mail className="absolute left-3.5 top-[42px] w-4 h-4 text-slate-400 pointer-events-none z-10" />
          <Input
            label="Email Address"
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder="you@example.com"
            className="pl-10"
            autoComplete="email"
          />
        </div>

        <div className="relative">
          <Lock className="absolute left-3.5 top-[42px] w-4 h-4 text-slate-400 pointer-events-none z-10" />
          <Input
            label="Password"
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            placeholder="Enter your password"
            className="pl-10"
            autoComplete="current-password"
          />
        </div>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-teal-600 hover:text-teal-700 font-medium">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" fullWidth size="lg" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
          {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
        </Button>
      </form>

      <div className="mt-6 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
        <p className="text-xs font-medium text-slate-700">Demo Accounts</p>
        <div className="mt-1.5 space-y-1 text-xs text-slate-500">
          <p><span className="font-medium text-slate-600">Patient:</span> raj@example.com / Password123</p>
          <p><span className="font-medium text-slate-600">Doctor:</span> sivakumar@citycare.com / Doctor123</p>
        </div>
      </div>
    </AuthLayout>
  );
}
