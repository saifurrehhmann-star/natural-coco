import { useEffect, useState } from 'react';
import {
  X,
  Leaf,
  ShieldCheck,
  User,
  Lock,
  Mail,
  Phone,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  LogOut,
  KeyRound,
  ArrowLeft,
  AlertCircle,
  MapPin,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import type { Customer } from '@/types';
import { loginAdmin, loginCustomer, registerCustomer, requestPasswordResetOtp, verifyOtpAndResetPassword } from '@/api';
import { DELIVERY_CITIES } from '@/data';

interface Props {
  open: boolean;
  onClose: () => void;
  isAdminLoggedIn: boolean;
  onAdminLogin: (token: string) => void;
  onLogout: () => void;
  customerUser?: Customer | null;
  onCustomerLogin?: (cust: Customer, token?: string) => void;
  onCustomerLogout?: () => void;
}

type AuthTab = 'customer' | 'admin';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digitsOf = (value: string) => value.replace(/\D/g, '');
const isValidEmail = (value: string) => EMAIL_PATTERN.test(value.trim());
const isValidPhone = (value: string) => {
  const digits = digitsOf(value);
  return digits.length >= 10 && digits.length <= 15;
};
type ForgotStep = 'none' | 'request_otp' | 'verify_otp' | 'success';

export function AuthModal({
  open,
  onClose,
  isAdminLoggedIn,
  onAdminLogin,
  onLogout,
  customerUser,
  onCustomerLogin,
  onCustomerLogout,
}: Props) {
  const [activeTab, setActiveTab] = useState<AuthTab>('customer');

  // Admin login fields
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Customer Sign In fields
  const [customerMode, setCustomerMode] = useState<'signin' | 'signup'>('signin');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  // Customer Sign Up fields
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [signUpCity, setSignUpCity] = useState('Karachi');
  const [signUpAddress, setSignUpAddress] = useState('');

  // Forgot Password state
  const [forgotStep, setForgotStep] = useState<ForgotStep>('none');
  const [forgotEmail, setForgotEmail] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Status & feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Every time the modal opens, start with empty fields: nothing typed earlier
  // (or left over from a previous admin/customer session) is shown again.
  useEffect(() => {
    if (!open) return;
    setActiveTab('customer');
    setAdminUsername('');
    setAdminPassword('');
    setShowAdminPassword(false);
    setCustomerMode('signin');
    setSignInEmail('');
    setSignInPassword('');
    setShowSignInPassword(false);
    setSignUpName('');
    setSignUpEmail('');
    setSignUpPhone('');
    setSignUpPassword('');
    setShowSignUpPassword(false);
    setSignUpCity('Karachi');
    setSignUpAddress('');
    setForgotStep('none');
    setForgotEmail('');
    setEnteredOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setLoading(false);
    setError(null);
    setSuccessMsg(null);
  }, [open]);

  if (!open) return null;

  // Handle Admin Sign In
  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const login = adminUsername.trim();
    if (!login) {
      setError('Please enter your admin email address.');
      return;
    }
    if (login.toLowerCase() !== 'admin' && !isValidEmail(login)) {
      setError('Please enter a valid admin email address (for example: name@example.com).');
      return;
    }
    if (!adminPassword) {
      setError('Please enter your admin password.');
      return;
    }
    setLoading(true);
    const result = await loginAdmin(login, adminPassword);
    setLoading(false);
    if (result.success && result.token) {
      onAdminLogin(result.token);
      onClose();
    } else {
      setError(result.error || 'Email or password is incorrect.');
    }
  };

  // Handle Customer Sign In (Email or Mobile & Password)
  const handleCustomerSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const identifier = signInEmail.trim();
    if (!identifier) {
      setError('Please enter your email address or mobile number.');
      return;
    }
    if (identifier.includes('@') ? !isValidEmail(identifier) : !isValidPhone(identifier)) {
      setError(
        identifier.includes('@')
          ? 'This email address does not look right. Please check it (for example: name@example.com).'
          : 'Please enter a valid email address, or a mobile number such as 03001234567.'
      );
      return;
    }
    if (!signInPassword.trim()) {
      setError('Please enter your password.');
      return;
    }
    setLoading(true);

    const res = await loginCustomer(identifier, signInPassword.trim());
    setLoading(false);

    if (res.success && res.customer) {
      if (onCustomerLogin) onCustomerLogin(res.customer, res.token);
      setSuccessMsg(`Welcome back, ${res.customer.name}!`);
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 900);
    } else {
      setError(res.error || 'Invalid credentials. Please verify your email/mobile and password.');
    }
  };

  // Handle Customer Account Creation
  const handleCustomerSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (signUpName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!signUpEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!isValidEmail(signUpEmail)) {
      setError('This email address does not look right. Please check it (for example: name@example.com).');
      return;
    }
    if (!signUpPhone.trim()) {
      setError('Please enter your mobile number.');
      return;
    }
    if (!isValidPhone(signUpPhone)) {
      setError('Please enter a valid mobile number, for example 03001234567.');
      return;
    }
    if (!signUpPassword.trim()) {
      setError('Please create a password.');
      return;
    }
    if (signUpPassword.trim().length < 6) {
      setError('Your password is too short. Please use at least 6 characters.');
      return;
    }
    setLoading(true);

    try {
      const { customer: created, token } = await registerCustomer({
        name: signUpName.trim(),
        email: signUpEmail.trim().toLowerCase(),
        phone: signUpPhone.trim(),
        password: signUpPassword.trim(),
        city: signUpCity,
        address: signUpAddress.trim(),
      });

      setLoading(false);
      if (onCustomerLogin) onCustomerLogin(created, token);
      setSignInEmail(created.email);
      setSignInPassword('');
      setSuccessMsg(`Account created successfully! Welcome, ${created.name}`);
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 1000);
    } catch (err: unknown) {
      setLoading(false);
      setError((err as Error)?.message || 'Failed to create account.');
    }
  };

  // Handle Request OTP (Dispatched to Email - NO page display)
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!forgotEmail.trim()) {
      setError('Please enter the email address of your account.');
      return;
    }
    if (!isValidEmail(forgotEmail)) {
      setError('This email address does not look right. Please check it (for example: name@example.com).');
      return;
    }
    setLoading(true);

    const targetRole = activeTab === 'admin' ? 'admin' : 'customer';
    const res = await requestPasswordResetOtp(forgotEmail.trim(), targetRole);
    setLoading(false);

    if (res.success) {
      setForgotStep('verify_otp');
      setSuccessMsg(res.message || `Verification code sent to ${forgotEmail}`);
    } else {
      setError(res.error || res.message || 'No account found with this email.');
    }
  };

  // Handle Verify OTP and Reset Password
  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!enteredOtp.trim()) {
      setError('Please enter the 6-digit code we sent to your email.');
      return;
    }
    if (!/^\d{6}$/.test(enteredOtp.trim())) {
      setError('The verification code must be exactly 6 digits (numbers only).');
      return;
    }
    const minLength = activeTab === 'admin' ? 14 : 6;
    if (!newPassword.trim()) {
      setError('Please enter a new password.');
      return;
    }
    if (newPassword.trim().length < minLength) {
      setError(`Your new password is too short. Please use at least ${minLength} characters.`);
      return;
    }
    if (!confirmPassword) {
      setError('Please type your new password again to confirm it.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match. Please type the same password in both fields.');
      return;
    }

    setLoading(true);
    const targetRole = activeTab === 'admin' ? 'admin' : 'customer';
    const res = await verifyOtpAndResetPassword(forgotEmail.trim(), enteredOtp.trim(), newPassword.trim(), targetRole);
    setLoading(false);

    if (res.success) {
      setForgotStep('success');
      setSuccessMsg(res.message);
    } else {
      setError(res.error || res.message || 'Invalid or expired OTP code.');
    }
  };

  const resetForgotFlow = () => {
    setForgotStep('none');
    setForgotEmail('');
    setEnteredOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccessMsg(null);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 overflow-hidden">
      <div
        className="absolute inset-0 bg-palm-950/60 backdrop-blur-sm touch-none animate-fadeIn"
        onClick={onClose}
      />
      <div className="relative flex flex-col w-full sm:max-w-md max-h-[92dvh] overflow-hidden rounded-t-3xl sm:rounded-4xl bg-cream-50 border border-palm-200/90 shadow-lift animate-sheetUp sm:animate-popIn">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-3.5 top-3.5 sm:right-4 sm:top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-palm-700 shadow-soft hover:bg-palm-50 active:scale-95 transition cursor-pointer"
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {/* Top Header Card */}
        <div className="shrink-0 bg-gradient-to-br from-palm-800 to-palm-900 p-4 sm:p-6 text-center text-cream-50">
          <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-white/10 text-white backdrop-blur shadow-soft ring-2 ring-white/20">
            <Leaf size={26} className="text-cream-300" />
          </div>
          <h2 className="mt-2.5 sm:mt-3 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Natura <span className="text-cream-300">Coco</span>
          </h2>
          <p className="mt-1 text-xs text-cream-200/90 font-medium">
            Natural Coconut Delivery across Karachi
          </p>
        </div>

        {/* Main Body */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll no-scrollbar p-4 sm:p-6 pb-safe">
          {/* FORGOT PASSWORD SUB-FLOW */}
          {forgotStep !== 'none' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-palm-200/80 pb-3">
                <button
                  type="button"
                  onClick={resetForgotFlow}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 transition cursor-pointer"
                  title="Back to Sign In"
                >
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h3 className="font-display text-base font-extrabold text-palm-900">
                    {forgotStep === 'success' ? 'Password Reset Complete' : 'Forgot Password'}
                  </h3>
                  <p className="text-[11px] text-palm-500">
                    {activeTab === 'admin' ? 'Admin Recovery' : 'Customer Account Recovery'}
                  </p>
                </div>
              </div>

              {/* Alerts */}
              {error && (
                <div className="rounded-2xl bg-coral-50 border border-coral-200 p-3 text-xs font-semibold text-coral-700 flex items-center gap-2 animate-fadeIn">
                  <AlertCircle size={16} className="text-coral-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800 flex items-center gap-2 animate-fadeIn">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Email Dispatch Notice (NO OTP on-screen) */}
              {forgotStep === 'verify_otp' && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 shadow-soft animate-fadeIn">
                  <p className="font-bold mb-1 flex items-center gap-1.5 text-emerald-800">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    Verification Code Sent via Email
                  </p>
                  <p className="text-[11px] text-emerald-700 leading-relaxed">
                    A 6-digit confirmation code has been dispatched to <strong>{forgotEmail}</strong>. Please check your inbox and spam folder, then enter the code below to reset your password.
                  </p>
                </div>
              )}

              {/* Step 1: Request OTP */}
              {forgotStep === 'request_otp' && (
                <form onSubmit={handleRequestOtp} autoComplete="off" noValidate className="space-y-4">
                  <p className="text-xs text-palm-600 leading-relaxed">
                    Enter your registered email address. We will generate and send a 6-digit OTP confirmation code to reset your password.
                  </p>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                      Registered Email Address *
                    </label>
                    <div className="relative">
                      <Mail size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                      <input
                        type="email"
                        required
                        autoComplete="off"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="Enter your email address"
                        className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary w-full py-3 text-xs font-bold shadow-soft flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{loading ? 'Sending Code...' : 'Send OTP Verification Code'}</span>
                    <ArrowRight size={15} />
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={resetForgotFlow}
                      className="text-xs font-bold text-palm-600 hover:text-palm-900 cursor-pointer"
                    >
                      ← Return to Sign In
                    </button>
                  </div>
                </form>
              )}

              {/* Step 2: Enter OTP & New Password */}
              {forgotStep === 'verify_otp' && (
                <form onSubmit={handleVerifyOtpAndReset} autoComplete="off" noValidate className="space-y-3.5">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                      Enter 6-Digit OTP Code *
                    </label>
                    <div className="relative">
                      <KeyRound size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                      <input
                        type="text"
                        required
                        maxLength={6}
                        autoComplete="one-time-code"
                        value={enteredOtp}
                        inputMode="numeric"
                        onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit code"
                        className="checkout-input pl-10 text-base sm:text-xs py-2.5 font-mono font-bold tracking-widest text-center"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                      New Password *
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={activeTab === 'admin' ? 'At least 14 characters' : 'At least 6 characters'}
                        className="checkout-input pl-10 pr-10 text-base sm:text-xs py-2.5"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3.5 top-3 text-palm-400 hover:text-palm-700 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                      Confirm New Password *
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-type new password"
                        className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary w-full py-3 text-xs font-bold shadow-soft flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{loading ? 'Verifying...' : 'Confirm & Reset Password'}</span>
                    <CheckCircle2 size={16} />
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => setForgotStep('request_otp')}
                      className="text-xs font-bold text-palm-600 hover:text-palm-900 cursor-pointer"
                    >
                      Didn&apos;t get code? Request Again
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: Success Screen */}
              {forgotStep === 'success' && (
                <div className="text-center py-4 space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 size={32} />
                  </div>
                  <div>
                    <h4 className="font-display text-base font-extrabold text-palm-900">
                      Password Successfully Updated!
                    </h4>
                    <p className="mt-1 text-xs text-palm-600">
                      Your credentials have been securely updated. You can now log into your account using your new password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetForgotFlow}
                    className="btn-primary w-full py-3 text-xs font-bold cursor-pointer"
                  >
                    Proceed to Sign In
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* If already signed in as Admin */}
              {isAdminLoggedIn && activeTab === 'admin' ? (
                <div className="text-center py-4 space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-palm-100 text-palm-800">
                    <ShieldCheck size={32} className="text-palm-700" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-palm-900">
                      Signed in as Store Admin
                    </h3>
                    <p className="mt-1 text-xs text-palm-600">
                      You have manager permissions to update products, categories, customers, banners, and orders.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="btn-primary py-3 text-xs font-bold w-full cursor-pointer"
                    >
                      Continue to Admin Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      className="btn-ghost py-2.5 text-xs font-bold text-coral-600 hover:text-coral-700 w-full flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogOut size={15} /> Sign Out of Admin
                    </button>
                  </div>
                </div>
              ) : customerUser && activeTab === 'customer' ? (
                /* If already signed in as Customer */
                <div className="text-center py-4 space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-palm-100 text-palm-800">
                    <User size={30} className="text-palm-700" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-palm-900">
                      Signed in as {customerUser.name}
                    </h3>
                    <p className="mt-1 text-xs text-palm-600">
                      {customerUser.email} · {customerUser.phone}
                    </p>
                    {customerUser.city && (
                      <p className="text-[11px] text-palm-500 mt-0.5">{customerUser.city}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="btn-primary py-3 text-xs font-bold w-full cursor-pointer"
                    >
                      Continue Shopping
                    </button>
                    {onCustomerLogout && (
                      <button
                        type="button"
                        onClick={() => {
                          onCustomerLogout();
                          onClose();
                        }}
                        className="btn-ghost py-2.5 text-xs font-bold text-coral-600 hover:text-coral-700 w-full flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogOut size={15} /> Sign Out of Account
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Top Switcher: Customer vs Admin */}
                  <div className="flex rounded-2xl bg-palm-100/70 p-1 border border-palm-200/80 mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('customer');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer',
                        activeTab === 'customer'
                          ? 'bg-palm-800 text-cream-50 shadow-soft'
                          : 'text-palm-700 hover:text-palm-950'
                      )}
                    >
                      <User size={15} />
                      <span>Customer Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('admin');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer',
                        activeTab === 'admin'
                          ? 'bg-palm-800 text-cream-50 shadow-soft'
                          : 'text-palm-700 hover:text-palm-950'
                      )}
                    >
                      <ShieldCheck size={15} />
                      <span>Admin Login</span>
                    </button>
                  </div>

                  {/* Feedback Message Banners */}
                  {error && (
                    <div className="rounded-2xl bg-coral-50 border border-coral-200 p-2.5 text-xs font-semibold text-coral-700 mb-3 flex items-center gap-2">
                      <AlertCircle size={15} className="text-coral-600 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-semibold text-emerald-800 mb-3 flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  {/* ========================================= */}
                  {/* TAB 1: CUSTOMER ACCOUNT (EMAIL & PASSWORD) */}
                  {/* ========================================= */}
                  {activeTab === 'customer' && (
                    <div className="space-y-4">
                      {/* Sign In vs Create Account Toggle */}
                      <div className="flex justify-center gap-4 border-b border-palm-100 pb-2 mb-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerMode('signin');
                            setError(null);
                          }}
                          className={cn(
                            'text-xs font-bold pb-1 transition cursor-pointer',
                            customerMode === 'signin'
                              ? 'border-b-2 border-coral-500 text-palm-900 font-extrabold'
                              : 'text-palm-400 hover:text-palm-700'
                          )}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerMode('signup');
                            setError(null);
                          }}
                          className={cn(
                            'text-xs font-bold pb-1 transition cursor-pointer',
                            customerMode === 'signup'
                              ? 'border-b-2 border-coral-500 text-palm-900 font-extrabold'
                              : 'text-palm-400 hover:text-palm-700'
                          )}
                        >
                          Create Account
                        </button>
                      </div>

                      {/* Customer Sign In Form: ONLY EMAIL AND PASSWORD */}
                      {customerMode === 'signin' && (
                        <form onSubmit={handleCustomerSignIn} autoComplete="off" noValidate className="space-y-3.5">
                          <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                              Email Address or Mobile *
                            </label>
                            <div className="relative">
                              <Mail size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                              <input
                                type="text"
                                required
                                autoComplete="off"
                                value={signInEmail}
                                onChange={(e) => setSignInEmail(e.target.value)}
                                placeholder="Enter your email or phone number"
                                className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-xs font-bold uppercase tracking-wider text-palm-700">
                                Password *
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setForgotEmail(signInEmail.includes('@') ? signInEmail.trim() : '');
                                  setForgotStep('request_otp');
                                }}
                                className="text-[11px] font-bold text-coral-600 hover:text-coral-700 cursor-pointer"
                              >
                                Forgot Password?
                              </button>
                            </div>
                            <div className="relative">
                              <Lock size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                              <input
                                type={showSignInPassword ? 'text' : 'password'}
                                required
                                autoComplete="new-password"
                                value={signInPassword}
                                onChange={(e) => setSignInPassword(e.target.value)}
                                placeholder="Enter your password"
                                className="checkout-input pl-10 pr-10 text-base sm:text-xs py-2.5"
                              />
                              <button
                                type="button"
                                onClick={() => setShowSignInPassword(!showSignInPassword)}
                                className="absolute right-3.5 top-3 text-palm-400 hover:text-palm-700 cursor-pointer"
                              >
                                {showSignInPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary w-full py-3 text-xs font-bold shadow-soft flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <span>{loading ? 'Signing In...' : 'Sign In to My Account'}</span>
                            <ArrowRight size={15} />
                          </button>
                        </form>
                      )}

                      {/* Customer Create Account Form */}
                      {customerMode === 'signup' && (
                        <form onSubmit={handleCustomerSignUp} autoComplete="off" noValidate className="space-y-3">
                          <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                              Full Name *
                            </label>
                            <div className="relative">
                              <User size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                              <input
                                type="text"
                                required
                                autoComplete="off"
                                value={signUpName}
                                onChange={(e) => setSignUpName(e.target.value)}
                                placeholder="Enter your full name"
                                className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                              Email Address *
                            </label>
                            <div className="relative">
                              <Mail size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                              <input
                                type="email"
                                required
                                autoComplete="off"
                                value={signUpEmail}
                                onChange={(e) => setSignUpEmail(e.target.value)}
                                placeholder="Enter your email address"
                                className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-2.5">
                            <div>
                              <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                                Mobile Number *
                              </label>
                              <div className="relative">
                                <Phone size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                                <input
                                  type="tel"
                                  required
                                  autoComplete="off"
                                  value={signUpPhone}
                                  onChange={(e) => setSignUpPhone(e.target.value)}
                                  placeholder="Enter your phone number"
                                  className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                                City *
                              </label>
                              <div className="relative">
                                <MapPin size={16} className="absolute left-3 top-3.5 sm:top-3 text-palm-400" />
                                <select
                                  value={signUpCity}
                                  onChange={(e) => setSignUpCity(e.target.value)}
                                  className="checkout-input pl-9 text-base sm:text-xs py-2.5 font-bold cursor-pointer"
                                >
                                  {DELIVERY_CITIES.map((c) => (
                                    <option key={c.id} value={c.name}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                              Delivery Address
                            </label>
                            <input
                              type="text"
                              autoComplete="off"
                              value={signUpAddress}
                              onChange={(e) => setSignUpAddress(e.target.value)}
                              placeholder="Enter your address (house, street, area)"
                              className="checkout-input text-base sm:text-xs py-2.5 sm:py-2"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                              Create Password *
                            </label>
                            <div className="relative">
                              <Lock size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                              <input
                                type={showSignUpPassword ? 'text' : 'password'}
                                required
                                autoComplete="new-password"
                                value={signUpPassword}
                                onChange={(e) => setSignUpPassword(e.target.value)}
                                placeholder="Min. 6 characters"
                                className="checkout-input pl-10 pr-10 text-base sm:text-xs py-2.5"
                              />
                              <button
                                type="button"
                                onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                                className="absolute right-3.5 top-3 text-palm-400 hover:text-palm-700 cursor-pointer"
                              >
                                {showSignUpPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary w-full py-3 text-xs font-bold shadow-soft flex items-center justify-center gap-2 cursor-pointer mt-1"
                          >
                            <span>{loading ? 'Creating Account...' : 'Create Customer Account'}</span>
                            <ArrowRight size={15} />
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* ========================================= */}
                  {/* TAB 2: ADMIN LOGIN                        */}
                  {/* ========================================= */}
                  {activeTab === 'admin' && (
                    <form onSubmit={handleAdminSubmit} autoComplete="off" noValidate className="space-y-4">
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-palm-700 block mb-1">
                          Admin Email or Username *
                        </label>
                        <div className="relative">
                          <User size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                          <input
                            type="text"
                            required
                            autoComplete="off"
                            placeholder="Enter admin email or username"
                            value={adminUsername}
                            onChange={(e) => setAdminUsername(e.target.value)}
                            className="checkout-input pl-10 text-base sm:text-xs py-2.5"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold uppercase tracking-wider text-palm-700">
                            Admin Password *
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotEmail(adminUsername.includes('@') ? adminUsername.trim() : '');
                              setForgotStep('request_otp');
                            }}
                            className="text-[11px] font-bold text-coral-600 hover:text-coral-700 cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative">
                          <Lock size={16} className="absolute left-3.5 top-3.5 text-palm-400" />
                          <input
                            type={showAdminPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            placeholder="Enter admin password"
                            className="checkout-input pl-10 pr-10 text-base sm:text-xs py-2.5"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword(!showAdminPassword)}
                            className="absolute right-3.5 top-3 text-palm-400 hover:text-palm-700 cursor-pointer"
                          >
                            {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full py-3 text-xs font-bold shadow-soft flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <span>{loading ? 'Signing In...' : 'Sign In to Admin Portal'}</span>
                        <ArrowRight size={15} />
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
