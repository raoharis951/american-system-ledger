import React, { useState } from 'react';
import { Expense, Member, Debt, MemberBalance, ActivityLog, UserRole } from '../types';
import { calculateBalances, calculateSingleExpenseShares } from '../utils/finance';
import { secureQueryBalancesAndDebts, secureQueryExpenses, getAuditLogs } from '../utils/security';
import { 
  TrendingUp, 
  Sparkles, 
  CheckCircle2, 
  ArrowUpRight, 
  ArrowDownRight, 
  Award, 
  Calendar, 
  ShieldAlert,
  ClipboardList,
  UtensilsCrossed,
  UserCheck,
  Percent,
  Copy,
  Share2,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DashboardProps {
  expenses: Expense[];
  members: Member[];
  onSettlementQuickAction: (debt: Debt) => void;
  currentUserLinkedId: string;
  currentUserRole: UserRole;
}

export default function Dashboard({
  expenses,
  members,
  onSettlementQuickAction,
  currentUserLinkedId,
  currentUserRole,
}: DashboardProps) {
  const [activeChartTab, setActiveChartTab] = useState<'net' | 'spending'>('net');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const me = members.find(m => m.id === currentUserLinkedId);
  const myUniqueId = me?.uniqueId || (me ? (me.name.substring(0, 3).toUpperCase() + '10000') : 'GST99999');

  const handleCopy = () => {
    navigator.clipboard.writeText(myUniqueId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    const shareMsg = `Join my American System Food Expense Splitter team! Here is my Unique User ID: ${myUniqueId}`;
    navigator.clipboard.writeText(shareMsg);
    setShared(true);
    setTimeout(() => setShared(false), 3000);
  };

  const isAdmin = currentUserRole === 'super_admin' || currentUserRole === 'group_admin';

  // Enforce access control query filters
  const securedExpenses = secureQueryExpenses(expenses, currentUserRole, currentUserLinkedId);
  const { balances: securedBalances, debts: securedDebts } = secureQueryBalancesAndDebts(
    expenses,
    members,
    currentUserRole,
    currentUserLinkedId
  );

  // Time-frame Aggregations (Operating over filtered secured expenses dataset)
  const getTodayExpenses = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    return securedExpenses
      .filter((e) => e.date === todayStr)
      .reduce((sum, e) => sum + e.amount, 0);
  };

  const getWeeklyExpenses = () => {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return securedExpenses
      .filter((e) => new Date(e.date) >= oneWeekAgo)
      .reduce((sum, e) => sum + e.amount, 0);
  };

  const getMonthlyExpenses = () => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return securedExpenses
      .filter((e) => new Date(e.date) >= startOfMonth)
      .reduce((sum, e) => sum + e.amount, 0);
  };

  const todayTotal = getTodayExpenses();
  const weeklyTotal = getWeeklyExpenses();
  const monthlyTotal = getMonthlyExpenses();

  // Find maximum net balance for scaling chart coordinates
  const maxBalanceAbs = Math.max(...securedBalances.map((b) => Math.abs(b.netBalance)), 100);

  // Attendance metrics for standard members
  const totalMealsLogged = expenses.filter(e => e.category !== 'Settlement').length;
  const mealsAttended = expenses.filter(e => e.category !== 'Settlement' && e.presentMembers.includes(currentUserLinkedId)).length;
  const mealsMissed = totalMealsLogged - mealsAttended;
  const attendancePercentage = totalMealsLogged > 0 ? Math.round((mealsAttended / totalMealsLogged) * 100) : 100;

  // Retrieve security logs for the Admin
  const adminAuditLogs = getAuditLogs().slice(0, 5); // Limit to top 5 recent triggers

  // Get current user's personalized profile details
  const myBalanceDetails = securedBalances.find(b => b.id === currentUserLinkedId);

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-5 bg-slate-950 pb-20">
      
      {/* Header Branding Panel */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
            AMERICAN SYSTEM
          </span>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            {isAdmin ? 'System console' : 'Personal Dashboard'}
          </h2>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            {isAdmin 
              ? 'All metrics and system-wide handoffs' 
              : 'Personal splits, owes, and attendance rates'
            }
          </p>
        </div>
      </div>

      {/* Profile & Unique User ID Identity Widget */}
      <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[#10b981] to-indigo-500 flex items-center justify-center text-white ring-2 ring-[#10b981]/15">
            <span className="text-xs font-black">{me?.initials || 'ME'}</span>
          </div>
          <div>
            <span className="text-[9px] font-mono tracking-wider text-neutral-500 uppercase font-bold">My Network Identity</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <h3 className="text-sm font-extrabold text-white">{me?.name || 'User Profile'}</h3>
            </div>
            <p className="text-[10px] text-neutral-400 font-mono">{me?.email}</p>
          </div>
        </div>

        <div className="bg-slate-950 border border-white/5 rounded-xl p-2.5 flex items-center justify-between sm:justify-start gap-4">
          <div className="space-y-0.5 min-w-[120px]">
            <span className="block text-[8px] font-mono text-neutral-500 uppercase font-black">My User ID</span>
            <span className="block text-xs font-mono font-bold text-white tracking-widest bg-white/5 px-2 py-0.5 rounded border border-white/5 mt-0.5">
              {myUniqueId}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleCopy}
              className="h-8 w-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/20 hover:border-emerald-500 flex items-center justify-center text-emerald-400 cursor-pointer transition-all active:scale-95"
              title="Copy ID"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={handleShare}
              className="h-8 w-8 rounded-lg bg-indigo-500/10 hover:bg-indigo-500 hover:text-white border border-indigo-500/20 hover:border-indigo-500 flex items-center justify-center text-indigo-400 cursor-pointer transition-all active:scale-95"
              title="Share ID"
            >
              {shared ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Bento Aggregate Spend Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 flex flex-col justify-between shadow-lg">
          <span className="text-[9px] font-mono text-neutral-400 uppercase">
            {isAdmin ? 'Today Spend' : 'My Split Today'}
          </span>
          <span className="text-sm font-extrabold text-white mt-1">Rs.{todayTotal}</span>
          <span className="text-[8px] text-neutral-500 mt-2">
            {isAdmin ? 'All ledger logs' : 'My share value'}
          </span>
        </div>

        <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 flex flex-col justify-between shadow-lg">
          <span className="text-[9px] font-mono text-neutral-400 uppercase">
            {isAdmin ? 'Weekly Spend' : 'My Split Weekly'}
          </span>
          <span className="text-sm font-extrabold text-white mt-1">Rs.{weeklyTotal}</span>
          <span className="text-[8px] text-emerald-400 font-medium mt-2 flex items-center gap-0.5">
            <TrendingUp className="w-2.5 h-2.5" /> Synchronized
          </span>
        </div>

        <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 flex flex-col justify-between shadow-lg">
          <span className="text-[9px] font-mono text-neutral-400 uppercase">
            {isAdmin ? 'Monthly Total' : 'My Split Monthly'}
          </span>
          <span className="text-sm font-extrabold text-[#10b981] mt-1">Rs.{monthlyTotal}</span>
          <span className="text-[8px] text-neutral-500 mt-2">
            {isAdmin ? 'Group total sum' : 'My total contribution'}
          </span>
        </div>
      </div>

      {/* RENDER VIEW FOR ADMIN: Full global financial distribution chart */}
      {isAdmin && (
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h4 className="text-xs font-bold text-white tracking-wide">Financial Distribution</h4>
              <p className="text-[10px] text-neutral-400">Individual credits & debits (Rs.)</p>
            </div>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-white/5">
              <button
                onClick={() => setActiveChartTab('net')}
                className={`px-2.5 py-1 text-[9px] rounded-md font-bold transition-all ${
                  activeChartTab === 'net' 
                    ? 'bg-emerald-500 text-slate-950 shadow-md' 
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Balances
              </button>
              <button
                onClick={() => setActiveChartTab('spending')}
                className={`px-2.5 py-1 text-[9px] rounded-md font-bold transition-all ${
                  activeChartTab === 'spending' 
                    ? 'bg-emerald-500 text-slate-950 shadow-md' 
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Paid
              </button>
            </div>
          </div>

          <div className="h-44 flex items-end justify-between py-2 px-1 relative overflow-x-auto">
            {activeChartTab === 'net' && (
              <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-white/10 z-0"></div>
            )}

            {securedBalances.map((b) => {
              const isCurrentUser = b.id === currentUserLinkedId;
              let displayHeightPercent = 0;
              let fillClass = 'fill-indigo-500';
              let labelText = '';

              const assocMember = members.find((m) => m.id === b.id);
              const friendlyName = assocMember ? assocMember.name : b.name;

              if (activeChartTab === 'net') {
                displayHeightPercent = (Math.abs(b.netBalance) / maxBalanceAbs) * 35;
                if (b.netBalance > 0.1) {
                  fillClass = 'fill-emerald-500';
                  labelText = `+${Math.round(b.netBalance)}`;
                } else if (b.netBalance < -0.1) {
                  fillClass = 'fill-rose-500';
                  labelText = `-${Math.round(Math.abs(b.netBalance))}`;
                } else {
                  fillClass = 'fill-neutral-600';
                  labelText = '0';
                }
              } else {
                const maxPaid = Math.max(...securedBalances.map((bl) => bl.totalPaid), 1000);
                displayHeightPercent = (b.totalPaid / maxPaid) * 70;
                fillClass = 'fill-indigo-500';
                labelText = `${Math.round(b.totalPaid)}`;
              }

              return (
                <div key={b.id} className="flex-1 min-w-[50px] flex flex-col items-center group relative z-10 font-sans">
                  <svg className="w-10 h-28" viewBox="0 0 40 100">
                    <g>
                      {activeChartTab === 'net' ? (
                        b.netBalance >= 0 ? (
                          <rect
                            x="10"
                            y={50 - displayHeightPercent}
                            width="20"
                            height={displayHeightPercent}
                            rx="4"
                            className={`${fillClass} transition-all duration-300 hover:opacity-85`}
                          />
                        ) : (
                          <rect
                            x="10"
                            y="50"
                            width="20"
                            height={displayHeightPercent}
                            rx="4"
                            className={`${fillClass} transition-all duration-300 hover:opacity-85`}
                          />
                        )
                      ) : (
                        <rect
                          x="10"
                          y={90 - displayHeightPercent}
                          width="20"
                          height={displayHeightPercent}
                          rx="4"
                          className={`${fillClass} transition-all duration-300 hover:opacity-85`}
                        />
                      )}
                    </g>
                  </svg>

                  <span className="text-[8.5px] font-mono font-bold text-white absolute -top-1">
                    {labelText === '0' ? '0' : `Rs.${labelText}`}
                  </span>

                  <span className="text-[9.5px] font-bold mt-1 text-neutral-400 max-w-[45px] truncate">
                    {friendlyName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* RENDER VIEW FOR MEMBER: Personalized stats, credit columns and meal counters */}
      {!isAdmin && (
        <div className="grid grid-cols-2 gap-3.5">
          {/* Circular Attendance Card */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
            <div className="flex items-center gap-1.5 text-neutral-400">
              <UserCheck className="w-4.5 h-4.5 text-emerald-400" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider">My Attendance</span>
            </div>
            
            <div className="py-4 flex items-center justify-center relative">
              {/* Semi-ring indicator */}
              <div className="relative h-16 w-16 flex items-center justify-center">
                <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="stroke-neutral-800"
                    strokeWidth="3.5"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="stroke-emerald-400"
                    strokeWidth="3.5"
                    strokeDasharray={`${attendancePercentage}, 100`}
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="text-xs font-black text-white">{attendancePercentage}%</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[10px] font-mono text-neutral-400">
              <span>Ate: <strong>{mealsAttended} days</strong></span>
              <span>Missed: <strong>{mealsMissed} days</strong></span>
            </div>
          </div>

          {/* Personal Balance Card */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
            <div className="flex items-center gap-1.5 text-neutral-400">
              <UtensilsCrossed className="w-4.5 h-4.5 text-indigo-400" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider">My Standing</span>
            </div>

            {myBalanceDetails && (
              <div className="space-y-1 my-3">
                <span className="text-[9px] text-neutral-500 block uppercase">Net Offset Balance</span>
                <h3 className={`text-xl font-bold font-mono ${
                  myBalanceDetails.netBalance > 0.1 
                    ? 'text-emerald-400' 
                    : myBalanceDetails.netBalance < -0.1 
                      ? 'text-rose-400' 
                      : 'text-neutral-400'
                }`}>
                  {myBalanceDetails.netBalance > 0.1 ? '+' : ''}
                  Rs.{Math.round(myBalanceDetails.netBalance)}
                </h3>
                <span className="text-[8.5px] text-neutral-400 leading-relaxed block">
                  {myBalanceDetails.netBalance > 0.1 
                    ? 'You are due to receive reimbursements.' 
                    : myBalanceDetails.netBalance < -0.1 
                      ? 'Please settle outstanding bills below.' 
                      : 'Your splits are completely balanced.'
                  }
                </span>
              </div>
            )}

            <div className="flex justify-between items-center text-[9px] text-neutral-500 pt-1.5 border-t border-white/5">
              <span>Paid: Rs.{Math.round(myBalanceDetails?.totalPaid || 0)}</span>
              <span>Consumed: Rs.{Math.round(myBalanceDetails?.totalConsumed || 0)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Settle Recommendations Section (Filtered securely based on user participation) */}
      <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h4 className="text-xs font-bold text-white tracking-wide">
              {isAdmin ? 'Global Settlements Tracking' : 'My Direct Reimbursements'}
            </h4>
          </div>
          <span className="text-[9px] font-mono text-neutral-500 uppercase font-semibold">
            {isAdmin ? 'All recommended handoffs' : 'Involving me only'}
          </span>
        </div>

        {securedDebts.length === 0 ? (
          <div className="bg-slate-950/60 border border-white/5 p-4 rounded-xl text-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto mb-2 opacity-80" />
            <p className="text-neutral-300 text-xs font-semibold">All Clear!</p>
            <p className="text-neutral-500 text-[10px] mt-0.5">
              {isAdmin ? 'Everyone is fully settled.' : 'You have no outstanding handoff recommendations.'}
            </p>
          </div>
         ) : (
          <div className="space-y-2.5">
            {securedDebts.map((debt, idx) => {
              const isRelevantToUser = debt.fromId === currentUserLinkedId || debt.toId === currentUserLinkedId;
              const isOwedByMe = debt.fromId === currentUserLinkedId;

              return (
                <div 
                  key={idx}
                  className={`p-3 rounded-xl border ${
                    isRelevantToUser 
                      ? 'bg-emerald-500/5 border-emerald-500/20' 
                      : 'bg-slate-950/60 border-white/5'
                  } flex justify-between items-center`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0 flex items-center justify-center h-8 w-8 rounded-full bg-slate-950 border border-white/10 text-[9px] font-black text-rose-450 uppercase">
                      {isOwedByMe ? 'PAY' : 'GET'}
                    </div>
                    <div>
                      <div className="flex items-center gap-1">
                        <strong className="text-xs text-white">
                          {debt.fromId === currentUserLinkedId ? 'You' : debt.fromName}
                        </strong>
                        <span className="text-[9px] text-neutral-400 font-mono">owes</span>
                        <strong className="text-xs text-emerald-400">
                          {debt.toId === currentUserLinkedId ? 'You' : debt.toName}
                        </strong>
                      </div>
                      <span className="text-xs font-bold text-white/90">Rs.{Math.round(debt.amount)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onSettlementQuickAction(debt)}
                    className="h-7 px-3 text-[10px] font-sans font-bold bg-[#10b981] hover:bg-emerald-400 text-slate-950 rounded-lg active:scale-95 transition-all cursor-pointer"
                  >
                    Settle Paid
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RENDER VIEW FOR ADMIN: General Members Financial Sheet and Audit Log */}
      {isAdmin ? (
        <>
          {/* Detailed Team Net Ledger */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-white px-1 tracking-wide uppercase">Roster Net Ledger</h4>
            <div className="space-y-2">
              {securedBalances.map((b) => {
                const isCreditor = b.netBalance > 0.1;
                const isZero = Math.abs(b.netBalance) < 0.1;
                const assocM = members.find((m) => m.id === b.id);
                const mColor = assocM?.avatarColor || 'bg-indigo-600';
                const initials = assocM?.initials || b.name.substring(0, 2).toUpperCase();

                return (
                  <div 
                    key={b.id} 
                    className="bg-slate-900/60 border border-white/5 p-3 rounded-xl flex items-center justify-between shadow-md"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-xs text-white ${mColor}`}>
                        {initials}
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-white flex items-center gap-1.5">
                          {b.name}
                          {b.id === currentUserLinkedId && (
                            <span className="text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1 py-0.5 rounded font-mono">YOU</span>
                          )}
                        </h5>
                        <div className="flex items-center gap-2 text-[10px] text-neutral-400 mt-0.5">
                          <span>Paid: Rs.{Math.round(b.totalPaid)}</span>
                          <span className="text-neutral-600">•</span>
                          <span>Consumed: Rs.{Math.round(b.totalConsumed)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      {isZero ? (
                        <span className="text-[11px] font-semibold text-neutral-500">Settle</span>
                      ) : isCreditor ? (
                        <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 justify-end">
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          +Rs.{Math.round(b.netBalance)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-rose-400 flex items-center gap-1 justify-end">
                          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                          -Rs.{Math.round(Math.abs(b.netBalance))}
                        </span>
                      )}
                      <p className="text-[8px] text-neutral-500 font-mono mt-0.5 uppercase tracking-wider">
                        {isZero ? 'balanced' : isCreditor ? 'will receive' : 'must pay'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Secure Admin User Activity Logs Audits */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-3.5">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
              <ClipboardList className="w-4.5 h-4.5 text-emerald-400" />
              <div>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">System Activity Audit Log</h4>
                <p className="text-[9px] text-neutral-500">Real-time security auditing trails</p>
              </div>
            </div>

            <div className="space-y-3">
              {adminAuditLogs.length === 0 ? (
                <p className="text-[10px] text-neutral-500 text-center py-2">No logging events captured.</p>
              ) : (
                adminAuditLogs.map((log) => {
                  const dateStr = new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  return (
                    <div key={log.id} className="text-xs flex items-start gap-2.5 bg-slate-950 p-2.5 rounded-xl border border-white/5 font-mono">
                      <span className="text-emerald-400 text-[10px] shrink-0 font-bold mt-0.5">[{dateStr}]</span>
                      <div className="space-y-0.5">
                        <p className="text-neutral-300 font-sans font-semibold text-[11px] leading-normal">{log.action}</p>
                        <p className="text-[8px] text-neutral-500">
                          Actor: {log.userName} • Category: <span className="text-indigo-400 font-bold uppercase">{log.category}</span>
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      ) : (
        /* Personalized User Directory link alert for standard members */
        <div className="bg-indigo-650/5 border border-indigo-600/15 p-4 rounded-xl flex items-start gap-3">
          <ShieldAlert className="w-4.5 h-4.5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="text-xs font-bold text-indigo-300 block">Query Restrictions Implemented</span>
            <p className="text-[10px] text-neutral-400 leading-relaxed">
              Standard user rules filter out credit distribution details. Only team contacts who are active in splits involving your profile are queryable.
            </p>
          </div>
        </div>
      )}

    </div>
  );
}
