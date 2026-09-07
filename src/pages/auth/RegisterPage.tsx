import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Input, Select, TextArea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { authService, type ApiError } from '@/services/api';
import { validateRegistration, getPasswordStrength } from '@/utils/validation';
import type { RegistrationData, BloodGroup } from '@/types';

const initialData: Partial<RegistrationData> = {
  full_name: '',
  email: '',
  password: '',
  confirm_password: '',
  date_of_birth: '',
  gender: undefined,
  mobile_number: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_number: '',
  blood_group: undefined,
  allergies: '',
  medical_conditions: '',
};

export function RegisterPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Partial<RegistrationData>>(initialData);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<{ patient_id: string } | null>(null);

  const update = (field: keyof RegistrationData, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    const validationErrors = validateRegistration(data);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const result = await authService.register(data as RegistrationData);
      setSuccess({ patient_id: result.patient_id });
    } catch (err) {
      const apiError = err as ApiError;
      if (apiError.fields) {
        setErrors(apiError.fields);
      }
      setGeneralError(apiError.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthLayout title="" subtitle="">
        <div className="text-center py-6 animate-scale-in">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-50 mb-5">
            <CheckCircle2 className="w-9 h-9 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Registration Successful!</h2>
          <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto">
            Your patient account has been created. Save your Patient ID for future reference.
          </p>

          <div className="mt-6 rounded-xl bg-teal-50 border-2 border-dashed border-teal-200 px-6 py-4">
            <p className="text-xs font-medium text-teal-700 uppercase tracking-wide">Your Patient ID</p>
            <p className="text-2xl font-bold text-teal-900 mt-1 font-mono">{success.patient_id}</p>
          </div>

          <div className="mt-6 space-y-3">
            <Button fullWidth size="lg" onClick={() => navigate('/login')}>
              Continue to Sign In
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const pwStrength = data.password ? getPasswordStrength(data.password) : null;

  return (
    <AuthLayout
      title="Create your patient account"
      subtitle="Fill in your details to register with CityCare Hospital."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
            Sign in
          </Link>
        </>
      }
    >
      {generalError && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 animate-fade-in">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{generalError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Personal Information */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Personal Information</h3>

          <Input
            label="Full Name"
            name="full_name"
            value={data.full_name}
            onChange={(e) => update('full_name', e.target.value)}
            error={errors.full_name}
            placeholder="John Doe"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Date of Birth"
              type="date"
              name="date_of_birth"
              value={data.date_of_birth}
              onChange={(e) => update('date_of_birth', e.target.value)}
              error={errors.date_of_birth}
              required
            />
            <Select
              label="Gender"
              name="gender"
              value={data.gender || ''}
              onChange={(e) => update('gender', e.target.value)}
              error={errors.gender}
              required
            >
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
          </div>
        </div>

        {/* Contact Information */}
        <div className="space-y-4 pt-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Contact Information</h3>

          <Input
            label="Email Address"
            type="email"
            name="email"
            value={data.email}
            onChange={(e) => update('email', e.target.value)}
            error={errors.email}
            placeholder="you@example.com"
            required
          />

          <Input
            label="Mobile Number"
            type="tel"
            name="mobile_number"
            value={data.mobile_number}
            onChange={(e) => update('mobile_number', e.target.value)}
            error={errors.mobile_number}
            placeholder="+91 98765 43210"
            required
          />

          <TextArea
            label="Address"
            name="address"
            value={data.address}
            onChange={(e) => update('address', e.target.value)}
            placeholder="House number, street, city, state, postal code"
            rows={2}
          />
        </div>

        {/* Emergency Contact */}
        <div className="space-y-4 pt-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Emergency Contact</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Emergency Contact Name"
              name="emergency_contact_name"
              value={data.emergency_contact_name}
              onChange={(e) => update('emergency_contact_name', e.target.value)}
              error={errors.emergency_contact_name}
              placeholder="Jane Doe"
              required
            />
            <Input
              label="Emergency Contact Number"
              type="tel"
              name="emergency_contact_number"
              value={data.emergency_contact_number}
              onChange={(e) => update('emergency_contact_number', e.target.value)}
              error={errors.emergency_contact_number}
              placeholder="+91 98765 12345"
              required
            />
          </div>
        </div>

        {/* Medical Information */}
        <div className="space-y-4 pt-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Medical Information</h3>

          <Select
            label="Blood Group"
            name="blood_group"
            value={data.blood_group || ''}
            onChange={(e) => update('blood_group', e.target.value as BloodGroup)}
            error={errors.blood_group}
            required
          >
            <option value="">Select blood group</option>
            {(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as BloodGroup[]).map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </Select>

          <Input
            label="Allergies"
            name="allergies"
            value={data.allergies}
            onChange={(e) => update('allergies', e.target.value)}
            placeholder="e.g., Penicillin, Dust mites (or 'None')"
            hint="List any known allergies, or enter 'None'."
          />

          <TextArea
            label="Existing Medical Conditions"
            name="medical_conditions"
            value={data.medical_conditions}
            onChange={(e) => update('medical_conditions', e.target.value)}
            placeholder="e.g., Hypertension, Asthma (or 'None')"
            rows={2}
            hint="List any existing conditions, or enter 'None'."
          />
        </div>

        {/* Password */}
        <div className="space-y-4 pt-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Security</h3>

          <div>
            <Input
              label="Password"
              type="password"
              name="password"
              value={data.password}
              onChange={(e) => update('password', e.target.value)}
              error={errors.password}
              placeholder="Create a strong password"
              hint="At least 8 characters with uppercase, lowercase, and a number."
              required
            />
            {pwStrength && data.password && (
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
            label="Confirm Password"
            type="password"
            name="confirm_password"
            value={data.confirm_password}
            onChange={(e) => update('confirm_password', e.target.value)}
            error={errors.confirm_password}
            placeholder="Re-enter your password"
            required
          />
        </div>

        <div className="pt-2">
          <Button type="submit" fullWidth size="lg" disabled={loading}>
            {loading ? 'Creating account...' : 'Register'}
            {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
