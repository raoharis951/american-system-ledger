import React, { useState, useEffect } from 'react';
import { Expense, Member, SplitMode, SplitData, Group } from '../types';
import { DEFAULT_CATEGORIES } from '../utils/finance';
import { 
  PlusCircle, Calendar, Check, AlertTriangle, Scale, Percent, Clock, Tag,
  Search, Eye, EyeOff, Edit2, Save, X, Settings, Users, Activity, ListFilter, Shield, Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getAuditLogs, logActivity } from '../utils/security';

interface AddExpenseProps {
  members: Member[];
  expenses?: Expense[];
  onAddExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  currentUserLinkedId: string;
  currentUserRole?: string;
  groups?: Group[];
  onUpdateMembers?: (updatedMembers: Member[]) => void;
  onDeleteGroup?: (groupId: string) => void;
}

export default function AddExpense({
  members,
  expenses = [],
  onAddExpense,
  currentUserLinkedId,
  currentUserRole,
  groups = [],
  onUpdateMembers,
  onDeleteGroup,
}: AddExpenseProps) {
  // Only suggest active members by default for new food spending!
  const activeMembersOnly = members.filter((m) => m.status === 'active' && m.role !== 'super_admin');

  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('Lunch');
  const [payerId, setPayerId] = useState<string>(currentUserLinkedId || (activeMembersOnly[0]?.id || ''));
  const [presentMembers, setPresentMembers] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [notes, setNotes] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState<string>(
    new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })
  );

  // Custom Split Variables
  const [customType, setCustomType] = useState<'percent' | 'fixed'>('fixed');
  const [customValues, setCustomValues] = useState<Record<string, string>>({}); // memberId -> string inputs

  // Weight Split Variables
  const [weights, setWeights] = useState<Record<string, number>>({}); // memberId -> portions weights

  // Feedback statuses
  const [errorText, setErrorText] = useState<string>('');
  const [success, setSuccess] = useState<boolean>(false);

  // Synchronise state triggers when members or payer configs shift
  useEffect(() => {
    // Select active members by default
    const activeIds = activeMembersOnly.map(m => m.id);
    setPresentMembers(activeIds);

    // Bootstrap initial split states
    const initialWeights: Record<string, number> = {};
    const initialCustom: Record<string, string> = {};
    members.forEach((m) => {
      initialWeights[m.id] = 1.0;
      initialCustom[m.id] = '';
    });
    setWeights(initialWeights);
    setCustomValues(initialCustom);

    if (!payerId && activeMembersOnly.length > 0) {
      setPayerId(activeMembersOnly[0].id);
    }
  }, [members]);

  // ====================================================
  // SUPER ADMIN CORE WORKSPACE STATE MANAGERS
  // ====================================================
  const [adminSubTab, setAdminSubTab] = useState<'users' | 'search' | 'squads_audits'>('users');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  
  // Fields currently in editorial buffer
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUniqueId, setEditUniqueId] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [editRole, setEditRole] = useState<'user' | 'super_admin'>('user');

  // Track password reveal toggles
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Search parameters for filters & ledger records
  const [userQuery, setUserQuery] = useState('');
  const [ledgerQuery, setLedgerQuery] = useState('');
  const [activeLedgerDetailId, setActiveLedgerDetailId] = useState<string | null>(null);

  const startEditing = (m: Member) => {
    setEditingUserId(m.id);
    setEditName(m.name);
    setEditEmail(m.email);
    setEditUniqueId(m.uniqueId || m.id);
    setEditPassword(m.password || 'default123');
    setEditStatus(m.status);
    setEditRole(m.role || 'user');
  };

  const cancelEditing = () => {
    setEditingUserId(null);
  };

  const saveMemberChanges = (memberId: string) => {
    if (!onUpdateMembers) return;
    
    const updated = members.map((m) => {
      if (m.id === memberId) {
        return {
          ...m,
          name: editName,
          email: editEmail,
          uniqueId: editUniqueId,
          password: editPassword,
          status: editStatus,
          role: editRole,
          initials: editName 
            ? editName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) 
            : m.initials,
        };
      }
      return m;
    });

    onUpdateMembers(updated);
    setEditingUserId(null);
    logActivity(
      'security',
      'System Admin',
      `Super Admin modified account credentials for user: ${editName} (${editEmail})`,
      'security'
    );
  };

  const togglePasswordVisibility = (userId: string) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  if (currentUserRole === 'super_admin') {
    // Filter profiles listing by userQuery
    const filteredUsers = members.filter((m) => {
      const q = userQuery.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.uniqueId || m.id).toLowerCase().includes(q)
      );
    });

    // Filter profiles inside Granular Ledgers lookup
    const matchesLedgerUsers = members.filter((m) => {
      const q = ledgerQuery.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.uniqueId || m.id).toLowerCase().includes(q)
      );
    });

    return (
      <div className="flex-1 overflow-y-auto px-6 py-5 font-sans space-y-6 bg-slate-950 pb-24 text-white">
        {/* Header telemetry info banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div>
            <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              SYSTEM PORTAL OPERATIVE HUB
            </span>
            <h2 className="text-xl font-extrabold text-white tracking-tight">Super Admin System Hub</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Direct telemetry database, editable user accounts, ledger security archives, and live squad reports.
            </p>
          </div>

          {/* Quick tab controllers */}
          <div className="flex bg-slate-900 border border-white/5 p-1 rounded-xl gap-1 shrink-0">
            <button
              onClick={() => setAdminSubTab('users')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center gap-1.5 cursor-pointer ${
                adminSubTab === 'users'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Users Database
            </button>
            <button
              onClick={() => setAdminSubTab('search')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center gap-1.5 cursor-pointer ${
                adminSubTab === 'search'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              Ledger records search
            </button>
            <button
              onClick={() => setAdminSubTab('squads_audits')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center gap-1.5 cursor-pointer ${
                adminSubTab === 'squads_audits'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Squads & Audits
            </button>
          </div>
        </div>

        {/* TOP STATUS CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 bg-slate-900 border border-white/5 rounded-2xl">
            <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">REGISTERED PROFILES</span>
            <span className="text-2xl font-black text-white mt-1 block">{members.length}</span>
            <p className="text-[10px] text-neutral-400 mt-1">Direct system signups.</p>
          </div>

          <div className="p-4 bg-slate-900 border border-white/5 rounded-2xl">
            <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">GROUPS CREATED</span>
            <span className="text-2xl font-black text-emerald-400 mt-1 block">{groups?.length || 0}</span>
            <p className="text-[10px] text-neutral-400 mt-1">Squad collectives recorded.</p>
          </div>

          <div className="p-4 bg-slate-900 border border-white/5 rounded-2xl">
            <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">LEDGER SPLIT ITEMS</span>
            <span className="text-2xl font-black text-rose-400 mt-1 block">{expenses?.length || 0}</span>
            <p className="text-[10px] text-neutral-400 mt-1">Total dinner lunch receipts.</p>
          </div>

          <div className="p-4 bg-slate-900 border border-emerald-500/10 rounded-2xl">
            <span className="text-[9px] font-mono font-bold text-emerald-400 uppercase tracking-widest block">TELEMETRY ACCESS</span>
            <span className="text-xs font-bold text-emerald-400 mt-2 block flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SECURE ADMIN CONSOLE
            </span>
            <p className="text-[10px] text-neutral-500 mt-1">Verified with digital OTP signature.</p>
          </div>
        </div>

        {/* WORKSPACE CONTENT AREA SWITCH/TAB PANEL */}
        <div className="space-y-6">

          {/* TAB 1: USER DATA DIRECTORY (EDITABLE COLUMNS) */}
          {adminSubTab === 'users' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="bg-slate-900 border border-white/5 rounded-3xl p-5.5 space-y-4.5">
                
                {/* Search Bar header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">👤 Users Profiles & Credentials Directory</h3>
                    <p className="text-[11px] text-neutral-400 leading-relaxed mt-0.5">
                      Inline editor. Modify User Name, custom signup Special ID, email addresses, and toggle-view passwords.
                    </p>
                  </div>

                  <div className="relative max-w-xs w-full">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="text"
                      placeholder="Search users username, ID, email..."
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-1.5 bg-slate-950 border border-white/5 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/55 transition-colors font-sans"
                    />
                  </div>
                </div>

                {/* Users List table database */}
                <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
                  {filteredUsers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500 font-mono italic">No registered credentials matched search Query.</div>
                  ) : (
                    filteredUsers.map((m) => {
                      const isEditing = editingUserId === m.id;
                      const plainPasswordRevealed = visiblePasswords[m.id] || false;

                      return (
                        <div 
                          key={m.id} 
                          className={`p-4 bg-slate-950 border rounded-2xl transition-all ${
                            isEditing 
                              ? 'border-emerald-500 bg-slate-950/80 shadow-[0_0_15px_rgba(16,185,129,0.06)]' 
                              : 'border-white/5 hover:border-white/10'
                          }`}
                        >
                          {isEditing ? (
                            // EDITING MODE
                            <div className="space-y-4 font-sans">
                              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                                <span className="text-[10px] uppercase font-mono tracking-wider text-emerald-400 font-bold">
                                  ✏️ Change Account Credentials for: {m.email}
                                </span>
                                <div className="flex gap-1.5">
                                  <button
                                    onClick={() => saveMemberChanges(m.id)}
                                    className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-[10px] uppercase rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    Save
                                  </button>
                                  <button
                                    onClick={cancelEditing}
                                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-neutral-300 font-bold text-[10px] uppercase rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    Cancel
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1">User Name (Editable)</label>
                                  <input
                                    type="text"
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1">Special SignUp ID (Editable)</label>
                                  <input
                                    type="text"
                                    value={editUniqueId}
                                    onChange={(e) => setEditUniqueId(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500 font-mono"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1">Login Password (Editable)</label>
                                  <div className="relative">
                                    <input
                                      type={plainPasswordRevealed ? "text" : "password"}
                                      value={editPassword}
                                      onChange={(e) => setEditPassword(e.target.value)}
                                      className="w-full bg-slate-900 border border-white/10 rounded-xl pl-3 pr-9 py-1.5 text-white focus:outline-none focus:border-emerald-500 font-mono"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => togglePasswordVisibility(m.id)}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                                    >
                                      {plainPasswordRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1">Status (Editable)</label>
                                  <select
                                    value={editStatus}
                                    onChange={(e) => setEditStatus(e.target.value as 'active' | 'inactive')}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500"
                                  >
                                    <option value="active">Active (Present eat portions)</option>
                                    <option value="inactive">Inactive (Suspended split portions)</option>
                                  </select>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1 font-sans">Email Address (Editable)</label>
                                  <input
                                    type="email"
                                    value={editEmail}
                                    onChange={(e) => setEditEmail(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500 font-mono"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block px-1">Roster Role Mapping</label>
                                  <select
                                    value={editRole}
                                    onChange={(e) => setEditRole(e.target.value as 'user' | 'super_admin')}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500"
                                  >
                                    <option value="user">Standard Squad Share user</option>
                                    <option value="super_admin">Plat Operator Super Admin</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          ) : (
                            // STANDARD SECURE READ-ONLY ROW VIEW
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="flex items-start md:items-center gap-3">
                                <div className={`h-9 w-9 rounded-xl flex items-center justify-center font-black ${m.avatarColor || 'bg-indigo-600'} text-xs text-white shrink-0 shadow-lg`}>
                                  {m.initials}
                                </div>
                                <div className="min-w-0">
                                  <h4 className="font-bold text-neutral-100 flex items-center gap-1.5 text-sm">
                                    {m.name}
                                    {m.role === 'super_admin' ? (
                                      <span className="text-[8px] font-mono bg-[#10b981]/15 border border-[#10b981]/30 text-[#10b981] px-1.5 py-0.5 rounded font-black uppercase">Super Admin</span>
                                    ) : (
                                      <span className="text-[8px] font-mono bg-white/5 border border-white/10 text-neutral-400 px-1.5 py-0.5 rounded font-bold uppercase">Squad Member</span>
                                    )}
                                  </h4>
                                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-neutral-400 mt-0.5 font-mono">
                                    <span>Special Signup ID: <strong className="text-emerald-400">{m.uniqueId || m.id}</strong></span>
                                    <span>•</span>
                                    <span>Email: <strong className="text-indigo-300">{m.email}</strong></span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3.5 shrink-0 self-end md:self-center">
                                {/* Read and View password */}
                                <div className="text-right">
                                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Roster Password</span>
                                  <div className="flex items-center gap-1.5 mt-0.5 bg-slate-900 border border-white/5 rounded-lg px-2.5 py-1 text-[11px] font-mono text-neutral-300">
                                    <span>{plainPasswordRevealed ? (m.password || 'default123') : '••••••••'}</span>
                                    <button 
                                      onClick={() => togglePasswordVisibility(m.id)}
                                      className="text-neutral-500 hover:text-white px-0.5"
                                      title={plainPasswordRevealed ? "Hide Password" : "View Password"}
                                    >
                                      {plainPasswordRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="text-right">
                                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Status</span>
                                  <span className={`text-[10px] font-mono inline-block px-2 py-0.5 rounded-full font-bold uppercase mt-1 ${
                                    m.status === 'active' 
                                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                      : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                  }`}>
                                    {m.status}
                                  </span>
                                </div>

                                <button
                                  onClick={() => startEditing(m)}
                                  className="p-2 bg-slate-900 hover:bg-white/5 border border-white/10 text-neutral-300 hover:text-white rounded-xl cursor-pointer transition-colors"
                                  title="Edit Profile"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: GRANULAR LEDGER SECURE SEARCH LOOKUP */}
          {adminSubTab === 'search' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              
              {/* Left Column: Match selection menu */}
              <div className="lg:col-span-5 bg-slate-900 border border-white/5 rounded-3xl p-5 space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">🔎 Granular User ledger lists</h3>
                  <p className="text-[10.5px] text-neutral-400 leading-relaxed mt-0.5">
                    Find users by Name, Custom signup ID, or email, to inspect receipts they paid and food ate consumption shares.
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    placeholder="Search by username, ID, email..."
                    value={ledgerQuery}
                    onChange={(e) => setLedgerQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-white/5 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/55 transition-colors font-sans"
                  />
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {matchesLedgerUsers.length === 0 ? (
                    <p className="text-center text-neutral-500 font-mono text-xs p-4">No users found.</p>
                  ) : (
                    matchesLedgerUsers.map((m) => {
                      // Calculate ledger stats for this user
                      const paidLedgers = expenses.filter(e => e.payerId === m.id);
                      const paidSum = paidLedgers.reduce((sum, e) => sum + e.amount, 0);

                      // Count how many expenses they ate in
                      const consumedLedgers = expenses.filter(e => e.presentMembers.includes(m.id));

                      const isSelected = activeLedgerDetailId === m.id;

                      return (
                        <button
                          key={m.id}
                          onClick={() => setActiveLedgerDetailId(m.id)}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-slate-950 border-emerald-500 shadow-md' 
                              : 'bg-slate-950/60 border-white/5 hover:border-white/10 hover:bg-slate-950'
                          }`}
                        >
                          <div className="min-w-0">
                            <h4 className="font-bold text-neutral-200 text-xs truncate flex items-center gap-1.5">
                              {m.name}
                              <span className="text-[9px] font-mono text-neutral-500 uppercase">({m.uniqueId || m.id})</span>
                            </h4>
                            <p className="text-[10px] text-neutral-400 truncate mt-0.5 font-mono">{m.email}</p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-mono font-bold text-emerald-400 block">
                              {paidLedgers.length} Paid
                            </span>
                            <span className="text-[9px] text-neutral-400 font-mono block mt-0.5">
                              {consumedLedgers.length} Consumed
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: In-depth historical ledger transaction items for the chosen profile */}
              <div className="lg:col-span-7 bg-slate-900 border border-white/5 rounded-3xl p-5 flex flex-col justify-between">
                
                {activeLedgerDetailId ? (
                  (() => {
                    const selectedUser = members.find(m => m.id === activeLedgerDetailId);
                    if (!selectedUser) return <p className="text-center text-xs text-neutral-500 my-auto uppercase font-mono">Profile not resolved in database.</p>;
                    
                    // Filter exact expenses logged associated with selectedUser
                    const matchingExpenses = expenses.filter(e => 
                      e.payerId === selectedUser.id || e.presentMembers.includes(selectedUser.id)
                    );

                    // Compute specific balances
                    const paidExpenses = expenses.filter(e => e.payerId === selectedUser.id);
                    const totalVolumePaid = paidExpenses.reduce((sum, e) => sum + e.amount, 0);

                    return (
                      <div className="space-y-4 flex-1 flex flex-col h-full font-sans">
                        
                        {/* Selected User Header stats */}
                        <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`h-11 w-11 rounded-2xl flex items-center justify-center font-black ${selectedUser.avatarColor || 'bg-teal-600'} text-sm text-white shadow-xl`}>
                              {selectedUser.initials}
                            </div>
                            <div>
                              <h3 className="font-extrabold text-white text-md flex items-center gap-1.5 uppercase leading-none">
                                {selectedUser.name}
                              </h3>
                              <p className="text-[10.5px] font-mono text-emerald-400 mt-1">ID: {selectedUser.uniqueId || selectedUser.id} • {selectedUser.email}</p>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Accumulated Capital Spend</span>
                            <span className="text-lg font-black text-rose-400 font-mono block mt-0.5">Rs.{totalVolumePaid.toLocaleString()}</span>
                          </div>
                        </div>

                        {/* List of associated bills/splits */}
                        <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[350px] pr-1">
                          <h4 className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest font-bold block px-1">
                            Associated Split Ledgers ({matchingExpenses.length})
                          </h4>

                          {matchingExpenses.length === 0 ? (
                            <p className="p-8 text-center text-xs text-neutral-500 font-mono italic">No bills logged involving this account.</p>
                          ) : (
                            matchingExpenses.map((expense) => {
                              const userPaidBill = expense.payerId === selectedUser.id;
                              const userAteInBill = expense.presentMembers.includes(selectedUser.id);

                              // Calculate share
                              let splitPortionAmount = 0;
                              if (userAteInBill) {
                                const count = expense.presentMembers.length;
                                if (expense.splitMode === 'equal') {
                                  splitPortionAmount = expense.amount / count;
                                } else if (expense.splitMode === 'weight' && expense.splitDetails) {
                                  const details = expense.splitDetails.filter(d => expense.presentMembers.includes(d.memberId));
                                  const totalW = details.reduce((sum, d) => sum + d.value, 0);
                                  const myW = expense.splitDetails.find(d => d.memberId === selectedUser.id)?.value || 0;
                                  splitPortionAmount = totalW > 0 ? (expense.amount * (myW / totalW)) : (expense.amount / count);
                                } else if (expense.splitMode === 'custom' && expense.splitDetails) {
                                  splitPortionAmount = expense.splitDetails.find(d => d.memberId === selectedUser.id)?.value || 0;
                                }
                              }

                              return (
                                <div key={expense.id} className="p-3 bg-slate-950 border border-white/5 rounded-2xl flex items-center justify-between gap-3 text-xs">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider bg-slate-900 text-neutral-400 border border-white/10 rounded">
                                        {expense.category}
                                      </span>
                                      <span className="font-bold text-neutral-200 uppercase font-sans truncate max-w-xs">{expense.notes || 'Split Food Expense'}</span>
                                    </div>
                                    <p className="text-[9.5px] text-neutral-500 font-mono mt-1">
                                      {expense.date} • Total: <span className="text-white">Rs.{expense.amount}</span>
                                    </p>
                                  </div>

                                  <div className="text-right shrink-0">
                                    {userPaidBill && (
                                      <span className="text-[9px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-0.5 rounded font-bold uppercase mr-1">
                                        Payer
                                      </span>
                                    )}
                                    {userAteInBill && (
                                      <span className="text-[9px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-bold uppercase">
                                        Rs.{Math.round(splitPortionAmount)} Share
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                      </div>
                    );
                  })()
                ) : (
                  <div className="flex flex-col items-center justify-center my-auto p-8 gap-2 text-center text-neutral-500 h-[280px]">
                    <span className="text-3xl">🧩</span>
                    <p className="text-xs font-sans uppercase tracking-widest font-bold">Select profile to audit ledger records</p>
                    <p className="text-[10px] text-neutral-400 max-w-xs leading-relaxed mt-1">
                      Choose any matched user account from the left panel listing to examine interactive ledger statements dynamically.
                    </p>
                  </div>
                )}
                
                <p className="text-[9px] font-mono text-neutral-500 text-center border-t border-white/5 pt-2 mt-4 uppercase">IMMUTABLE APP AUDIT TELEMETRY</p>
              </div>
            </motion.div>
          )}

          {/* TAB 3: REGISTERED SQUADS & SECURITY LOGS */}
          {adminSubTab === 'squads_audits' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 font-sans">
              
              {/* Left Column: Registered groups list */}
              <div className="lg:col-span-6 bg-slate-900 border border-white/5 rounded-3xl p-5 space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">📂 Created Groups & Squads ({groups.length})</h3>
                  <p className="text-[10px] text-neutral-400 mt-1">Live active groups currently sharing food budgets on the platform.</p>
                </div>

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {groups.length === 0 ? (
                    <p className="text-center text-xs text-neutral-500 font-mono italic p-6">No group profiles or squads exist in DB.</p>
                  ) : (
                    groups.map((g) => {
                      const groupExpenses = expenses.filter(e => e.groupId === g.id);
                      const totalVol = groupExpenses.reduce((sum, e) => sum + e.amount, 0);

                      return (
                        <div key={g.id} className="p-3 bg-slate-950 border border-white/5 rounded-2xl flex items-center justify-between gap-3">
                          <div>
                            <h4 className="font-bold text-neutral-200 uppercase tracking-wide text-xs">{g.name}</h4>
                            {g.description && <p className="text-[10px] text-neutral-400 italic mt-0.5">"{g.description}"</p>}
                            <p className="text-[9px] text-neutral-500 font-mono mt-1">
                              ID: {g.id}
                            </p>
                          </div>
                          
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <span className="text-[9px] font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full font-bold uppercase block text-center">
                                Active
                              </span>
                              <p className="text-[10px] text-neutral-400 font-mono mt-1 pr-1">
                                Rs.{totalVol} Vol
                              </p>
                            </div>

                            <button
                              onClick={() => {
                                if (onDeleteGroup) {
                                  onDeleteGroup(g.id);
                                }
                              }}
                              className="p-1.5 bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/20 text-rose-400 rounded-xl transition-all cursor-pointer"
                              title="Delete Group"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: Immutable Security logs trail */}
              <div className="lg:col-span-6 bg-slate-900 border border-white/5 rounded-3xl p-5 space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">📋 Immutable Security Trail Audit</h3>
                  <p className="text-[10px] text-neutral-400 mt-1">Immutable session telemetry trails recorded inside the sandbox database.</p>
                </div>

                <div className="bg-slate-950 border border-white/5 rounded-2xl p-3 h-[380px] overflow-y-auto space-y-2.5 scrollbar">
                  {getAuditLogs().length === 0 ? (
                    <p className="p-4 text-center text-xs text-neutral-500 font-mono italic">No security logs recorded yet.</p>
                  ) : (
                    getAuditLogs().map((log) => {
                      let badgeColor = "text-indigo-400 bg-indigo-500/5 border-indigo-500/20";
                      if (log.category === 'auth') badgeColor = "text-emerald-400 bg-emerald-500/5 border-emerald-500/20";
                      if (log.category === 'expense') badgeColor = "text-amber-400 bg-amber-500/5 border-amber-500/20";
                      if (log.category === 'security') badgeColor = "text-rose-400 bg-rose-500/5 border-rose-500/20";

                      return (
                        <div key={log.id} className="p-2.5 bg-slate-900 border border-white/5 rounded-xl font-mono text-[9.5px] space-y-1 hover:border-white/10 transition-colors">
                          <div className="flex justify-between items-center">
                            <span className="text-neutral-500 text-[8px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
                            <span className={`px-1 rounded text-[7px] font-black uppercase border tracking-wider ${badgeColor}`}>{log.category}</span>
                          </div>
                          <p className="text-neutral-300 font-sans leading-relaxed">
                            <strong className="text-neutral-200">{log.userName}:</strong> {log.action}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
          )}

        </div>
      </div>
    );
  }

  const togglePresence = (id: string) => {
    if (presentMembers.includes(id)) {
      if (presentMembers.length <= 1) return; // Must have at least 1 person eating
      setPresentMembers((prev) => prev.filter((mid) => mid !== id));
    } else {
      setPresentMembers((prev) => [...prev, id]);
    }
  };

  const handleWeightChange = (id: string, val: number) => {
    setWeights((prev) => ({
      ...prev,
      [id]: Math.max(0, parseFloat(((prev[id] || 1.0) + val).toFixed(1))),
    }));
  };

  const handleCustomValueChange = (id: string, val: string) => {
    setCustomValues((prev) => ({
      ...prev,
      [id]: val,
    }));
  };

  // Run instant preview division allocation
  const getSharesPreview = (): Record<string, number> => {
    const totalAmount = parseFloat(amount) || 0;
    const shares: Record<string, number> = {};
    if (totalAmount <= 0) return shares;

    presentMembers.forEach((id) => {
      shares[id] = 0;
    });

    if (splitMode === 'equal') {
      const share = totalAmount / presentMembers.length;
      presentMembers.forEach((id) => {
        shares[id] = share;
      });
    } else if (splitMode === 'weight') {
      const activeWeights = presentMembers.map((id) => ({ id, weight: weights[id] !== undefined ? weights[id] : 1.0 }));
      const totalWeight = activeWeights.reduce((sum, item) => sum + item.weight, 0);
      if (totalWeight > 0) {
        activeWeights.forEach((item) => {
          shares[item.id] = totalAmount * (item.weight / totalWeight);
        });
      }
    } else if (splitMode === 'custom') {
      presentMembers.forEach((id) => {
        const raw = parseFloat(customValues[id] || '0') || 0;
        if (customType === 'fixed') {
          shares[id] = raw;
        } else {
          shares[id] = (totalAmount * raw) / 100;
        }
      });
    }

    return shares;
  };

  const sharesPreview = getSharesPreview();

  const validateForm = (): boolean => {
    const totalAmount = parseFloat(amount);
    if (isNaN(totalAmount) || totalAmount <= 0) {
      setErrorText('Please enter a valid bill amount greater than Rs. 0');
      return false;
    }

    if (presentMembers.length === 0) {
      setErrorText('At least 1 member must be selected as present/eating.');
      return false;
    }

    if (!notes.trim()) {
      setErrorText('Please describe this food entry (e.g., Spicy Burgers or Groceries).');
      return false;
    }

    if (splitMode === 'custom') {
      let sumOfValues = 0;
      presentMembers.forEach((id) => {
        sumOfValues += parseFloat(customValues[id] || '0') || 0;
      });

      if (customType === 'percent') {
        if (Math.abs(sumOfValues - 100) > 0.1) {
          setErrorText(`Total percentage must equal exactly 100%. Current sum is ${sumOfValues}%`);
          return false;
        }
      } else {
        if (Math.abs(sumOfValues - totalAmount) > 1.0) {
          setErrorText(`Sum of custom amounts (Rs.${sumOfValues}) must match the bill total (Rs.${totalAmount})`);
          return false;
        }
      }
    }

    if (splitMode === 'weight') {
      const activeWeightsSum = presentMembers.reduce((sum, id) => sum + (weights[id] || 0), 0);
      if (activeWeightsSum <= 0) {
        setErrorText('Total weight portions must be greater than zero.');
        return false;
      }
    }

    setErrorText('');
    return true;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const totalAmount = parseFloat(amount);
    const payerMember = members.find((m) => m.id === payerId);

    // Package split data details
    let splitDetails: SplitData[] = [];
    if (splitMode === 'custom') {
      splitDetails = presentMembers.map((id) => {
        const raw = parseFloat(customValues[id] || '0') || 0;
        const absoluteVal = customType === 'percent' ? (totalAmount * raw) / 100 : raw;
        return { memberId: id, value: absoluteVal };
      });
    } else if (splitMode === 'weight') {
      splitDetails = members.filter(m => m.role !== 'super_admin').map((m) => ({
        memberId: m.id,
        value: presentMembers.includes(m.id) ? (weights[m.id] !== undefined ? weights[m.id] : 1.0) : 0,
      }));
    }

    onAddExpense({
      amount: totalAmount,
      category,
      payerId,
      payerName: payerMember ? payerMember.name : 'Unknown',
      date,
      time,
      splitMode,
      presentMembers,
      splitDetails: splitDetails.length > 0 ? splitDetails : undefined,
      notes: notes.trim(),
      createdBy: payerMember?.email || 'admin@americansystem.us',
    });

    setSuccess(true);
    setAmount('');
    setNotes('');
    setPresentMembers(activeMembersOnly.map((m) => m.id));
    setSplitMode('equal');

    setTimeout(() => {
      setSuccess(false);
    }, 2000);
  };

  const splitCustomEqually = () => {
    const totalAmount = parseFloat(amount) || 0;
    if (totalAmount <= 0) return;

    const newCustom: Record<string, string> = {};
    if (customType === 'percent') {
      const equalPct = (100 / presentMembers.length).toFixed(1);
      presentMembers.forEach((id) => {
        newCustom[id] = equalPct;
      });
    } else {
      const equalAmt = (totalAmount / presentMembers.length).toFixed(0);
      presentMembers.forEach((id) => {
        newCustom[id] = equalAmt;
      });
    }
    setCustomValues((prev) => ({ ...prev, ...newCustom }));
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-5 bg-slate-950 pb-24">
      {/* Dynamic Success alert */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="p-3.5 bg-emerald-500 text-slate-950 rounded-xl font-bold text-xs text-center flex items-center justify-center gap-2 shadow-lg mb-2"
          >
            <Check className="w-4.5 h-4.5 stroke-[3px]" />
            Split Logged. Balances updated inside DB!
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
          Ledger Entry
        </span>
        <h2 className="text-xl font-extrabold text-white tracking-tight">Log Food Split</h2>
        <p className="text-xs text-neutral-400 mt-1">
          Specify spending totals, attendance, and split configuration
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {errorText && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl font-semibold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorText}</span>
          </div>
        )}

        {/* Big Amount design card */}
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col items-center">
          <label className="text-[10px] font-mono text-neutral-400 tracking-wider font-semibold uppercase mb-1">
            Bill Total (Rs.)
          </label>
          <div className="relative flex items-center justify-center w-full max-w-[210px] mt-1">
            <span className="absolute left-0 text-xl font-extrabold text-neutral-400">Rs.</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, '');
                setAmount(val);
              }}
              className="w-full text-center text-3xl font-extrabold text-[#10b981] bg-transparent focus:outline-none placeholder-emerald-800/20"
            />
          </div>
        </div>

        {/* Select Food Category */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
            Spend Category
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {DEFAULT_CATEGORIES.slice(0, 4).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`py-2 px-1.5 rounded-xl border text-[10px] font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                    : 'bg-slate-900 border-white/5 text-neutral-400 hover:text-white'
                }`}
              >
                <Tag className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span>{cat}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Select Payer */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
            Who Paid the Bill?
          </label>
          <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar">
            {activeMembersOnly.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPayerId(m.id)}
                className={`py-2.5 px-4 rounded-xl border flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
                  payerId === m.id
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-white font-extrabold'
                    : 'bg-slate-900 border-white/5 text-neutral-400 hover:text-white'
                }`}
              >
                <div className={`h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-black text-white ${m.avatarColor}`}>
                  {m.initials}
                </div>
                <span className="text-xs">{m.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Attendance Selection */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center px-1">
            <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase" id="add-exp-pax-lbl">
              Attendance / Who Ate Food? ({presentMembers.length})
            </label>
            <span className="text-[9px] text-neutral-500">Only present pay portion</span>
          </div>

          <div className="p-3.5 bg-slate-900 border border-white/5 rounded-2xl space-y-3">
            {members.filter(m => m.role !== 'super_admin').map((m) => {
              const checked = presentMembers.includes(m.id);
              return (
                <div
                  key={m.id}
                  onClick={() => togglePresence(m.id)}
                  className={`flex items-center justify-between cursor-pointer select-none ${
                    m.status === 'active' ? '' : 'opacity-40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-5 w-5 rounded border flex items-center justify-center transition-colors ${
                        checked ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-white/10 bg-slate-950'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                    </div>
                    <span className="text-xs font-bold text-white/95">{m.name}</span>
                  </div>

                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                      checked ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                    }`}
                  >
                    {checked ? 'Present' : 'Absent'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Split Mode Selector Tabs */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
            Choose Split Mechanics
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-900 border border-white/5 p-1 rounded-xl">
            {(['equal', 'custom', 'weight'] as SplitMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSplitMode(mode)}
                className={`py-2 text-[10px] uppercase font-bold tracking-wider rounded-lg transition-all cursor-pointer ${
                  splitMode === mode ? 'bg-emerald-500 text-slate-950' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {mode === 'equal' ? 'Equal' : mode === 'custom' ? 'Ratio' : 'Portions'}
              </button>
            ))}
          </div>
        </div>

        {/* Split mode configurations rendering */}
        <AnimatePresence mode="wait">
          {splitMode === 'custom' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3 bg-slate-900/60 border border-white/5 p-3.5 rounded-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center bg-slate-950 p-1 rounded-lg border border-white/5">
                <button
                  type="button"
                  onClick={() => setCustomType('fixed')}
                  className={`flex-1 py-1 text-[10px] font-bold rounded-md ${
                    customType === 'fixed' ? 'bg-indigo-600 text-white' : 'text-neutral-400'
                  }`}
                >
                  Rs. Fixed Share
                </button>
                <button
                  type="button"
                  onClick={() => setCustomType('percent')}
                  className={`flex-1 py-1 text-[10px] font-bold rounded-md ${
                    customType === 'percent' ? 'bg-indigo-600 text-white' : 'text-neutral-400'
                  }`}
                >
                  % Percentage Share
                </button>
              </div>

              <div className="flex justify-between items-center text-[10px] text-neutral-400">
                <span>Configure ratios values:</span>
                <button type="button" onClick={splitCustomEqually} className="font-bold text-[#10b981] hover:underline">
                  Apportion Equally
                </button>
              </div>

              <div className="space-y-2.5">
                {members.filter(m => m.role !== 'super_admin').map((m) => {
                  const present = presentMembers.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between ${present ? '' : 'opacity-40 pointer-events-none'}`}
                    >
                      <span className="text-xs font-bold text-neutral-300">{m.name}</span>
                      <div className="flex items-center gap-1.5 w-[140px]">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          disabled={!present}
                          value={customValues[m.id] || ''}
                          onChange={(e) => handleCustomValueChange(m.id, e.target.value.replace(/[^0-9.]/g, ''))}
                          className="w-full text-right h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-white px-2 focus:outline-none"
                        />
                        <span className="text-[10px] text-neutral-500 font-mono">{customType === 'fixed' ? 'Rs.' : '%'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {splitMode === 'weight' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3 bg-slate-900/60 border border-white/5 p-3.5 rounded-2xl overflow-hidden"
            >
              <div className="flex items-center gap-1.5 text-neutral-300">
                <Scale className="w-3.5 h-3.5 text-[#10b981]" />
                <span className="text-xs font-bold">Appetite Appetite Weights</span>
              </div>

              <div className="space-y-2.5">
                {members.filter(m => m.role !== 'super_admin').map((m) => {
                  const present = presentMembers.includes(m.id);
                  const currentWeight = weights[m.id] !== undefined ? weights[m.id] : 1.0;

                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between ${present ? '' : 'opacity-40 pointer-events-none'}`}
                    >
                      <span className="text-xs font-bold text-neutral-300">{m.name}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!present}
                          onClick={() => handleWeightChange(m.id, -0.5)}
                          className="h-7 w-7 rounded bg-slate-950 border border-white/10 text-white font-bold text-xs"
                        >
                          -
                        </button>
                        <span className="w-10 text-center text-xs font-mono font-bold text-emerald-400">
                          {currentWeight.toFixed(1)}
                        </span>
                        <button
                          type="button"
                          disabled={!present}
                          onClick={() => handleWeightChange(m.id, 0.5)}
                          className="h-7 w-7 rounded bg-slate-950 border border-white/10 text-white font-bold text-xs"
                        >
                          +
                        </button>
                        <span className="text-[10px] text-neutral-500 font-mono">portions</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Split projection preview */}
        {parseFloat(amount) > 0 && (
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-3.5 space-y-2">
            <h5 className="text-[10px] font-mono text-neutral-400 font-bold uppercase tracking-wider">
              Allocated Shares Projection
            </h5>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {presentMembers.map((id) => {
                const member = members.find((m) => m.id === id);
                const val = sharesPreview[id] || 0;
                return (
                  <div key={id} className="bg-slate-950 border border-white/5 rounded-xl p-2 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-neutral-300 truncate max-w-[50px]">{member?.name}</span>
                    <span className="text-[11px] font-mono font-extrabold text-[#10b981]">Rs.{Math.round(val)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Meal Notes input */}
        <div className="space-y-1">
          <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
            description Notes
          </label>
          <input
            type="text"
            placeholder="e.g. KFC Crispy Fried Chicken Buckets"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-11 bg-slate-900 border border-white/5 rounded-xl text-xs text-white px-3 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        {/* Date and Time inputs */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
              Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-3.5 h-4 w-4 text-neutral-500" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-2 shrink-0 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-bold uppercase px-1">
              Time
            </label>
            <div className="relative">
              <Clock className="absolute left-3 top-3.5 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                placeholder="20:00"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-11 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-2 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Log Expense Trigger Button */}
        <button
          type="submit"
          className="w-full h-12 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer mt-5 shadow-xl transition-transform active:scale-98"
        >
          <PlusCircle className="w-5 h-5" />
          Log Food Expense
        </button>
      </form>
    </div>
  );
}
