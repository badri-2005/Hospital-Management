import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { authService, type ApiError } from '@/services/api';
import { getPasswordStrength } from '@/utils/validation';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    if (!password || password.length < 8) {
      setFieldErrors({ password: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setFieldErrors({ password: 'Password must include uppercase, lowercase, and a number.' });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirm_password: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword(password);
      setSuccess(true);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthLayout
        title=""
        subtitle=""
        footer={
          <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
            Back to sign in
          </Link>
        }
      >
        <div className="text-center py-4 animate-scale-in">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Password Reset</h2>
          <p className="text-sm text-slate-600 mt-2">
            Your password has been successfully updated. You can now sign in with your new password.
          </p>
          <div className="mt-6">
            <Button fullWidth size="lg" onClick={() => navigate('/login')}>
              Continue to Sign In
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const pwStrength = password ? getPasswordStrength(password) : null;

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your new password below."
      footer={
        <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
          Back to sign in
        </Link>
      }
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 animate-fade-in">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            label="New Password"
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            placeholder="Create a strong password"
            hint="At least 8 characters with uppercase, lowercase, and a number."
            required
          />
          {pwStrength && password && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${pwStrength.color}`}
                  style={{ width: `${(pwStrength.score / 6) * 100}%` }}
                />
              </div>
              <span className="text-xs font-medium text-slate-600 w-12 text-right">{pwStrength.label}</span>
            </div>
          )}
        </div>

        <Input
          label="Confirm New Password"
          type="password"
          name="confirm_password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirm_password}
          placeholder="Re-enter your new password"
          required
        />

        <Button type="submit" fullWidth size="lg" disabled={loading}>
          {loading ? 'Resetting...' : 'Reset Password'}
          {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
        </Button>
      </form>
    </AuthLayout>
  );
}
