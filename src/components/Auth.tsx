import React, { useState, useEffect } from 'react';
import { UserProfile, Member, UserRole } from '../types';
import { Sparkles, ArrowRight, ShieldCheck, Mail, Lock, User, LogIn, ChevronLeft, Shield, UserPlus, Phone, Clock, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DEFAULT_MEMBERS } from '../utils/finance';
import { logActivity } from '../utils/security';
import { sendSmtpEmail } from '../utils/email';
import { getApiUrl } from '../utils/api';

interface AuthProps {
  onAuthSuccess: (profile: UserProfile, linkedId: string) => void;
}

export default function Auth({ onAuthSuccess }: AuthProps) {
  // Production authentication screens: 'login' | 'signup' | 'otp' | 'forgot'
  const [screen, setScreen] = useState<'login' | 'signup' | 'otp' | 'forgot'>('login');
  
  // Fields state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [name, setName] = useState('');
  
  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  
  // OTP properties
  const [enteredOtp, setEnteredOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [timer, setTimer] = useState(120);
  const [pendingUser, setPendingUser] = useState<Member | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Sourced from latest localStorage store
  const getLatestMembers = (): Member[] => {
    const storedMembersRaw = localStorage.getItem('american_system_members');
    let membersList = DEFAULT_MEMBERS;
    if (storedMembersRaw) {
      try {
        membersList = JSON.parse(storedMembersRaw);
      } catch {
        membersList = DEFAULT_MEMBERS;
      }
    }
    // Safety check: Guarantee admin@system.internal ALWAYS exists in the system
    if (!membersList.some(m => m.email.toLowerCase() === 'admin@system.internal')) {
      membersList = [DEFAULT_MEMBERS[0], ...membersList];
      localStorage.setItem('american_system_members', JSON.stringify(membersList));
    }
    return membersList;
  };

  // OTP Countdown timer hook implementation
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (screen === 'otp' && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0 && interval) {
      clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [screen, timer]);

  // General handle login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }

    setLoading(true);

    setTimeout(() => {
      const currentMembersList = getLatestMembers();
      const emailLower = email.trim().toLowerCase();
      
      // Find member matching entered email
      const member = currentMembersList.find((m) => m.email.toLowerCase() === emailLower);
      
      if (!member) {
        setError('No account matched this email address. Please register a verified account.');
        setLoading(false);
        return;
      }

      if (member.status === 'inactive') {
        setError('This account has been deactivated by the system Administrator.');
        setLoading(false);
        return;
      }

      const requiredPassword = member.password || 'default123';
      if (password !== requiredPassword) {
        setError('Incorrect password. Please verify and try again.');
        setLoading(false);
        return;
      }

      setLoading(false);
      onAuthSuccess({
        email: member.email,
        displayName: member.name,
        role: member.role,
        uid: `user_${member.id}_${Date.now()}`,
        uniqueId: member.uniqueId
      }, member.id);

      logActivity(
        member.id,
        member.name,
        `Logged in. (Role: ${member.role.toUpperCase()})`,
        'auth'
      );
    }, 1000);
  };

  // Trigger Signup Form Submit & Dispatch OTP Verification Screen
  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Please provide your name, email, password, and confirm password.');
      return;
    }

    if (password.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const currentMembersList = getLatestMembers();
    const emailLower = email.trim().toLowerCase();

    // Check if email already registered
    const emailExists = currentMembersList.some(m => m.email.toLowerCase() === emailLower);
    if (emailExists) {
      setError('This email address is already registered in the system.');
      return;
    }

    // Generate random 6-digit OTP code to mock dispatch
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(otpCode);
    setTimer(120);

    // Bootstrap user membership properties 
    const nameParts = name.trim().split(' ').filter(p => p.length > 0);
    const initials = nameParts.length > 1 
      ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
      : (nameParts[0]?.[0] || 'U').toUpperCase();

    const cleanId = nameParts[0].toLowerCase() + '_' + Math.floor(100 + Math.random() * 900);
    
    // Unique group profile representation identifier
    const prefixLetters = name.replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase() || 'USR';
    const paddedPrefix = prefixLetters.padEnd(3, 'X');
    const randomDigits = Math.floor(10000 + Math.random() * 90000).toString();
    const uniqueId = `${paddedPrefix}${randomDigits}`;

    const avatarColors = [
      'bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 
      'bg-cyan-600', 'bg-fuchsia-600', 'bg-violet-600'
    ];
    const selectedColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];

    const tempUser: Member = {
      id: cleanId,
      uniqueId,
      name: name.trim(),
      email: emailLower,
      role: 'member', // standard member initially
      status: 'active',
      joinDate: new Date().toISOString().split('T')[0],
      avatarColor: selectedColor,
      initials,
      password: password,
      phone: phoneNumber.trim() || undefined
    };

    setLoading(true);

    // Dispatch real email verification OTP via SMTP gateway
    sendSmtpEmail(
      emailLower,
      'American System Account Verification',
      `Hello ${name.trim()},\n\nWelcome to the American System Food Expense Splitter. Your account registration code (OTP) is:\n\n${otpCode}\n\nThis verification token is valid for 2 minutes. Enter this code into your app to complete your secure registration.`
    ).then((result) => {
      setLoading(false);
      setPendingUser(tempUser);
      setScreen('otp');
      
      if (result && result.success) {
        if (result.simulated) {
          setSuccess('American SMTP Gateway running in simulation fallback mode.');
        } else {
          setSuccess(`Security token dispatched successfully to ${emailLower}! Please verify your inbox.`);
        }
      } else {
        const smtpDetail = result?.error ? ` (${result.error})` : '';
        setError(`Live SMTP transmission failed${smtpDetail}. Since outbound SMTP standard ports are constrained on cloud run instances, we have securely routed the code into the workspace simulator below!`);
      }
    }).catch(err => {
      setLoading(false);
      setPendingUser(tempUser);
      setScreen('otp');
      setError(`Network error: ${err.message || String(err)}. Falling back to secure simulator mode.`);
    });
  };

  // Complete OTP code entry submit
  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!enteredOtp) {
      setError('Please provide the 6-digit verification code.');
      return;
    }

    if (enteredOtp.trim() !== generatedOtp) {
      setError('Verification code incorrect. Please fetch the current OTP verification code.');
      return;
    }

    if (!pendingUser) {
      setError('Session expired. Please register again.');
      setScreen('signup');
      return;
    }

    setLoading(true);

    // Fetch the absolute source of truth members list from the backend to prevent concurrent overwriting
    fetch(getApiUrl('/api/db'), {
      headers: { 'Accept': 'application/json' }
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Could not contact authentication database server.');
        }
        const data = await res.json();
        let serverMembers: Member[] = data.members || DEFAULT_MEMBERS;

        // Ensure system admin always persists
        if (!serverMembers.some(m => m.email.toLowerCase() === 'admin@system.internal')) {
          serverMembers = [DEFAULT_MEMBERS[0], ...serverMembers];
        }

        // Avoid adding duplicates
        const emailLower = pendingUser.email.toLowerCase();
        if (serverMembers.some(m => m.email.toLowerCase() === emailLower)) {
          throw new Error('This email address is already registered in the system.');
        }

        const updatedList = [...serverMembers, pendingUser];
        localStorage.setItem('american_system_members', JSON.stringify(updatedList));

        // Sync with backend local-db
        return fetch(getApiUrl('/api/db/update'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ members: updatedList })
        });
      })
      .then(() => {
        setLoading(false);
        setSuccess('Email address verified successfully. You can now login!');
        
        logActivity(
          pendingUser.id,
          pendingUser.name,
          `Completed Email OTP signup. Account registered successfully.`,
          'auth'
        );

        // Reset fields
        setName('');
        setPhoneNumber('');
        setEnteredOtp('');
        setGeneratedOtp('');
        setPendingUser(null);

        // Transition smoothly back to clean login page after interval
        setTimeout(() => {
          setSuccess('');
          setScreen('login');
        }, 1500);
      })
      .catch((err) => {
        setLoading(false);
        setError(err.message || 'Something went wrong during OTP confirmation. Please try again.');
      });
  };

  // Re-generate OTP 
  const handleResendOtp = () => {
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(newOtp);
    setTimer(120);
    setSuccess('A brand new verification code has been dispatched!');
    setTimeout(() => setSuccess(''), 3000);

    if (pendingUser) {
      sendSmtpEmail(
        pendingUser.email,
        'American System Account Verification (Resend)',
        `Hello ${pendingUser.name},\n\nHere is your requested account verification code (OTP):\n\n${newOtp}\n\nThis verification token is valid for 2 minutes. Enter this code into your app to complete your registration.`
      ).catch(err => console.error('Error dispatching resend verification email:', err));
    }
  };

  // Simulate password recovery on forgot password click
  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!forgotEmail) {
      setError('Please provide your registered email address.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSuccess('If this account exists, we have simulation-dispatched a reset password flow.');
      setForgotEmail('');
      setTimeout(() => {
        setSuccess('');
        setScreen('login');
      }, 3000);
    }, 1200);
  };

  return (
    <div className="flex-1 bg-slate-950 flex flex-col justify-between p-6 sm:p-8 rounded-2xl border border-white/5 shadow-2xl relative select-text">
      
      {/* Visual Identity Logo */}
      <div className="flex flex-col items-center text-center mt-4">
        <div className="relative mb-3.5">
          <div className="absolute -inset-1 rounded-2xl bg-[#10b981]/20 blur-md" />
          <div className="relative h-14 w-14 bg-slate-900 border border-white/10 rounded-2xl flex items-center justify-center">
            <span className="font-sans font-black text-xl text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-indigo-400">
              A$
            </span>
          </div>
        </div>
        
        <h1 className="text-lg font-bold tracking-tight text-white uppercase font-sans">
          AMERICAN SYSTEM
        </h1>
        <p className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold mt-1 uppercase">
          Food Expense Splitter
        </p>
      </div>

      <div className="my-6">
        
        {/* VIEW 1: SIGN IN PAGE */}
        {screen === 'login' && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div>
              <h2 className="text-sm font-extrabold text-white">Sign In</h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">Access active food splits and squads overview</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-3.5">
              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-xl font-medium leading-relaxed">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@americansystem.us"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-mono text-neutral-500 font-bold uppercase">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setScreen('forgot');
                    }}
                    className="text-[9px] font-mono text-[#10b981] hover:underline hover:text-emerald-300"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-emerald-500 hover:bg-[#10b981] disabled:bg-slate-900 disabled:text-neutral-500 text-slate-950 font-sans font-extrabold rounded-xl mt-4.5 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {loading ? 'Processing System Signature...' : 'Sign In Securely'}
                {!loading && <LogIn className="w-3.5 h-3.5" />}
              </button>
            </form>

            <div className="text-center pt-3 border-t border-white/5">
              <p className="text-[11px] text-neutral-400 font-sans">
                Don't have an operating account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setScreen('signup');
                  }}
                  className="text-[#10b981] hover:text-emerald-300 font-extrabold underline cursor-pointer"
                >
                  Create Account Here
                </button>
              </p>
            </div>
          </motion.div>
        )}

        {/* VIEW 2: SIGN UP PROFILE REGISTRATION */}
        {screen === 'signup' && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
              <h2 className="text-sm font-extrabold text-white">Create Account</h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">Register dynamically with email verify verification</p>
            </div>

            <form onSubmit={handleSignupSubmit} className="space-y-3.5">
              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-xl font-medium">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Saad Ali"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="saad@americansystem.us"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 4 characters"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Phone (optional)</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. +92 300 1234567"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-emerald-500 hover:bg-[#10b981] text-slate-950 font-sans font-extrabold rounded-xl mt-4 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                Register and Send OTP
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}

        {/* VIEW 3: GMAIL OTP SECURITY VERIFICATION */}
        {screen === 'otp' && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setScreen('signup')}
                className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back to Signup
              </button>
              <h2 className="text-sm font-extrabold text-white">Email Verification OTP</h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">Verification code dispatched to: <strong className="text-white font-sans">{email}</strong></p>
            </div>

            {/* Simulated Live Inbox Badge */}
            <div className="p-3.5 bg-indigo-950/40 border border-indigo-500/25 text-neutral-300 text-[10.5px] rounded-xl font-mono leading-relaxed relative overflow-hidden">
              <div className="absolute right-0 top-0 text-[32px] font-sans font-black text-indigo-500/10 pointer-events-none select-none">
                GMAIL
              </div>
              <p className="font-extrabold text-[#10b981] uppercase flex items-center gap-1">
                📬 Simulated Email Received:
              </p>
              <div className="mt-2 text-neutral-400 space-y-0.5">
                <p>From: <span className="text-neutral-200">verification@americansystem.us</span></p>
                <p>Subject: <span className="text-neutral-200">OTP Account Verification Verification</span></p>
                <p className="mt-2 pt-1 border-t border-white/5">
                  Your registration token is:{' '}
                  <span className="text-white bg-slate-950 px-2 py-0.5 rounded border border-white/10 text-xs font-bold tracking-widest">{generatedOtp}</span>
                </p>
              </div>
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-3.5">
              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-xl font-medium">
                  {error}
                </div>
              )}

              {success && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-xl font-medium">
                  {success}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Enter Verification Token (OTP)</label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={enteredOtp}
                    onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP code"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-center text-sm font-bold font-mono text-white tracking-widest px-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              {/* OTP countdown timer & resened triggers */}
              <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400 pt-1">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-neutral-500" />
                  Expires in: {Math.floor(timer / 60)}:{(timer % 60).toString().padStart(2, '0')}
                </span>
                
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={timer > 0}
                  className={`font-semibold cursor-pointer ${timer > 0 ? 'text-neutral-600 pointer-events-none' : 'text-[#10b981] hover:underline'}`}
                >
                  Resend Code Code
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-emerald-500 hover:bg-[#10b981] text-slate-950 font-sans font-extrabold rounded-xl mt-4 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {loading ? 'Verifying Verification Code...' : 'Submit Verification Code'}
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          </motion.div>
        )}

        {/* VIEW 4: FORGOT PASSWORD */}
        {screen === 'forgot' && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
              <h2 className="text-sm font-extrabold text-white">Reset Password</h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">Request password lookup dynamic signature link</p>
            </div>

            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-xl font-medium">
                  {error}
                </div>
              )}

              {success && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-xl font-medium">
                  {success}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase">Registred Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="e.g. saad@americansystem.us"
                    className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-[#10b981] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-emerald-500 hover:bg-[#10b981] text-slate-950 font-sans font-extrabold rounded-xl mt-4 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {loading ? 'Transmitting recovery...' : 'Request Password Link'}
              </button>
            </form>
          </motion.div>
        )}

      </div>

    </div>
  );
}
