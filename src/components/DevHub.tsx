import React, { useState, useEffect } from 'react';
import { Shield, BookOpen, Smartphone, FileText, Code2, ClipboardCheck, ArrowUpRight, CheckCircle, Download, ExternalLink, RefreshCw, Trash2, Monitor, AlertCircle, ListCollapse, Search, User, MousePointerClick, Calendar, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Member, Group, Expense, ActivityLog, GroupMembership } from '../types';
import { getAuditLogs, logActivity } from '../utils/security';
import { getApiUrl } from '../utils/api';

interface DevHubProps {
  deviceMode: 'web' | 'android' | 'ios';
  setDeviceMode: (mode: 'web' | 'android' | 'ios') => void;
  members: Member[];
  groups: Group[];
  expenses: Expense[];
  settlements: { id: string; fromName: string; toName: string; amount: number; date: string; notes?: string }[];
  memberships?: GroupMembership[];
  onDeleteGroup: (groupId: string) => void;
  onClearAllData: () => void;
  onUpdateMembers?: (newMembers: Member[]) => void;
  activityLogs?: ActivityLog[];
}

export default function DevHub({
  deviceMode,
  setDeviceMode,
  members,
  groups,
  expenses,
  settlements,
  memberships = [],
  onDeleteGroup,
  onClearAllData,
  onUpdateMembers,
  activityLogs
}: DevHubProps) {
  // Super Admin internal tabs: 'system' | 'smtp' | 'squads' | 'logs' | 'compilation'
  const [adminTab, setAdminTab] = useState<'system' | 'smtp' | 'squads' | 'logs' | 'compilation'>('system');
  
  // Custom expanded group for squad rosters
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  
  // Compilation internal sub-tabs: 'web_deploy' | 'android_build' | 'ios_build'
  const [compileSubTab, setCompileSubTab] = useState<'web_deploy' | 'android_build' | 'ios_build'>('web_deploy');
  
  // Local Audit Logs state
  const [auditLogs, setAuditLogs] = useState<ActivityLog[]>([]);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  
  // Custom states for searchable financial transaction audit trail (Req 2) & User Click Actions Trail
  const [auditSubTab, setAuditSubTab] = useState<'security' | 'ledger' | 'member_activity'>('security');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<'all' | 'clicks' | 'actions'>('all');

  // Custom persistent/safeguarded validation states for iframe safety (not using window.confirm)
  const [squadSearchQuery, setSquadSearchQuery] = useState('');
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);
  const [isTruncatingAll, setIsTruncatingAll] = useState(false);

  // Local backups state
  const [backups, setBackups] = useState<any[]>([]);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [restoringBackupId, setRestoringBackupId] = useState<string | null>(null);
  const [backupActionStatus, setBackupActionStatus] = useState<string | null>(null);

  // Dynamic override SMTP configurations
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [smtpSaveStatus, setSmtpSaveStatus] = useState<string | null>(null);
  const [smtpSaveError, setSmtpSaveError] = useState<string | null>(null);

  const fetchBackups = async () => {
    try {
      const res = await fetch(getApiUrl('/api/db/backups'));
      if (res.ok) {
        const data = await res.json();
        setBackups(data);
      }
    } catch (e) {
      console.error('Error fetching database backups:', e);
    }
  };

  const fetchSmtpConfig = async () => {
    try {
      const res = await fetch(getApiUrl('/api/db'));
      if (res.ok) {
        const data = await res.json();
        // Load custom database-backed dynamic SMTP if configured
        if (data.smtpConfig) {
          setSmtpHost(data.smtpConfig.host || '');
          setSmtpPort(data.smtpConfig.port || '587');
          setSmtpUser(data.smtpConfig.user || '');
          setSmtpPass(data.smtpConfig.pass || '');
          setSmtpFrom(data.smtpConfig.from || '');
        } else if (data.smtpDefaults) {
          // Fallback to prefilling standard environment fallback values
          setSmtpHost(data.smtpDefaults.host || '');
          setSmtpPort(data.smtpDefaults.port || '587');
          setSmtpUser(data.smtpDefaults.user || '');
          setSmtpPass(data.smtpDefaults.pass || '');
          setSmtpFrom(data.smtpDefaults.from || '');
        }
      }
    } catch (e) {
      console.error('Error fetching dynamic SMTP config:', e);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSmtp(true);
    setSmtpSaveStatus(null);
    setSmtpSaveError(null);
    try {
      const res = await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          smtpConfig: {
            host: smtpHost.trim(),
            port: smtpPort.trim(),
            user: smtpUser.trim(),
            pass: smtpPass.trim(),
            from: smtpFrom.trim(),
          },
        }),
      });
      if (res.ok) {
        setSmtpSaveStatus('SMTP Gateway settings updated successfully! Outbound emails will immediately dispatch using these coordinates.');
        setTimeout(() => setSmtpSaveStatus(null), 6000);
      } else {
        setSmtpSaveError('Failed to write SMTP configurations to the server database.');
      }
    } catch (err: any) {
      setSmtpSaveError('Network error: ' + (err.message || String(err)));
    } finally {
      setIsSavingSmtp(false);
    }
  };

  const handleResetToDefaults = async () => {
    setIsSavingSmtp(true);
    setSmtpSaveStatus(null);
    setSmtpSaveError(null);
    try {
      // Clear custom smtpConfig key from database, reverting to standard .env falls
      const res = await fetch(getApiUrl('/api/db'));
      if (res.ok) {
        const data = await res.json();
        
        // Save null to delete or override the config
        const updateRes = await fetch(getApiUrl('/api/db/update'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ smtpConfig: null })
        });

        if (updateRes.ok) {
          if (data.smtpDefaults) {
            setSmtpHost(data.smtpDefaults.host || '');
            setSmtpPort(data.smtpDefaults.port || '587');
            setSmtpUser(data.smtpDefaults.user || '');
            setSmtpPass(data.smtpDefaults.pass || '');
            setSmtpFrom(data.smtpDefaults.from || '');
          }
          setSmtpSaveStatus('SMTP overridden configurations deleted successfully. Standard system settings loaded.');
          setTimeout(() => setSmtpSaveStatus(null), 6000);
        } else {
          setSmtpSaveError('Failed to purge dynamic SMTP configurations from server-side db.');
        }
      }
    } catch (err: any) {
      setSmtpSaveError('Reseting configuration failed: ' + (err.message || String(err)));
    } finally {
      setIsSavingSmtp(false);
    }
  };

  // Load audit logs and local backups dynamically on render
  useEffect(() => {
    if (activityLogs && activityLogs.length > 0) {
      setAuditLogs(activityLogs);
    } else {
      setAuditLogs(getAuditLogs());
    }
    if (adminTab === 'system') {
      fetchBackups();
      fetchSmtpConfig();
    }
  }, [adminTab, activityLogs]);

  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    setBackupActionStatus('Creating backup folder inside system storage...');
    try {
      const res = await fetch(getApiUrl('/api/db/backup'), { method: 'POST' });
      if (res.ok) {
        const result = await res.json();
        setBackupActionStatus(`Successfully created backup directory: backups/${result.backup.id}`);
        fetchBackups();
        setTimeout(() => setBackupActionStatus(null), 5000);
      } else {
        setBackupActionStatus('Failed to create local database backup folder.');
      }
    } catch (e) {
      console.error(e);
      setBackupActionStatus('Network error creating backup profile.');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreBackup = async (backupId: string) => {
    setRestoringBackupId(backupId);
    setBackupActionStatus(`Restoring system database from local backup ${backupId}...`);
    try {
      const res = await fetch(getApiUrl('/api/db/restore'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backupId })
      });
      if (res.ok) {
        setBackupActionStatus(`Successfully restored system database from folder: backups/${backupId}. Reloading...`);
        // We trigger state reload on parent if possible, otherwise interval sync covers it (it polls every 4s)
        setTimeout(() => setBackupActionStatus(null), 5000);
      } else {
        setBackupActionStatus('Error occurred during snapshot database restoration.');
      }
    } catch (e) {
      console.error(e);
      setBackupActionStatus('Failed to connect to backend restore handler.');
    } finally {
      setRestoringBackupId(null);
    }
  };

  const handleDeleteBackup = async (backupId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      const res = await fetch(getApiUrl('/api/db/backup/delete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backupId })
      });
      if (res.ok) {
        fetchBackups();
      }
    } catch (e) {
      console.error('Failed to delete backup:', e);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleRefreshLogs = () => {
    setAuditLogs(getAuditLogs());
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-900 overflow-hidden font-sans select-text">
      
      {/* 1. COMPONENT HEADER PANEL */}
      <div className="p-5.5 border-b border-white/5 bg-slate-950 flex flex-col gap-1 shrink-0">
        <div className="flex items-center gap-2">
          <div className="bg-[#10b981]/15 border border-[#10b981]/30 px-2 py-0.5 rounded text-[9px] font-mono font-bold tracking-widest text-[#10b981] uppercase">
            Platform Operator
          </div>
          <span className="text-[9px] text-neutral-500 font-mono">• Session Confirmed</span>
        </div>
        
        <h2 className="text-sm font-sans font-black text-white uppercase tracking-wider mt-1.5 flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-emerald-400" />
          Super Admin Workspace
        </h2>
        <p className="text-[10.5px] text-neutral-400 leading-relaxed font-sans">
          Centralized environment diagnostics, active squads roster, audit trails, and native binary compiled guides.
        </p>
      </div>

      {/* 2. SUBTAB SELECTORS BAR */}
      <div className="grid grid-cols-5 bg-slate-950 border-b border-white/5 px-1 py-1.5 shrink-0 select-none gap-0.5">
        <button
          onClick={() => setAdminTab('system')}
          className={`py-1.5 rounded-lg text-[8.5px] font-bold uppercase transition-all cursor-pointer ${
            adminTab === 'system' ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          🎛️ Diag
        </button>
        <button
          onClick={() => setAdminTab('smtp')}
          className={`py-1.5 rounded-lg text-[8.5px] font-bold uppercase transition-all cursor-pointer ${
            adminTab === 'smtp' ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          📬 SMTP
        </button>
        <button
          onClick={() => setAdminTab('squads')}
          className={`py-1.5 rounded-lg text-[8.5px] font-bold uppercase transition-all cursor-pointer ${
            adminTab === 'squads' ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          👥 Squads
        </button>
        <button
          onClick={() => setAdminTab('logs')}
          className={`py-1.5 rounded-lg text-[8.5px] font-bold uppercase transition-all cursor-pointer ${
            adminTab === 'logs' ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          📋 Audit
        </button>
        <button
          onClick={() => setAdminTab('compilation')}
          className={`py-1.5 rounded-lg text-[8.5px] font-bold uppercase transition-all cursor-pointer ${
            adminTab === 'compilation' ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          ⚙️ Binary
        </button>
      </div>

      {/* 3. DYNAMIC WORKSPACE PANEL CONTENT VIEW */}
      <div className="flex-1 overflow-y-auto p-5.5 space-y-5 bg-slate-900/40">
        
        {/* TAB A: SYSTEM DIAGNOSTIC PANEL */}
        {adminTab === 'system' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            
            {/* Live Metrics Grid */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3.5 bg-slate-950 border border-white/5 rounded-2xl">
                <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">Registered Profiles</span>
                <span className="text-xl font-sans font-black text-white mt-1 block">{members.length}</span>
              </div>
              <div className="p-3.5 bg-slate-950 border border-white/5 rounded-2xl">
                <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">Active Squads</span>
                <span className="text-xl font-sans font-black text-[#10b981] mt-1 block">{groups.length}</span>
              </div>
              <div className="p-3.5 bg-slate-950 border border-white/5 rounded-2xl">
                <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">Total food expenses</span>
                <span className="text-xl font-sans font-black text-rose-400 mt-1 block">{expenses.length}</span>
              </div>
              <div className="p-3.5 bg-slate-950 border border-white/5 rounded-2xl">
                <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-widest block">Settlements transacted</span>
                <span className="text-xl font-sans font-black text-indigo-400 mt-1 block">{settlements.length}</span>
              </div>
            </div>

            {/* Platform Emulation Selectors (ONLY available here to Super Admin!) */}
            <div className="p-4 bg-slate-950 border border-white/5 rounded-2xl space-y-3">
              <div>
                <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">Platform View Emulation</h3>
                <p className="text-[10px] text-neutral-400 leading-relaxed mt-0.5">Toggle dynamic frames to look-and-feel test standard Client targets.</p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  onClick={() => setDeviceMode('web')}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-colors border cursor-pointer ${
                    deviceMode === 'web' ? 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/35' : 'bg-slate-900/50 text-neutral-400 border-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5" />
                    Widescreen Desktop SaaS
                  </span>
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-slate-900 rounded font-bold border border-white/10 uppercase">Active</span>
                </button>

                <button
                  onClick={() => setDeviceMode('android')}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-colors border cursor-pointer ${
                    deviceMode === 'android' ? 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/35' : 'bg-slate-900/50 text-neutral-400 border-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                    Google Android frame
                  </span>
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-slate-900 rounded font-bold border border-white/10 uppercase">Preview</span>
                </button>

                <button
                  onClick={() => setDeviceMode('ios')}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-colors border cursor-pointer ${
                    deviceMode === 'ios' ? 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/35' : 'bg-slate-900/50 text-neutral-400 border-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                    Apple iOS preview frame
                  </span>
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-slate-900 rounded font-bold border border-white/10 uppercase">Preview</span>
                </button>
              </div>
            </div>

            {/* Emergency Global Operations */}
            <div className="p-4 bg-slate-950 border border-white/5 rounded-2xl space-y-4">
              <div>
                <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  Operator Maintenance Panel
                </h3>
                <p className="text-[10px] text-neutral-400 leading-relaxed mt-0.5">Primary system checkpoint operations, hot backups, database rollbacks, and hard resets.</p>
              </div>

              {/* Backups Management Area */}
              <div className="border-t border-white/5 pt-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-extrabold uppercase tracking-wide text-neutral-300">Database Backups Listing</span>
                  <button
                    onClick={handleCreateBackup}
                    disabled={isBackingUp}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-800 text-white font-mono font-extrabold text-[9px] rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    💾 {isBackingUp ? 'BACKING UP...' : 'NEW BACKUP'}
                  </button>
                </div>

                {backupActionStatus && (
                  <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-[9.5px] font-mono text-emerald-300 flex items-start gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{backupActionStatus}</span>
                  </div>
                )}

                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {backups.length === 0 ? (
                    <div className="p-3 text-center border border-dashed border-white/5 rounded-xl text-neutral-500 text-[10px] font-mono">
                      No timestamped backups found on server. Click "NEW BACKUP" to take a snapshot.
                    </div>
                  ) : (
                    backups.map((b) => (
                      <div key={b.id} className="p-2.5 bg-slate-900 border border-white/5 rounded-xl flex flex-col gap-1.5 hover:border-white/10 transition-colors">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-sans font-bold text-white break-all">{b.name}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleRestoreBackup(b.id)}
                              disabled={restoringBackupId !== null}
                              className="px-2 py-0.5 bg-[#10b981]/15 hover:bg-[#10b981]/25 text-[#10b981] font-mono text-[8.5px] font-bold rounded border border-[#10b981]/25 transition-colors cursor-pointer"
                              title="Restore system to this state"
                            >
                              {restoringBackupId === b.id ? 'RESTORING...' : '🔄 RESTORE'}
                            </button>
                            <button
                              onClick={(e) => handleDeleteBackup(b.id, e)}
                              className="p-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded border border-rose-500/10 transition-colors cursor-pointer"
                              title="Delete backup"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 text-[8.5px] font-mono text-neutral-400">
                          <span className="text-neutral-500">📁 {b.id}</span>
                          <span>• 👥 {b.membersCount} Profiles</span>
                          <span>• 👥 {b.groupsCount} Squads</span>
                          <span>• 💳 {b.expensesCount} Foods</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Hard Truncate Area */}
              <div className="border-t border-white/5 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-extrabold uppercase tracking-wide text-rose-400">Destructive ledger operations</span>
                </div>
                {!isTruncatingAll ? (
                  <button
                    onClick={() => setIsTruncatingAll(true)}
                    className="w-full h-8 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-mono font-bold text-[10px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border border-rose-500/10 transition-colors"
                  >
                    🗑️ TRUNCATE LEDGER DATABASE
                  </button>
                ) : (
                  <div className="p-3 bg-rose-950/40 border border-rose-500/20 rounded-xl space-y-2">
                    <p className="text-[10px] font-mono font-semibold text-rose-300 leading-relaxed">
                      ⚠️ CRITICAL: This will factory reset all member profiles, group memberships, and ledger databases. Perfect backup is highly advised. Are you absolutely ready?
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          onClearAllData();
                          setIsTruncatingAll(false);
                        }}
                        className="flex-1 py-1.5 rounded-lg text-[10px] font-mono bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all"
                      >
                        CONFIRM WIPE
                      </button>
                      <button
                        onClick={() => setIsTruncatingAll(false)}
                        className="flex-1 py-1.5 rounded-lg text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-neutral-300 font-bold transition-all"
                      >
                        CANCEL
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic SMTP Gateway Configuration (Troubleshoot outbound Gmail/SMTP rejections) */}
          </motion.div>
        )}

        {/* TAB B-1: DEDICATED SMTP DISPATCH GATEWAY CONFIG */}
        {adminTab === 'smtp' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="p-4 bg-slate-950 border border-white/5 rounded-2xl space-y-4 font-sans text-left">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                    📬 SMTP Email Dispatch Gateway
                  </h3>
                  <span className="text-[8.5px] font-mono px-2 py-0.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded uppercase font-bold">
                    Active Gateway
                  </span>
                </div>
                <p className="text-[10.5px] text-neutral-400 leading-relaxed mt-1.5">
                  Adjust active SMTP coordinates and App Passwords dynamically. Standard cloud servers and standard Gmail accounts often trigger security blocks (Google 535) when login attempts originate from unrecognized datacenters. Save your correct Gmail address and 16-character App Password here to automatically override `.env` defaults and heal verification emails!
                </p>
              </div>

              <form onSubmit={handleSaveSmtp} className="space-y-3 pt-1 text-left">
                {smtpSaveStatus && (
                  <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs font-sans text-emerald-300 leading-relaxed">
                    {smtpSaveStatus}
                  </div>
                )}
                {smtpSaveError && (
                  <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs font-sans text-rose-400 leading-relaxed">
                    {smtpSaveError}
                  </div>
                )}

                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-mono font-extrabold uppercase text-neutral-400">SMTP Host Outbound</label>
                    <input
                      type="text"
                      required
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="e.g. smtp.gmail.com"
                      className="w-full h-9.5 text-xs bg-slate-900 border border-white/10 rounded-xl px-3 text-white focus:outline-none focus:border-[#10b981] transition-colors"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[9px] font-mono font-extrabold uppercase text-neutral-400">SMTP Port</label>
                      <input
                        type="text"
                        required
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(e.target.value)}
                        placeholder="587 or 465"
                        className="w-full h-9.5 text-xs bg-slate-900 border border-white/10 rounded-xl px-3 text-white focus:outline-none focus:border-[#10b981] transition-colors"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-mono font-extrabold uppercase text-neutral-400">Sender Identity (From)</label>
                      <input
                        type="text"
                        required
                        value={smtpFrom}
                        onChange={(e) => setSmtpFrom(e.target.value)}
                        placeholder="American System <verification@americansystem.us>"
                        className="w-full h-9.5 text-xs bg-slate-900 border border-white/10 rounded-xl px-3 text-white focus:outline-none focus:border-[#10b981] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-white/5 pt-3">
                    <div className="space-y-1">
                      <label className="block text-[9px] font-mono font-extrabold uppercase text-neutral-400">SMTP Username (Email)</label>
                      <input
                        type="email"
                        required
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        placeholder="your.email@gmail.com"
                        className="w-full h-9.5 text-xs bg-slate-900 border border-white/10 rounded-xl px-3 text-white focus:outline-none focus:border-[#10b981] transition-colors"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-mono font-extrabold uppercase text-neutral-400">App Passcode / SMTP Password</label>
                      <input
                        type="password"
                        required
                        value={smtpPass}
                        onChange={(e) => setSmtpPass(e.target.value)}
                        placeholder="Your 16-character GMail App Passcode"
                        className="w-full h-9.5 text-xs bg-slate-900 border border-white/10 rounded-xl px-3 text-white focus:outline-none focus:border-[#10b981] transition-colors font-mono"
                      />
                      <p className="text-[10px] text-neutral-500 leading-normal mt-1">
                        Use a Google App Password (16 characters, e.g. "abcd efgh ijkl mnop"). Standard account passwords will fail due to GMail strict 2FA requirements.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-3 border-t border-white/5">
                  <span className="text-[9.5px] text-[#10b981] font-mono leading-relaxed bg-[#10b981]/5 px-2.5 py-1.5 rounded border border-[#10b981]/15 text-center">
                    💡 Tip: GMail App Passcodes containing spaces are auto-healed on save!
                  </span>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleResetToDefaults}
                      disabled={isSavingSmtp}
                      className="flex-1 h-10 bg-slate-900 border border-white/5 rounded-xl hover:bg-slate-800 text-neutral-400 hover:text-white transition-colors text-[10px] font-bold uppercase cursor-pointer"
                    >
                      Use defaults
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingSmtp}
                      className="flex-[2] h-10 bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:bg-neutral-800 rounded-xl transition-colors text-[10px] font-extrabold uppercase flex items-center justify-center gap-1 cursor-pointer shadow-[0_4px_12px_rgba(16,185,129,0.2)]"
                    >
                      {isSavingSmtp ? 'Saving...' : '💾 Save SMTP Settings'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </motion.div>
        )}

        {/* TAB B: GLOBAL SQUADS DIRECTORY */}
        {adminTab === 'squads' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">Global Groups Directory</h3>
                  <p className="text-[10px] text-neutral-400 leading-relaxed mt-0.5">Complete platform-wide monitoring registry of dining squad ledgers.</p>
                </div>
                <span className="text-[10px] font-mono font-bold bg-[#10b981]/15 text-[#10b981] px-2.5 py-0.5 border border-[#10b981]/25 rounded-full">
                  Total: {groups.length}
                </span>
              </div>

              {/* SEARCH BAR - HIGH FIELD INTERACTIVE SEARCH PANEL */}
              <div className="relative mt-2">
                <input
                  type="text"
                  placeholder="Search groups by name, description, or squad ID..."
                  value={squadSearchQuery}
                  onChange={(e) => setSquadSearchQuery(e.target.value)}
                  className="w-full text-xs bg-slate-950 border border-white/5 hover:border-white/10 focus:border-[#10b981]/30 focus:outline-none rounded-xl py-2 px-3.5 pl-9 text-slate-200 placeholder-neutral-500 transition-colors"
                />
                <span className="absolute left-3.5 top-2.5 text-neutral-500 text-xs">🔍</span>
                {squadSearchQuery && (
                  <button
                    onClick={() => setSquadSearchQuery('')}
                    className="absolute right-3.5 top-2.5 text-neutral-500 hover:text-white text-xs"
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {groups.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-white/5 rounded-2xl text-neutral-500 text-xs">
                No active group profiles registered in the system ledger database.
              </div>
            ) : (
              <div className="space-y-3">
                {groups
                  .filter((g) => {
                    const q = squadSearchQuery.toLowerCase();
                    return (
                      g.name.toLowerCase().includes(q) ||
                      (g.description || '').toLowerCase().includes(q) ||
                      g.id.toLowerCase().includes(q)
                    );
                  })
                  .map((group) => {
                    // Count expenses inside this group
                    const groupExpenseCount = expenses.filter(e => e.groupId === group.id).length;
                    const groupExpenseSum = expenses.filter(e => e.groupId === group.id).reduce((sum, e) => sum + e.amount, 0);
                    const isConfirmingDelete = deletingGroupId === group.id;
                    const isExpanded = expandedGroupId === group.id;

                    // Compute memberships for this group
                    const groupMemberships = memberships.filter(ms => ms.groupId === group.id && ms.status === 'active');
                    const groupMemberIds = groupMemberships.map(ms => ms.userId);
                    const groupMembersList = members.filter(m => groupMemberIds.includes(m.id));
                    
                    return (
                      <div 
                        key={group.id}
                        className="p-4 bg-slate-950 border border-white/5 hover:border-[#10b981]/25 rounded-2xl flex flex-col justify-between gap-3 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex justify-between items-start">
                            <h4 className="text-xs font-black text-white flex items-center gap-1.5 uppercase font-sans">
                              {group.name}
                            </h4>
                            <span className="text-[8.5px] font-mono px-2 py-0.5 text-emerald-400 uppercase bg-emerald-500/10 border border-emerald-500/20 rounded-full font-bold">
                              Active
                            </span>
                          </div>
                          {group.description && (
                            <p className="text-[10px] text-neutral-400 italic">"{group.description}"</p>
                          )}
                          <p className="text-[9.5px] text-neutral-500 font-mono pt-1">
                            Created By ID: {group.createdBy} • Squad ID: <span className="text-white select-all">{group.id}</span>
                          </p>
                        </div>

                        {/* Inline Delete Guard or statistics display */}
                        {isConfirmingDelete ? (
                          <div className="mt-2 p-3 bg-rose-950/20 border border-rose-500/20 rounded-xl space-y-2">
                            <p className="text-[9.5px] font-mono font-medium text-rose-300">
                              ⚠️ Confirm deletion of "{group.name}"? This cascades to wipe all group balances, history, invites, and matching split records.
                            </p>
                            <div className="flex justify-end gap-2 pt-0.5">
                              <button
                                onClick={() => {
                                  onDeleteGroup(group.id);
                                  setDeletingGroupId(null);
                                }}
                                className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-mono text-[9px] font-bold rounded-lg transition-colors"
                              >
                                CONFIRM DELETE
                              </button>
                              <button
                                onClick={() => setDeletingGroupId(null)}
                                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-neutral-300 font-mono text-[9px] font-bold rounded-lg transition-colors"
                              >
                                CANCEL
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[9.5px] font-mono text-neutral-400 space-y-0.5">
                              <p>Total logged: <span className="text-white font-bold">{groupExpenseCount} items</span></p>
                              <p>Volume: <span className="text-amber-400 font-bold">${groupExpenseSum.toFixed(2)}</span></p>
                            </div>
                            
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                                className={`h-8 px-2.5 rounded-xl text-[9.5px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                  isExpanded 
                                    ? 'bg-[#10b981] text-slate-950 border-[#10b981] font-black' 
                                    : 'bg-white/5 text-neutral-300 border-white/5 hover:bg-white/10'
                                }`}
                              >
                                👥 Members ({groupMembersList.length})
                              </button>

                              <button
                                onClick={() => setDeletingGroupId(group.id)}
                                className="h-8 w-8 bg-rose-500/10 border border-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                title="Wipe squad"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Expandable Member List Section */}
                        {isExpanded && (
                          <div className="mt-1 p-3 bg-slate-900/70 border border-white/5 rounded-2xl space-y-2 animate-fadeIn text-left">
                            <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                              <span className="text-[9px] font-mono font-bold text-[#10b981] uppercase tracking-wider">
                                Squad Roster List ({groupMembersList.length})
                              </span>
                              <span className="text-[8px] font-mono text-neutral-500">
                                ACTIVE SEATS
                              </span>
                            </div>

                            {groupMembersList.length === 0 ? (
                              <p className="text-[10px] text-neutral-500 font-mono italic text-center py-2">
                                No active members currently inside this eating group.
                              </p>
                            ) : (
                              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                                {groupMembersList.map(m => {
                                  const msObj = groupMemberships.find(ms => ms.userId === m.id);
                                  return (
                                    <div key={m.id} className="flex items-center justify-between gap-3 p-2 bg-slate-950/75 rounded-xl border border-white/5">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className={`h-6.5 w-6.5 rounded-full ${m.avatarColor || 'bg-slate-800'} text-white font-black text-[9px] flex items-center justify-center shrink-0`}>
                                          {m.initials || m.name.substring(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0 text-left">
                                          <p className="text-[11px] font-bold text-white truncate leading-tight">{m.name}</p>
                                          <p className="text-[8.5px] text-neutral-400 font-mono truncate leading-tight">{m.email}</p>
                                        </div>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <span className="text-[8px] text-[#10b981] font-mono block leading-none">ID: {m.uniqueId}</span>
                                        <span className="text-[7.5px] text-neutral-500 font-mono block leading-none mt-0.5">Joined: {msObj?.joinDate || '2026-06-01'}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                {groups.filter((g) => {
                  const q = squadSearchQuery.toLowerCase();
                  return (
                    g.name.toLowerCase().includes(q) ||
                    (g.description || '').toLowerCase().includes(q) ||
                    g.id.toLowerCase().includes(q)
                  );
                }).length === 0 && (
                  <p className="p-4 text-center text-xs font-mono text-neutral-500 italic">No squads match your query filter.</p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* TAB C: PLATFORM ACTIVITY AUDIT TRAIL LOGS */}
        {adminTab === 'logs' && (() => {
          const combinedLedgerLogs = [
            ...expenses.map(e => {
              const matchingMember = members.find(m => m.id === e.payerId || m.email === e.createdBy);
              let timestamp = '';
              if (e.date && e.date.includes('T')) {
                timestamp = e.date;
              } else {
                const cleanTime = (e.time && e.time.includes(':')) ? e.time : '12:00';
                timestamp = `${e.date || '2026-06-01'}T${cleanTime}:00Z`;
              }
              return {
                id: e.id,
                timestamp,
                type: 'expense',
                userName: e.payerName,
                userId: matchingMember?.uniqueId || 'USR-UNK',
                description: e.notes || `Logged ${e.category} meal expense`,
                amount: e.amount,
                category: e.category,
                rawDetails: `Present: ${e.presentMembers.length} seats (${e.presentMembers.map(pid => members.find(m => m.id === pid)?.name || pid).join(', ')})`
              };
            }),
            ...settlements.map(s => {
              const matchingMember = members.find(m => m.name === s.fromName);
              const timestamp = (s.date && s.date.includes('T')) ? s.date : `${s.date || '2026-06-01'}T12:00:00Z`;
              return {
                id: s.id,
                timestamp,
                type: 'settlement',
                userName: s.fromName,
                userId: matchingMember?.uniqueId || 'USR-UNK',
                description: s.notes || `Settle balances to ${s.toName}`,
                amount: s.amount,
                category: 'Settlement',
                rawDetails: `Settle directly to recipient: ${s.toName}`
              };
            })
          ].filter(item => {
            const dateVal = new Date(item.timestamp).getTime();
            return !isNaN(dateVal);
          }).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

          const filteredLedgerLogs = combinedLedgerLogs.filter(log => {
            const q = ledgerSearchQuery.toLowerCase();
            return (
              log.userName.toLowerCase().includes(q) ||
              log.userId.toLowerCase().includes(q) ||
              log.description.toLowerCase().includes(q) ||
              log.category.toLowerCase().includes(q) ||
              (log.rawDetails || '').toLowerCase().includes(q) ||
              log.amount.toString().includes(q)
            );
          });

          return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">Security & General Ledgers</h3>
                  <p className="text-[10px] text-neutral-400 mt-0.5">Immutable logs of security breaches, operations, and cash payments.</p>
                </div>
                
                {/* Secondary Sub-tab Switchers */}
                <div className="flex bg-slate-950 p-1 rounded-xl border border-white/5 shrink-0 select-none">
                  <button
                    onClick={() => setAuditSubTab('security')}
                    className={`px-3 py-1.5 rounded-lg text-[9.5px] font-extrabold uppercase transition-all cursor-pointer ${
                      auditSubTab === 'security'
                        ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/15 font-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    🛡️ System Trail
                  </button>
                  <button
                    onClick={() => setAuditSubTab('ledger')}
                    className={`px-3 py-1.5 rounded-lg text-[9.5px] font-extrabold uppercase transition-all cursor-pointer ${
                      auditSubTab === 'ledger'
                        ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/15 font-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    💳 Financial Trail
                  </button>
                  <button
                    onClick={() => setAuditSubTab('member_activity')}
                    className={`px-3 py-1.5 rounded-lg text-[9.5px] font-extrabold uppercase transition-all cursor-pointer ${
                      auditSubTab === 'member_activity'
                        ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/15 font-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    👥 Member Activities
                  </button>
                </div>
              </div>

              {auditSubTab === 'security' && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center sm:pt-1">
                    <span className="text-[10px] font-mono font-bold text-neutral-400 uppercase">System Activity Trails ({auditLogs.length})</span>
                    <button
                      onClick={handleRefreshLogs}
                      className="p-1 px-2.5 bg-slate-950 hover:bg-slate-900 border border-white/5 hover:border-[#10b981]/25 text-[9px] hover:text-white rounded-lg flex items-center gap-1 text-neutral-400 font-mono transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3 animate-spin-slow" />
                      Reload
                    </button>
                  </div>

                  <div className="bg-slate-950 border border-white/5 rounded-2xl p-3 max-h-[440px] overflow-y-auto space-y-2.5">
                    {auditLogs.length === 0 ? (
                      <p className="p-4 text-center text-xs text-neutral-500 font-mono animate-pulse">No logs currently stored.</p>
                    ) : (
                      auditLogs.map((log) => {
                        let badgeColor = "text-indigo-400 bg-indigo-500/5 border-indigo-500/20";
                        if (log.category === 'auth') badgeColor = "text-[#10b981] bg-emerald-500/5 border-emerald-500/20";
                        if (log.category === 'expense') badgeColor = "text-amber-400 bg-amber-500/5 border-amber-500/20";
                        if (log.category === 'security') badgeColor = "text-rose-400 bg-rose-500/5 border-rose-500/20";
                        
                        return (
                          <div 
                            key={log.id} 
                            className="p-2.5 bg-slate-900/60 rounded-xl border border-white/5 font-mono text-[10px] space-y-1 hover:border-white/10 transition-colors text-left"
                          >
                            <div className="flex justify-between items-start">
                              <span className="text-neutral-500 font-mono text-[8.5px]">
                                {new Date(log.timestamp).toLocaleTimeString()}
                              </span>
                              <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-black uppercase border tracking-wider ${badgeColor}`}>
                                {log.category}
                              </span>
                            </div>
                            <p className="text-neutral-300 leading-relaxed font-sans mt-0.5 text-left">
                              <strong className="text-neutral-200">{log.userName}:</strong> {log.action}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {auditSubTab === 'ledger' && (
                <div className="space-y-3">
                  {/* Ledger Search Bar */}
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search ledger by name, ID, category, desc, amount..."
                      value={ledgerSearchQuery}
                      onChange={(e) => setLedgerSearchQuery(e.target.value)}
                      className="w-full text-xs bg-slate-950 border border-white/5 hover:border-white/10 focus:border-[#10b981]/30 focus:outline-none rounded-xl py-2 px-3.5 pl-9 text-slate-200 placeholder-neutral-500 transition-colors"
                    />
                    <span className="absolute left-3.5 top-2.5 text-neutral-500 text-xs">🔍</span>
                    {ledgerSearchQuery && (
                      <button
                        onClick={() => setLedgerSearchQuery('')}
                        className="absolute right-3.5 top-2.5 text-neutral-400 hover:text-white text-[11px]"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="bg-slate-950 border border-white/5 rounded-2xl p-3 max-h-[440px] overflow-y-auto space-y-2.5">
                    {filteredLedgerLogs.length === 0 ? (
                      <p className="p-4 text-center text-xs text-neutral-500 font-mono">No financial logs match your query filter.</p>
                    ) : (
                      filteredLedgerLogs.map((log) => {
                        const isExpense = log.type === 'expense';
                        return (
                          <div 
                            key={log.id} 
                            className="p-3 bg-slate-900/60 rounded-xl border border-white/5 text-[10.5px] text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-white/10 transition-all font-sans"
                          >
                            <div className="space-y-1 text-left">
                              <div className="flex flex-wrap items-center gap-1.5 justify-start">
                                <span className="font-extrabold text-white text-[11px]">{log.userName}</span>
                                <span className="text-[9px] bg-slate-950 text-neutral-400 font-mono px-1 rounded border border-white/5">ID: {log.userId}</span>
                                <span className={`px-1.5 py-0.2 rounded-[4px] text-[7.5px] font-mono font-black uppercase text-center border ${
                                  isExpense 
                                    ? 'text-amber-400 bg-amber-500/5 border-amber-500/20' 
                                    : 'text-indigo-400 bg-indigo-500/5 border-indigo-500/20'
                                }`}>
                                  {log.type}
                                </span>
                              </div>
                              <p className="text-neutral-300 font-medium font-sans leading-relaxed text-left">{log.description}</p>
                              {log.rawDetails && (
                                <p className="text-[9.5px] text-neutral-400 leading-normal italic font-sans text-left">{log.rawDetails}</p>
                              )}
                            </div>

                            <div className="text-left sm:text-right shrink-0 flex sm:flex-col justify-between sm:justify-start items-center sm:items-end border-t sm:border-t-0 border-white/5 pt-1.5 sm:pt-0 gap-1.5">
                              <span className={`text-xs font-mono font-extrabold ${isExpense ? 'text-[#10b981]' : 'text-emerald-400'}`}>
                                Rs. {log.amount.toFixed(2)}
                              </span>
                              <span className="text-[8.5px] text-neutral-500 font-mono block">
                                {new Date(log.timestamp).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {auditSubTab === 'member_activity' && (
                <div className="space-y-4">
                  {/* Informational Guidance bar */}
                  <div className="bg-[#10b981]/5 border border-[#10b981]/15 p-3 rounded-2xl flex items-start gap-2.5 text-neutral-400 text-[10.5px] leading-relaxed">
                    <Shield className="w-5 h-5 text-[#10b981] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-white">Live User Interaction Telemetry:</strong> Search and click any registered employee in the left checklist to fetch their session interactions, action traces, and absolute mouse-click registries.
                    </div>
                  </div>

                  {/* Operational Dashboard Container */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                    {/* LEFT PANEL: Member list Directory (2 columns) */}
                    <div className="lg:col-span-2 space-y-3 flex flex-col">
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Search user by name, email, or unique ID..."
                          value={memberSearchQuery}
                          onChange={(e) => setMemberSearchQuery(e.target.value)}
                          className="w-full text-xs bg-slate-950 border border-white/5 hover:border-white/10 focus:border-[#10b981]/30 focus:outline-none rounded-xl py-2 px-3.5 pl-9 text-slate-200 placeholder-neutral-500 transition-colors font-sans"
                        />
                        <span className="absolute left-3.5 top-2.5 text-neutral-500">
                          <Search className="w-3.5 h-3.5" />
                        </span>
                        {memberSearchQuery && (
                          <button
                            onClick={() => setMemberSearchQuery('')}
                            className="absolute right-3.5 top-2.5 text-neutral-400 hover:text-white text-xs font-bold"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="bg-slate-950 border border-white/5 rounded-2xl p-2.5 max-h-[385px] overflow-y-auto space-y-1.5">
                        {(() => {
                          const query = memberSearchQuery.toLowerCase();
                          const matchedMembers = members.filter(
                            m =>
                              m.role !== 'super_admin' &&
                              (m.name.toLowerCase().includes(query) ||
                               m.email.toLowerCase().includes(query) ||
                               m.uniqueId.toLowerCase().includes(query) ||
                               m.id.toLowerCase().includes(query))
                          );

                          if (matchedMembers.length === 0) {
                            return (
                              <p className="py-8 text-center text-xs text-neutral-500 font-mono italic">
                                No registered members match query filter.
                              </p>
                            );
                          }

                          return matchedMembers.map(m => {
                            const isSelected = selectedMemberId === m.id;
                            // Precalculate user actions count
                            const logMatches = auditLogs.filter(
                              log => log.userId === m.id || log.userName.toLowerCase() === m.name.toLowerCase()
                            );
                            const logsCount = logMatches.length;

                            return (
                              <button
                                key={m.id}
                                onClick={() => {
                                  setSelectedMemberId(m.id);
                                }}
                                className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 font-sans cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#10b981]/10 border-[#10b981]/35 shadow-lg shadow-[#10b981]/5'
                                    : 'bg-slate-900/40 border-white/5 hover:bg-slate-900/80 hover:border-white/10'
                                }`}
                              >
                                <div className="min-w-0 flex-1 flex items-center gap-2.5 text-left">
                                  <div className={`h-7.5 w-7.5 rounded-lg ${m.avatarColor || 'bg-slate-800'} text-white font-black text-[10px] flex items-center justify-center shrink-0 border border-white/10 shadow-sm`}>
                                    {m.initials || m.name.substring(0, 2).toUpperCase()}
                                  </div>
                                  <div className="min-w-0 flex-1 text-left">
                                    <h5 className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                                      {m.name}
                                    </h5>
                                    <p className="text-[9.2px] text-neutral-400 font-mono truncate">{m.uniqueId} • <span className="capitalize">{m.role}</span></p>
                                  </div>
                                </div>

                                <div className="text-right shrink-0 flex items-center gap-1.5">
                                  <span className={`inline-block px-1.5 py-0.3 text-[8px] font-extrabold font-mono rounded ${
                                    logsCount > 0 
                                      ? 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/15 font-bold' 
                                      : 'bg-neutral-800/40 text-neutral-500 border border-white/5'
                                  }`}>
                                    {logsCount} actions
                                  </span>
                                  <ChevronRight className={`w-3 h-3 ${isSelected ? 'text-[#10b981]' : 'text-neutral-500'}`} />
                                </div>
                              </button>
                            );
                          });
                        })()}
                      </div>
                    </div>

                    {/* RIGHT PANEL: Live Selected Telemetry Detail Stream (3 columns) */}
                    <div className="lg:col-span-3">
                      {(() => {
                        const m = members.find(mbr => mbr.id === selectedMemberId);
                        if (!m) {
                          return (
                            <div className="h-full min-h-[385px] rounded-2xl border border-dashed border-white/5 bg-slate-950/40 flex flex-col items-center justify-center p-6 text-center">
                              <MousePointerClick className="w-10 h-10 text-neutral-600 mb-3 animate-pulse" />
                              <h4 className="text-xs font-bold text-neutral-300">No Member Profile Selected</h4>
                              <p className="text-[10px] text-neutral-500 max-w-[260px] leading-relaxed mt-1">
                                Click or search for a system member in the Directory checklist panel to analyze their absolute click interactions, active hours, and transaction traces.
                              </p>
                            </div>
                          );
                        }

                        // Calculate user telemetry logs
                        const userLogs = auditLogs.filter(
                          log => log.userId === m.id || log.userName.toLowerCase() === m.name.toLowerCase()
                        );

                        // Category partitioning
                        const interactionClicks = userLogs.filter(log => log.action.toLowerCase().includes('clicked'));
                        const administrativeOps = userLogs.filter(log => !log.action.toLowerCase().includes('clicked'));

                        const timelineToRender = activityFilter === 'clicks'
                          ? interactionClicks
                          : activityFilter === 'actions'
                          ? administrativeOps
                          : userLogs;

                        const clicksCount = interactionClicks.length;
                        const newestLog = userLogs[0];

                        return (
                          <div className="bg-slate-950 border border-white/5 rounded-2xl p-4.5 space-y-4 animate-fadeIn">
                            {/* Member Card Grid header */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                              <div className="flex items-center gap-3 text-left">
                                <div className={`h-11 w-11 rounded-xl ${m.avatarColor || 'bg-slate-800'} text-white font-extrabold text-sm flex items-center justify-center shrink-0 border border-white/10 shadow`}>
                                  {m.initials || m.name.substring(0, 2).toUpperCase()}
                                </div>
                                <div className="text-left min-w-0">
                                  <h4 className="text-xs font-sans font-black text-white uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
                                    {m.name}
                                    <span className={`text-[7.5px] font-mono px-1 rounded uppercase shrink-0 border ${
                                      m.status === 'active' 
                                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/15' 
                                        : 'bg-rose-500/10 text-rose-400 border-rose-500/15'
                                    }`}>
                                      {m.status}
                                    </span>
                                  </h4>
                                  <p className="text-[9.5px] text-neutral-400 font-mono mt-0.5 truncate">{m.email}</p>
                                  <p className="text-[9.2px] text-neutral-500 font-mono mt-0.5 flex flex-wrap gap-x-2">
                                    <span>ID: <strong className="text-[#10b981]">{m.uniqueId}</strong></span>
                                    <span>•</span>
                                    <span>Role: <strong className="text-neutral-400 capitalize">{m.role}</strong></span>
                                    <span>•</span>
                                    <span>Added: <strong className="text-indigo-400">{m.joinDate}</strong></span>
                                  </p>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  const textPayload = JSON.stringify(userLogs, null, 2);
                                  handleCopy('export-json', textPayload);
                                }}
                                className="px-2.5 py-1.5 bg-slate-900 border border-white/5 hover:border-[#10b981]/25 hover:bg-slate-950 text-neutral-400 hover:text-white rounded-lg text-[9px] font-mono flex items-center gap-1 transition-all cursor-pointer uppercase font-bold shrink-0 self-start sm:self-auto"
                              >
                                {copiedText === 'export-json' ? (
                                  <>
                                    <CheckCircle className="w-3 h-3 text-[#10b981]" /> Copied!
                                  </>
                                ) : (
                                  <>
                                    <Download className="w-3 h-3" /> Export JSON
                                  </>
                                )}
                              </button>
                            </div>

                            {/* Aggregative KPIs dashboardlets */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-left font-sans">
                              <div className="bg-slate-900/50 border border-white/5 p-2 rounded-xl text-left">
                                <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Total Operations</span>
                                <strong className="text-sm font-sans text-white block mt-0.5">{userLogs.length}</strong>
                              </div>
                              <div className="bg-slate-900/50 border border-white/5 p-2 rounded-xl text-left">
                                <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest block font-bold font-mono">Button Clicks</span>
                                <strong className="text-sm font-sans text-[#10b981] block mt-0.5">{clicksCount}</strong>
                              </div>
                              <div className="bg-slate-900/50 border border-white/5 p-2 rounded-xl text-left col-span-2 sm:col-span-1">
                                <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Recent Heartbeat</span>
                                <strong className="text-[9.5px] font-mono text-indigo-400 block truncate mt-1">
                                  {newestLog ? new Date(newestLog.timestamp).toLocaleTimeString() : 'No server pulse'}
                                </strong>
                              </div>
                            </div>

                            {/* Inner Filter buttons */}
                            <div className="flex bg-slate-900/80 p-0.5 rounded-lg border border-white/5 text-[9px] font-mono max-w-fit select-none">
                              <button
                                onClick={() => setActivityFilter('all')}
                                className={`px-2 py-1 rounded transition-all cursor-pointer ${
                                  activityFilter === 'all'
                                    ? 'bg-[#10b981]/15 text-[#10b981] font-black'
                                    : 'text-neutral-400 hover:text-white'
                                }`}
                              >
                                All Interactions ({userLogs.length})
                              </button>
                              <button
                                onClick={() => setActivityFilter('clicks')}
                                className={`px-2 py-1 rounded transition-all cursor-pointer ${
                                  activityFilter === 'clicks'
                                    ? 'bg-[#10b981]/15 text-[#10b981] font-black'
                                    : 'text-neutral-400 hover:text-white'
                                }`}
                              >
                                Clicks Tracked ({clicksCount})
                              </button>
                              <button
                                onClick={() => setActivityFilter('actions')}
                                className={`px-2 py-1 rounded transition-all cursor-pointer ${
                                  activityFilter === 'actions'
                                    ? 'bg-[#10b981]/15 text-[#10b981] font-black'
                                    : 'text-neutral-400 hover:text-white'
                                }`}
                              >
                                Groups & Security ({userLogs.length - clicksCount})
                              </button>
                            </div>

                            {/* Feed Timeline Scroll frame */}
                            <div className="space-y-3.5 max-h-[290px] overflow-y-auto pr-1">
                              {timelineToRender.length === 0 ? (
                                <p className="py-12 bg-slate-900/20 rounded-2xl border border-white/5 text-center text-xs font-mono text-neutral-500 italic">
                                  No transaction or interaction click history found for selection.
                                </p>
                              ) : (
                                timelineToRender.map((log) => {
                                  const isClick = log.action.toLowerCase().includes('clicked');
                                  const isAuth = log.category === 'auth';
                                  const isMgt = log.category === 'member_management';

                                  return (
                                    <div 
                                      key={log.id}
                                      className="relative pl-5.5 border-l border-white/10 group last:pb-1"
                                    >
                                      {/* Timeline dot custom coloring */}
                                      <span className={`absolute -left-1 w-2.5 h-2.5 rounded-full border border-slate-950 transition-all group-hover:scale-125 ${
                                        isAuth
                                          ? 'bg-[#10b981] shadow-lg shadow-[#10b981]/10'
                                          : isMgt
                                          ? 'bg-indigo-400 shadow-lg shadow-indigo-400/10'
                                          : isClick
                                          ? 'bg-amber-400 shadow-lg shadow-amber-400/10'
                                          : 'bg-neutral-500'
                                      }`} />

                                      {/* Log Entry display box */}
                                      <div className="p-2.5 bg-slate-900/40 hover:bg-slate-900/80 rounded-xl border border-white/5 text-left text-xs text-neutral-100 flex flex-col gap-1 transition-all">
                                        <div className="flex justify-between items-center text-[8.5px] font-mono text-neutral-500">
                                          <span className="flex items-center gap-1">
                                            <Calendar className="w-2.5 h-2.5" />
                                            {new Date(log.timestamp).toLocaleDateString()} • {new Date(log.timestamp).toLocaleTimeString()}
                                          </span>
                                          <span className={`px-1 rounded text-[7.5px] font-black border ${
                                            isAuth
                                              ? 'text-[#10b981] border-[#10b981]/10 bg-[#10b981]/5'
                                              : isMgt
                                              ? 'text-indigo-400 border-indigo-400/10 bg-indigo-400/5'
                                              : 'text-amber-400 border-amber-400/15 bg-amber-400/5'
                                          }`}>
                                            {log.category.toUpperCase()}
                                          </span>
                                        </div>
                                        <p className="text-neutral-300 leading-normal font-sans text-left">{log.action}</p>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          );
        })()}

        {/* TAB D: INTERACTIVE NATIVE COMPILATION BINARY GUIDES */}
        {adminTab === 'compilation' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            
            {/* Guide introduction */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Pradeep Compiled Binaries</h3>
              <p className="text-[10px] text-neutral-400 leading-relaxed mt-0.5">Interactive code assets deployment compilation procedures for Production approval.</p>
            </div>

            {/* Platform Sub-Tabs */}
            <div className="flex border-b border-white/5 pb-1 select-none">
              <button
                onClick={() => setCompileSubTab('web_deploy')}
                className={`flex-1 py-1 text-center text-[10px] font-bold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
                  compileSubTab === 'web_deploy' ? 'border-[#10b981] text-[#10b981]' : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                🌐 Web SaaS
              </button>
              <button
                onClick={() => setCompileSubTab('android_build')}
                className={`flex-1 py-1 text-center text-[10px] font-bold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
                  compileSubTab === 'android_build' ? 'border-[#10b981] text-[#10b981]' : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                🤖 Android AAB
              </button>
              <button
                onClick={() => setCompileSubTab('ios_build')}
                className={`flex-1 py-1 text-center text-[10px] font-bold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
                  compileSubTab === 'ios_build' ? 'border-[#10b981] text-[#10b981]' : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                🍏 Apple iOS
              </button>
            </div>

            {/* SUB-VIEW 1: WEB DISPATCH */}
            {compileSubTab === 'web_deploy' && (
              <div className="space-y-3 animate-fadeIn">
                <div className="p-3.5 bg-slate-950 border border-white/5 rounded-2xl text-[11px] space-y-2 font-mono">
                  <span className="text-[9px] text-[#10b981] uppercase font-bold block">1. Build static production assets</span>
                  <div className="p-2.5 bg-slate-900 rounded-xl relative flex justify-between items-center text-xs">
                    <code className="text-indigo-400">npm run build</code>
                    <button 
                      onClick={() => handleCopy('web_build', 'npm run build')}
                      className="text-[9px] font-mono text-[#10b981] hover:underline"
                    >
                      {copiedText === 'web_build' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[10px] leading-relaxed text-neutral-400 font-sans pt-1">
                    This triggers Vite compilation to compress and aggregate all modules, outputting optimized bundles into the client directory <span className="text-white font-mono">/dist</span>.
                  </p>
                </div>

                <div className="p-4 bg-slate-950 border border-white/5 rounded-2xl text-[11px] space-y-2.5">
                  <span className="text-[9px] font-mono font-bold text-[#10b981] uppercase block">2. Standalone Node.js deployment</span>
                  <p className="text-[11.5px] leading-relaxed text-neutral-300">
                    If deploying with a custom full-stack backend (e.g. Express), compile backend server TS assets and startup cleanly:
                  </p>
                  
                  <div className="pt-2 space-y-1 font-mono text-[10px] text-neutral-400 leading-relaxed">
                    <p>• Install dependencies: <code className="text-white bg-slate-900 px-1 rounded">npm install --production</code></p>
                    <p>• Boot server: <code className="text-white bg-slate-900 px-1 rounded">npm start</code></p>
                    <p>• Default Port: <span className="text-emerald-400 font-bold">3000</span> (mandatory container ingress target)</p>
                  </div>

                  <p className="text-[10px] text-neutral-500 italic font-sans pt-1">
                    Suitable for Google Cloud Run, AWS Elastic Beanstalk, Docker containerization, or standalone Nginx reverse proxies.
                  </p>
                </div>
              </div>
            )}

            {/* SUB-VIEW 2: ANDROID Gradle BUILD */}
            {compileSubTab === 'android_build' && (
              <div className="space-y-3.5 animate-fadeIn">
                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-2">
                  <span className="text-[9px] font-mono font-bold text-emerald-400 uppercase block">1. Capacitor Node Setup</span>
                  <p className="text-[10.5px] leading-relaxed text-neutral-300">
                    Wrap standard JS modules inside native Kotlin containers:
                  </p>
                  <div className="space-y-1 text-[10px] font-mono p-3 bg-slate-900 rounded-xl leading-relaxed text-neutral-400">
                    <p>• Add target: <code className="text-white select-all">npx cap add android</code></p>
                    <p>• Sync assets: <code className="text-white select-all">npx cap sync android</code></p>
                    <p>• Launch code: <code className="text-white select-all">npx cap open android</code></p>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-2">
                  <span className="text-[9px] font-mono font-bold text-emerald-400 uppercase block">2. Signing Keystore Keystore generation</span>
                  <p className="text-[10.5px] leading-relaxed text-neutral-300">
                    Execute in console to generate custom release cryptographic signature file:
                  </p>
                  <div className="p-3 bg-slate-900 rounded-xl relative flex justify-between items-start font-mono text-[9px]">
                    <code className="text-indigo-400 leading-relaxed block break-all">
                      keytool -genkeypair -v -keystore release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias food_splitter_alias
                    </code>
                    <button 
                      onClick={() => handleCopy('keystore', 'keytool -genkeypair -v -keystore release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias food_splitter_alias')}
                      className="text-[9px] text-[#10b981] hover:underline shrink-0 ml-1.5"
                    >
                      {copiedText === 'keystore' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-1.5">
                  <span className="text-[9px] font-mono font-bold text-[#10b981] uppercase block">3. Play Store Compilation Steps</span>
                  <div className="text-[10.5px] text-neutral-400 leading-relaxed font-sans space-y-1.5">
                    <p>Step A: Open <strong className="text-white font-mono">android/</strong> directory cleanly inside Android Studio.</p>
                    <p>Step B: Open Gradle properties and targeting SDK to <strong className="text-white">API level 34</strong>.</p>
                    <p>Step C: Navigate to <strong className="text-white">Build &gt; Generate Signed Bundle / APK</strong>.</p>
                    <p>Step D: Select your generated JKS keystore, and download optimized release binary <strong className="text-emerald-400">app-release.aab</strong> to distribute on the Google Play Developer Console.</p>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-VIEW 3: Apple iOS XCODE ARCHIVE */}
            {compileSubTab === 'ios_build' && (
              <div className="space-y-3.5 animate-fadeIn">
                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-2">
                  <span className="text-[9px] font-mono font-bold text-cyan-400 uppercase block">1. Xcode workspace assembly</span>
                  <p className="text-[10.5px] leading-relaxed text-neutral-300">
                    Assemble native Swift CocoaPods files on a macOS development node:
                  </p>
                  <div className="space-y-1 text-[10px] font-mono p-3 bg-slate-900 rounded-xl leading-relaxed text-neutral-400">
                    <p>• Install Pods: <code className="text-white">sudo gem install cocoapods</code></p>
                    <p>• Setup target: <code className="text-white">npx cap add ios</code></p>
                    <p>• Sync assets: <code className="text-white">npx cap sync ios</code></p>
                    <p>• Launch Xcode: <code className="text-white">npx cap open ios</code></p>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-2">
                  <span className="text-[9px] font-mono font-bold text-cyan-400 uppercase block">2. Distribution Signing & Signing Profile</span>
                  <div className="text-[10.5px] text-neutral-300 font-sans leading-relaxed space-y-1.5">
                    <p>• Inside Xcode, load the workspace bundle configuration (<strong className="text-white">App.xcworkspace</strong>).</p>
                    <p>• Select Root node targets and navigate to <span className="text-indigo-400 font-semibold font-sans">Signing &amp; Capabilities</span>.</p>
                    <p>• Enable <strong className="text-white">"Automatically manage signing"</strong> and select your verified Apple Developer workspace Team profile.</p>
                    <p>• Set your distinct <span className="text-white font-mono">Bundle Identifier</span> (e.g. `com.americansystem.foodsharing`).</p>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-1.5">
                  <span className="text-[9px] font-mono font-bold text-[#10b981] uppercase block">3. Archive and Submission</span>
                  <div className="text-[10.5px] text-neutral-400 leading-relaxed font-sans space-y-1.5">
                    <p>Step A: Target destination scheme picker set to <strong className="text-white">"Any iOS Device (arm64)"</strong>.</p>
                    <p>Step B: Run compiler validation via <strong className="text-white">Product &gt; Archive</strong>.</p>
                    <p>Step C: Once compiled archives are successfully generated, tap <strong className="text-cyan-400">"Distribute App"</strong> inside Xcode Organizer to upload binaries cleanly to App Store Connect.</p>
                  </div>
                </div>
              </div>
            )}

          </motion.div>
        )}

      </div>

    </div>
  );
}
