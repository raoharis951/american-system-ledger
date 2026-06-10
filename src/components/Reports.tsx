import React, { useState, useEffect } from 'react';
import { Expense, Member, Debt, MemberBalance, UserRole } from '../types';
import { calculateBalances, calculateSingleExpenseShares } from '../utils/finance';
import { 
  Calendar, 
  TrendingDown, 
  ArrowUpRight, 
  ArrowDownRight, 
  RefreshCw, 
  BarChart2, 
  FileText,
  Search,
  Download,
  Award,
  Users,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Percent,
  SearchCode,
  DollarSign,
  TrendingUp,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { secureQueryExpenses, secureQuerySettlements, secureQueryBalancesAndDebts } from '../utils/security';

interface ReportsProps {
  expenses: Expense[];
  settlements: { id: string; fromName: string; toName: string; amount: number; date: string }[];
  members: Member[];
  currentUserRole: UserRole;
  currentUserLinkedId: string;
}

export default function Reports({ 
  expenses, 
  settlements, 
  members,
  currentUserRole,
  currentUserLinkedId
}: ReportsProps) {
  // Navigation tabs within Reports workspace
  const [activeTab, setActiveTab] = useState<'overview' | 'monthly' | 'yearly' | 'contributions' | 'relationships'>('overview');
  
  // Audience scope configuration (supports Admin persona spoofing or locked member sandbox)
  const [targetUserId, setTargetUserId] = useState<string>(currentUserLinkedId);
  
  // Date and Range controls
  const [reportRange, setReportRange] = useState<'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  
  // Selected targets for specifically scoped reports
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-06'); // default to June 2026
  const [selectedYear, setSelectedYear] = useState<string>('2026'); // default to 2026
  
  // Ledger searching and transactional filters
  const [searchTerm, setSearchTerm] = useState('');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'all' | 'expense' | 'settlement'>('all');
  const [ledgerPaidFilter, setLedgerPaidFilter] = useState<'all' | 'payer' | 'participant'>('all');
  const [p2pSearchQuery, setP2pSearchQuery] = useState('');

  const isAdmin = currentUserRole === 'super_admin' || currentUserRole === 'group_admin';

  // Lock targetUserId if simple member
  useEffect(() => {
    if (!isAdmin) {
      setTargetUserId(currentUserLinkedId);
    }
  }, [currentUserLinkedId, isAdmin]);

  // Synchronize start/end filter bounds based on selectors
  useEffect(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    if (reportRange === 'daily') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (reportRange === 'weekly') {
      const oneWeekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      setStartDate(oneWeekAgo.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (reportRange === 'monthly') {
      // Split June 2026 format ("2026-06")
      const [yearStr, monthStr] = selectedMonth.split('-');
      const y = parseInt(yearStr || '2026');
      const m = parseInt(monthStr || '06') - 1;
      const startOfMonth = new Date(y, m, 1);
      const endOfMonth = new Date(y, m + 1, 0);
      setStartDate(startOfMonth.toISOString().split('T')[0]);
      setEndDate(endOfMonth.toISOString().split('T')[0]);
    } else if (reportRange === 'yearly') {
      const y = parseInt(selectedYear || '2026');
      const startOfYear = new Date(y, 0, 1);
      const endOfYear = new Date(y, 11, 31);
      setStartDate(startOfYear.toISOString().split('T')[0]);
      setEndDate(endOfYear.toISOString().split('T')[0]);
    }
  }, [reportRange, selectedMonth, selectedYear]);

  // Retrieve current active target member info
  const isGlobalScope = targetUserId === 'global';
  const targetMember = members.find(m => m.id === targetUserId);
  const targetName = isGlobalScope ? 'Global (All Members)' : (targetMember ? targetMember.name : 'Unknown User');
  const targetNameLower = targetName.toLowerCase();

  // ----------------------------------------------------
  // TRANSACTIONAL DATA FILTERING
  // ----------------------------------------------------
  // Authenticated query filtering based on roles/privacy
  const securedExpenses = secureQueryExpenses(expenses, currentUserRole, currentUserLinkedId);
  const securedSettlements = secureQuerySettlements(settlements, currentUserRole, currentUserLinkedId, members);

  // Filter food expenses in active period
  const filteredExpenses = securedExpenses.filter((e) => {
    const dDate = new Date(e.date);
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    const matchesStart = !start || dDate >= start;
    const matchesEnd = !end || dDate <= end;
    
    // Privacy query bounds: If NOT global, restrict expenses visible to targetUser
    if (!isGlobalScope) {
      const parentInvolvement = e.payerId === targetUserId || e.presentMembers.includes(targetUserId);
      if (!parentInvolvement) return false;
    }
    return matchesStart && matchesEnd;
  });

  // Filter settlements in active period
  const filteredSettlements = securedSettlements.filter((s) => {
    const sDate = new Date(s.date);
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    const matchesStart = !start || sDate >= start;
    const matchesEnd = !end || sDate <= end;

    if (!isGlobalScope) {
      const isSender = (s?.fromName || '').toLowerCase() === targetNameLower;
      const isReceiver = (s?.toName || '').toLowerCase() === targetNameLower;
      if (!isSender && !isReceiver) return false;
    }
    return matchesStart && matchesEnd;
  });

  // ----------------------------------------------------
  // METRIC COMPUTATIONS FOR TARGET PERSONA
  // ----------------------------------------------------
  
  // Total Paid: Sum of entire Bill amount where target user was the payer
  const targetPaid = filteredExpenses
    .filter(e => isGlobalScope || e.payerId === targetUserId)
    .reduce((sum, e) => sum + e.amount, 0);

  // Total Spent: Target user's actual consumed food portion (shares) in this period
  const targetSpent = isGlobalScope 
    ? filteredExpenses.reduce((sum, e) => sum + e.amount, 0)
    : filteredExpenses.reduce((sum, e) => {
        const shares = calculateSingleExpenseShares(e);
        return sum + (shares[targetUserId] || 0);
      }, 0);

  // Total direct settlement payments sent by target user
  const settlementSent = filteredSettlements
    .filter(s => isGlobalScope || (s?.fromName || '').toLowerCase() === targetNameLower)
    .reduce((sum, s) => sum + s.amount, 0);

  // Total direct settlement payments received by target user
  const settlementReceived = filteredSettlements
    .filter(s => isGlobalScope || (s?.toName || '').toLowerCase() === targetNameLower)
    .reduce((sum, s) => sum + s.amount, 0);

  // Total amount contributed towards others (bills I paid where others ate)
  const targetContributedToOthers = isGlobalScope
    ? 0
    : filteredExpenses
        .filter(e => e.payerId === targetUserId)
        .reduce((sum, e) => {
          const selfPortion = calculateSingleExpenseShares(e)[targetUserId] || 0;
          return sum + (e.amount - selfPortion);
        }, 0);

  // Reconciled Current Outstanding Owes vs Receivable claims from period calculations
  // Running the overall mathematical balances algorithm over this filtered window
  const { balances: periodBalances, debts: periodDebts } = secureQueryBalancesAndDebts(
    filteredExpenses,
    members,
    currentUserRole,
    currentUserLinkedId
  );

  const targetPeriodBalance = periodBalances.find(b => b.id === targetUserId);
  
  // Total I owe to others (outstanding debt recommendation sum)
  const outstandingOwedToOthers = isGlobalScope 
    ? 0
    : periodDebts.filter(d => d.fromId === targetUserId).reduce((sum, d) => sum + d.amount, 0);

  // Total others owe to me (outstanding credit recommendation sum)
  const outstandingOwedToMe = isGlobalScope 
    ? 0
    : periodDebts.filter(d => d.toId === targetUserId).reduce((sum, d) => sum + d.amount, 0);

  // Settlement standing status verbal tag
  const getSettlementStatusDescription = () => {
    if (isGlobalScope) return 'Global Balance Shared';
    if (!targetPeriodBalance) return 'No Activity Logged';
    const net = targetPeriodBalance.netBalance + settlementSent - settlementReceived;
    if (Math.abs(net) < 1) return 'Fully Settled (Balanced)';
    if (net > 0) return `Net Creditor (Due to Receive Rs.${Math.round(net)})`;
    return `Net Debtor (Owes Rs.${Math.round(Math.abs(net))})`;
  };

  // ----------------------------------------------------
  // USER-WISE CONTRIBUTION (MUTUAL GIVING & RECEIVING) (VERY IMPORTANT)
  // ----------------------------------------------------
  // Calculate direct giving vs receiving values between Target user and other roster members
  const getContributionDetails = () => {
    if (isGlobalScope) return [];
    
    return members
      .filter(m => m.id !== targetUserId && m.role !== 'super_admin')
      .map(m => {
        const otherNameLower = m.name.toLowerCase();

        // 1. Money Target gave/funded to other member M:
        // - Food portions consumed by M on bills where Target paid
        const foodPortionsGiven = filteredExpenses
          .filter(e => e.payerId === targetUserId)
          .reduce((sum, e) => {
            const shares = calculateSingleExpenseShares(e);
            return sum + (shares[m.id] || 0);
          }, 0);

        // - Direct settlements transferred from Target to M
        const settlementsGiven = filteredSettlements
          .filter(s => (s?.fromName || '').toLowerCase() === targetNameLower && (s?.toName || '').toLowerCase() === otherNameLower)
          .reduce((sum, s) => sum + s.amount, 0);

        const totalMoneyIGave = foodPortionsGiven + settlementsGiven;

        // 2. Money other member M gave/funded to Target:
        // - Food portions consumed by Target on bills where M paid
        const foodPortionsReceived = filteredExpenses
          .filter(e => e.payerId === m.id)
          .reduce((sum, e) => {
            const shares = calculateSingleExpenseShares(e);
            return sum + (shares[targetUserId] || 0);
          }, 0);

        // - Direct settlements transferred from M to Target
        const settlementsReceivedAmt = filteredSettlements
          .filter(s => (s?.fromName || '').toLowerCase() === otherNameLower && (s?.toName || '').toLowerCase() === targetNameLower)
          .reduce((sum, s) => sum + s.amount, 0);

        const totalMoneyTheyGaveMe = foodPortionsReceived + settlementsReceivedAmt;

        return {
          id: m.id,
          name: m.name,
          initials: m.initials,
          avatarColor: m.avatarColor,
          iGave: totalMoneyIGave,
          theyGave: totalMoneyTheyGaveMe,
          net: totalMoneyIGave - totalMoneyTheyGaveMe // positive = I gave more, negative = they gave more
        };
      });
  };

  const contributionDetails = getContributionDetails();

  // Filter and search contribution profiles
  const searchedContributions = contributionDetails.filter(c => 
    p2pSearchQuery === '' || c.name.toLowerCase().includes(p2pSearchQuery.toLowerCase())
  );

  // ----------------------------------------------------
  // MEMBER-WISE EXPENSE RELATIONSHIPS (COMMUNAL SPENDING TOGETHER)
  // ----------------------------------------------------
  // Spends shared together: sum of ENTIRE bill amounts where both dined together
  const spentWithDetails = isGlobalScope 
    ? [] 
    : members
        .filter(m => m.id !== targetUserId && m.role !== 'super_admin')
        .map(m => {
          const jointBills = filteredExpenses.filter(e => 
            e.presentMembers.includes(targetUserId) && e.presentMembers.includes(m.id)
          );
          const totalSpentTogether = jointBills.reduce((sum, e) => sum + e.amount, 0);
          const sessionsCount = jointBills.length;

          return {
            id: m.id,
            name: m.name,
            spentWith: totalSpentTogether,
            sessions: sessionsCount,
            avatarColor: m.avatarColor,
            initials: m.initials
          };
        })
        .sort((a, b) => b.spentWith - a.spentWith);

  // ----------------------------------------------------
  // YEAR-WISE MONTHLY BREAKDOWN LIST & GRAPH DATA
  // ----------------------------------------------------
  const getYearlyBreakdownList = () => {
    const months = [
      { num: '01', short: 'Jan', full: 'January' },
      { num: '02', short: 'Feb', full: 'February' },
      { num: '03', short: 'Mar', full: 'March' },
      { num: '04', short: 'Apr', full: 'April' },
      { num: '05', short: 'May', full: 'May' },
      { num: '06', short: 'Jun', full: 'June' },
      { num: '07', short: 'Jul', full: 'July' },
      { num: '08', short: 'Aug', full: 'August' },
      { num: '09', short: 'Sep', full: 'September' },
      { num: '10', short: 'Oct', full: 'October' },
      { num: '11', short: 'Nov', full: 'November' },
      { num: '12', short: 'Dec', full: 'December' },
    ];

    const currentYearStr = selectedYear;

    return months.map(m => {
      const mStartStr = `${currentYearStr}-${m.num}-01`;
      const lastDay = new Date(parseInt(currentYearStr), parseInt(m.num), 0).getDate();
      const mEndStr = `${currentYearStr}-${m.num}-${String(lastDay).padStart(2, '0')}`;

      const msExpenses = securedExpenses.filter(e => e.date >= mStartStr && e.date <= mEndStr);
      const msSettles = securedSettlements.filter(s => s.date >= mStartStr && s.date <= mEndStr);

      // Period spent
      const mSpent = isGlobalScope
        ? msExpenses.reduce((sum, e) => sum + e.amount, 0)
        : msExpenses.reduce((sum, e) => sum + (calculateSingleExpenseShares(e)[targetUserId] || 0), 0);

      // Period paid
      const mPaid = msExpenses
        .filter(e => isGlobalScope || e.payerId === targetUserId)
        .reduce((sum, e) => sum + e.amount, 0);

      // Settlements
      const mSettled = msSettles
        .filter(s => isGlobalScope || (s?.fromName || '').toLowerCase() === targetNameLower || (s?.toName || '').toLowerCase() === targetNameLower)
        .reduce((sum, s) => sum + s.amount, 0);

      return {
        month: m.short,
        fullName: m.full,
        spent: mSpent,
        paid: mPaid,
        settles: mSettled,
        balance: mPaid - mSpent
      };
    });
  };

  const yearlyBreakdown = getYearlyBreakdownList();
  const yearlyGrandExpenseTotal = yearlyBreakdown.reduce((sum, m) => sum + m.spent, 0);
  const yearlyGrandPaidTotal = yearlyBreakdown.reduce((sum, m) => sum + m.paid, 0);
  const yearlyGrandSettlesTotal = yearlyBreakdown.reduce((sum, m) => sum + m.settles, 0);

  // ----------------------------------------------------
  // EXPORT GENERATION UTILITY (CSV BUILDER)
  // ----------------------------------------------------
  const handleCsvExport = () => {
    let content = "American System Split Financial Audit Report\n";
    content += `Generated On: ${new Date().toISOString()}\n`;
    content += `Audited Persona: ${targetName} (${targetUserId.toUpperCase()})\n`;
    content += `Ref Window: ${startDate} to ${endDate}\n`;
    content += `System Configuration: RBAC Query Separation Mode Active\n\n`;

    content += "========================================================\n";
    content += "1. SUMMARY PERIOD METRICS\n";
    content += "========================================================\n";
    content += `Total Spent (My Share),Rs.${Math.round(targetSpent)}\n`;
    content += `Total Paid (My Bills),Rs.${Math.round(targetPaid)}\n`;
    content += `My Contributions for Others,Rs.${Math.round(targetContributedToOthers)}\n`;
    content += `Direct Settlements Paid Out,Rs.${Math.round(settlementSent)}\n`;
    content += `Direct Settlements Received,Rs.${Math.round(settlementReceived)}\n`;
    content += `Live Period Debts I Owe,Rs.${Math.round(outstandingOwedToOthers)}\n`;
    content += `Live Period Debts Owed to Me,Rs.${Math.round(outstandingOwedToMe)}\n`;
    content += `Settle Ledger Status,${getSettlementStatusDescription()}\n\n`;

    content += "========================================================\n";
    content += "2. YEARLY DATA MONTHLY BREAKDOWN (" + selectedYear + ")\n";
    content += "========================================================\n";
    content += "Month,Spent Share,Paid Bill Total,Settlements Completed,Balance Net Difference\n";
    yearlyBreakdown.forEach(m => {
      content += `${m.fullName},Rs.${Math.round(m.spent)},Rs.${Math.round(m.paid)},Rs.${Math.round(m.settles)},Rs.${Math.round(m.balance)}\n`;
    });
    content += `GRAND TOTALS,Rs.${Math.round(yearlyGrandExpenseTotal)},Rs.${Math.round(yearlyGrandPaidTotal)},Rs.${Math.round(yearlyGrandSettlesTotal)},Rs.${Math.round(yearlyGrandPaidTotal - yearlyGrandExpenseTotal)}\n\n`;

    if (!isGlobalScope) {
      content += "========================================================\n";
      content += "3. DIRECT USER-WISE CONTRIBUTIONS\n";
      content += "========================================================\n";
      content += "Member,Money I Funded to Them,Money They Funded to Me,Net Balance Difference\n";
      contributionDetails.forEach(c => {
        content += `${c.name},Rs.${Math.round(c.iGave)},Rs.${Math.round(c.theyGave)},Rs.${Math.round(c.net)}\n`;
      });
      content += "\n";

      content += "========================================================\n";
      content += "4. MEMBER DINING RELATIONSHIPS\n";
      content += "========================================================\n";
      content += "Member,Communal Joint Spend (Total Bills Spent Together),Active Dining Sessions\n";
      spentWithDetails.forEach(s => {
        content += `${s.name},Rs.${Math.round(s.spentWith)},${s.sessions} times\n`;
      });
    }

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `com.americansystem.splitreport_${targetUserId}_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ----------------------------------------------------
  // LEDGER TRANSACTION LIST FILTERING
  // ----------------------------------------------------
  // Generate a chronological unified list of events (food expenses + cash settlements) in the selected scope
  const getUnifiedLedger = () => {
    const list: {
      id: string;
      date: string;
      type: 'expense' | 'settlement';
      title: string;
      primaryField: string;
      subField: string;
      amount: number;
      isPositive: boolean; // green vs red indicator
      rawEvent: any;
    }[] = [];

    // Map Expenses
    filteredExpenses.forEach(e => {
      const isPayer = e.payerId === targetUserId;
      const targetShare = calculateSingleExpenseShares(e)[targetUserId] || 0;
      
      list.push({
        id: e.id,
        date: e.date,
        type: 'expense',
        title: e.category,
        primaryField: isPayer ? `Paid by me (${e.payerName})` : `Payer: ${e.payerName}`,
        subField: isGlobalScope ? 'Global Split' : `My Share: Rs.${Math.round(targetShare)} / Total: Rs.${e.amount}`,
        amount: e.amount,
        isPositive: isPayer, // Green indicator if they paid, else red (they consumed)
        rawEvent: e
      });
    });

    // Map Settlements
    filteredSettlements.forEach(s => {
      const isSender = (s?.fromName || '').toLowerCase() === targetNameLower;
      
      list.push({
        id: s.id,
        date: s.date,
        type: 'settlement',
        title: 'Settlement Handoff',
        primaryField: `${s?.fromName || 'Unknown'} → ${s?.toName || 'Unknown'}`,
        subField: 'Direct Cash Transfer',
        amount: s.amount,
        isPositive: isSender, // Green if they gave cash, else Red
        rawEvent: s
      });
    });

    // Sort chronologically newest first
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const ledgerEntries = getUnifiedLedger().filter(entry => {
    // Search filter text matcher
    const searchMatch = 
      (entry.title || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
      (entry.primaryField || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
      String(entry.amount).includes(searchTerm);

    // Type Filter
    const typeMatch = ledgerTypeFilter === 'all' || entry.type === ledgerTypeFilter;

    // Paid Role Filter
    let paidRoleMatch = true;
    if (ledgerPaidFilter === 'payer') {
      paidRoleMatch = entry.isPositive;
    } else if (ledgerPaidFilter === 'participant') {
      paidRoleMatch = !entry.isPositive;
    }

    return searchMatch && typeMatch && paidRoleMatch;
  });

  // Calculate highest monthly metric to pad the vertical bar chart bounds
  const maxMonthlyVal = Math.max(...yearlyBreakdown.map(m => Math.max(m.spent, m.paid)), 500);

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-5 bg-slate-950 pb-24 text-white">
      
      {/* Header Panel with Admin Viewport options */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/5 pb-4">
        <div>
          <span className="text-[9px] font-mono tracking-widest text-[#10b981] font-bold uppercase block">
            AMERICAN SYSTEM FINANCIAL ANALYTICS
          </span>
          <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-1.5 mt-0.5">
            Personal Reports Panel
          </h2>
          <p className="text-[10px] text-neutral-400 mt-1">
            {isGlobalScope 
              ? 'Aggregated ledger analysis of all active splitting participants' 
              : `Reviewing detailed personal spends, codes and mutual splits for: ${targetName}`
            }
          </p>
        </div>

        {/* Admin controls to select target members */}
        {isAdmin ? (
          <div className="bg-slate-900 border border-emerald-500/20 p-2.5 rounded-xl space-y-1.5 shrink-0 max-w-sm">
            <label className="text-[8.5px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">
              🛡️ Admin Viewport Selector
            </label>
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-white px-2.5 font-bold focus:outline-none focus:border-emerald-500"
            >
              <option value="global">🌐 Global (Aggregate View)</option>
              {members.filter(m => m.role !== 'super_admin').map(m => (
                <option key={m.id} value={m.id}>👤 {m.name}</option>
              ))}
            </select>
          </div>
        ) : (
          <div className="h-8 px-3 rounded-full bg-slate-900 border border-white/5 flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
            <span className="text-[10px] font-mono text-neutral-400">Sandbox locked: {targetName}</span>
          </div>
        )}
      </div>

      {/* Primary Reporting Filter Bar options */}
      <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 space-y-3 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[10px] font-mono text-neutral-400 font-bold uppercase tracking-wider">
            ⚙️ Scope Filters
          </span>
          
          {/* Sub-intervals tab selectors */}
          <div className="flex flex-wrap gap-1 bg-slate-950 p-1 rounded-lg border border-white/5">
            {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setReportRange(r)}
                className={`px-3 py-1 text-[9px] rounded-md uppercase font-bold tracking-wide transition-all ${
                  reportRange === r 
                    ? 'bg-emerald-500 text-slate-950 shadow-md' 
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic filter inputs based on intervals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
          {reportRange === 'monthly' && (
            <div>
              <label className="block text-[8.5px] font-mono text-neutral-500 uppercase mb-1">Select Month-Wise Scope</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full h-9 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-3 focus:outline-none focus:border-indigo-500 text-center"
              />
            </div>
          )}

          {reportRange === 'yearly' && (
            <div>
              <label className="block text-[8.5px] font-mono text-neutral-500 uppercase mb-1">Select Year-Wise Scope</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full h-9 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-3 focus:outline-none focus:border-indigo-500"
              >
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </select>
            </div>
          )}

          {reportRange === 'custom' && (
            <>
              <div>
                <label className="block text-[8.5px] font-mono text-neutral-500 uppercase mb-1">From Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-9 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-3 focus:outline-none text-center"
                />
              </div>
              <div>
                <label className="block text-[8.5px] font-mono text-neutral-500 uppercase mb-1">To Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-9 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-3 focus:outline-none text-center"
                />
              </div>
            </>
          )}

          {/* Quick Stats overview of Active Period */}
          <div className="flex items-end">
            <button
              onClick={handleCsvExport}
              className="w-full h-9 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Report (CSV)
            </button>
          </div>
        </div>
      </div>

      {/* Secondary Interface Workspace Navigation Menu */}
      <div className="flex border-b border-white/5 space-x-1 overflow-x-auto pb-0.5">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4.5 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider relative shrink-0 transition-all ${
            activeTab === 'overview' ? 'text-emerald-400 font-extrabold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          📊 Summary Overview
          {activeTab === 'overview' && (
            <motion.div layoutId="activeRepTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-400" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('monthly')}
          className={`px-4.5 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider relative shrink-0 transition-all ${
            activeTab === 'monthly' ? 'text-emerald-400 font-extrabold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          📅 Month-Wise
          {activeTab === 'monthly' && (
            <motion.div layoutId="activeRepTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-400" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('yearly')}
          className={`px-4.5 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider relative shrink-0 transition-all ${
            activeTab === 'yearly' ? 'text-emerald-400 font-extrabold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          📆 Yearly Rollup
          {activeTab === 'yearly' && (
            <motion.div layoutId="activeRepTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-400" />
          )}
        </button>

        {!isGlobalScope && (
          <button
            onClick={() => setActiveTab('contributions')}
            className={`px-4.5 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider relative shrink-0 transition-all ${
              activeTab === 'contributions' ? 'text-emerald-400 font-extrabold' : 'text-neutral-400 hover:text-white'
            }`}
          >
            🤝 Peer Giving (P2P)
            {activeTab === 'contributions' && (
              <motion.div layoutId="activeRepTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-400" />
            )}
          </button>
        )}

        {!isGlobalScope && (
          <button
            onClick={() => setActiveTab('relationships')}
            className={`px-4.5 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider relative shrink-0 transition-all ${
              activeTab === 'relationships' ? 'text-emerald-400 font-extrabold' : 'text-neutral-400 hover:text-white'
            }`}
          >
            🔬 Dining Relations
            {activeTab === 'relationships' && (
              <motion.div layoutId="activeRepTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-400" />
            )}
          </button>
        )}
      </div>

      {/* Main Tab Render Workspace */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeTab}_${targetUserId}`}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.15 }}
          className="space-y-5"
        >

          {/* TAB 1: SUMMARY OVERVIEW PAGE */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              
              {/* Financial aggregates highlights */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-semibold">
                    {isGlobalScope ? 'Total Spending' : 'Total Amount Spent'}
                  </span>
                  <div className="my-2">
                    <span className="text-lg font-black text-white font-mono">Rs.{Math.round(targetSpent)}</span>
                    <span className="text-[9px] text-neutral-500 block mt-0.5">My actual food consumed</span>
                  </div>
                  <div className="text-[8px] text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10 w-fit font-mono">
                    Reflected in splits
                  </div>
                </div>

                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-semibold">
                    {isGlobalScope ? 'Total Paid Bills' : 'Total Spent (Paid By Me)'}
                  </span>
                  <div className="my-2">
                    <span className="text-lg font-black text-indigo-400 font-mono">Rs.{Math.round(targetPaid)}</span>
                    <span className="text-[9px] text-neutral-500 block mt-0.5">Aggregated whole food bills</span>
                  </div>
                  <div className="text-[8px] text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/10 w-fit font-mono">
                    My ledger credits
                  </div>
                </div>

                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-semibold">
                    Total Outgoing Owed
                  </span>
                  <div className="my-2">
                    <span className="text-lg font-black text-rose-400 font-mono">Rs.{Math.round(outstandingOwedToOthers)}</span>
                    <span className="text-[9px] text-neutral-500 block mt-0.5">Active debts in period</span>
                  </div>
                  <div className="text-[8px] text-rose-400 bg-rose-500/5 px-2 py-0.5 rounded border border-rose-500/10 w-fit font-mono">
                    Pending cash-out
                  </div>
                </div>

                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-semibold">
                    Total Credits Owed Me
                  </span>
                  <div className="my-2">
                    <span className="text-lg font-black text-emerald-400 font-mono">Rs.{Math.round(outstandingOwedToMe)}</span>
                    <span className="text-[9px] text-neutral-500 block mt-0.5">Others owe me in period</span>
                  </div>
                  <div className="text-[8px] text-[#10b981] bg-[#10b981]/5 px-2 py-0.5 rounded border border-[#10b981]/10 w-fit font-mono">
                    Pending cash-in
                  </div>
                </div>
              </div>

              {/* Settle indicator dial row */}
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 flex items-center justify-between shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center font-mono text-xs font-black text-emerald-400">
                    Rs
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Settlement Ledger Standing</h4>
                    <p className="text-[10px] text-neutral-400">{getSettlementStatusDescription()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-neutral-500 uppercase block font-mono">AUDITED INTERVAL</span>
                  <span className="text-[11px] font-bold text-[#10b981]">{startDate} → {endDate}</span>
                </div>
              </div>

              {/* Outstanding Balance dial diagram */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Outstanding Position</h4>
                    <p className="text-[9px] text-neutral-500">Visualization of money claims vs debts</p>
                  </div>

                  <div className="flex items-center justify-center p-4">
                    <svg className="w-40 h-40" viewBox="0 0 100 100">
                      {/* Grey outer circle */}
                      <circle cx="50" cy="50" r="40" stroke="#1e293b" strokeWidth="6" fill="none" />
                      
                      {/* Positive slice */}
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="40" 
                        stroke="#10b981" 
                        strokeWidth="8" 
                        strokeDasharray={`${outstandingOwedToMe > 0 ? (outstandingOwedToMe / (outstandingOwedToMe + outstandingOwedToOthers + 1)) * 251 : 0} 251`}
                        strokeLinecap="round"
                        fill="none" 
                        transform="rotate(-90 50 50)"
                        className="transition-all duration-500"
                      />

                      {/* Negative slice */}
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="40" 
                        stroke="#f43f5e" 
                        strokeWidth="8" 
                        strokeDasharray={`${outstandingOwedToOthers > 0 ? (outstandingOwedToOthers / (outstandingOwedToMe + outstandingOwedToOthers + 1)) * 251 : 0} 251`}
                        strokeLinecap="round"
                        fill="none" 
                        transform={`rotate(${outstandingOwedToMe > 0 ? (outstandingOwedToMe / (outstandingOwedToMe + outstandingOwedToOthers + 1)) * 360 - 90 : -90} 50 50)`}
                        className="transition-all duration-500"
                      />

                      <text x="50" y="47" textAnchor="middle" fill="#94a3b8" fontSize="6" fontWeight="bold">NET TOTAL</text>
                      <text x="50" y="58" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="black" fontFamily="monospace">
                        Rs.{Math.round(outstandingOwedToMe - outstandingOwedToOthers)}
                      </text>
                    </svg>
                  </div>

                  <div className="flex justify-around text-center text-[10px] font-mono pt-2 border-t border-white/5">
                    <div>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block mr-1"></span>
                      <span>Receivables: Rs.{Math.round(outstandingOwedToMe)}</span>
                    </div>
                    <div>
                      <span className="w-2 h-2 rounded-full bg-rose-400 inline-block mr-1"></span>
                      <span>Debts Due: Rs.{Math.round(outstandingOwedToOthers)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Dynamic Spend Analytics Insights</h4>
                    <p className="text-[9px] text-neutral-500">Period insights & audit flags</p>
                  </div>

                  <div className="space-y-3.5 my-4">
                    <div className="flex items-start gap-2.5">
                      <div className="h-2 w-2 rounded-full bg-indigo-500 shrink-0 mt-1.5"></div>
                      <p className="text-xs text-neutral-300 leading-normal">
                        Your calculated food consumption share was <strong className="text-white">Rs.{Math.round(targetSpent)}</strong>. This was shared across {filteredExpenses.length} dining transactions.
                      </p>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="h-2 w-2 rounded-full bg-emerald-400 shrink-0 mt-1.5"></div>
                      <p className="text-xs text-neutral-300 leading-normal">
                        You financed <strong className="text-white">Rs.{Math.round(targetContributedToOthers)}</strong> worth of food shares consumed by your friends.
                      </p>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="h-2 w-2 rounded-full bg-cyan-400 shrink-0 mt-1.5"></div>
                      <p className="text-xs text-neutral-300 leading-normal">
                        Direct settlements processed in this period equal <strong className="text-white">Rs.{Math.round(settlementSent + settlementReceived)}</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-xl border border-white/5 text-[10px] text-neutral-400 flex items-center justify-between font-mono">
                    <span>Active Audit Category:</span>
                    <span className="text-emerald-400 font-bold uppercase tracking-wider">ROSTER ALIGNED</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: MONTH-WISE REPORT */}
          {activeTab === 'monthly' && (
            <div className="space-y-4">
              
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Monthly Spend Summary</h4>
                    <p className="text-[9px] text-neutral-500">Aggregates specifically computed for month: {selectedMonth}</p>
                  </div>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => {
                      setReportRange('monthly');
                      setSelectedMonth(e.target.value);
                    }}
                    className="h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-emerald-400 px-3 font-mono focus:outline-none"
                  />
                </div>

                {/* Monthly metric roster list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Total Spent (Consumed Share)</span>
                    <strong className="text-lg font-black text-white block mt-1">Rs.{Math.round(targetSpent)}</strong>
                    <span className="text-[8.5px] text-neutral-500 block">My net eating value in {selectedMonth}</span>
                  </div>

                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Paid by Me</span>
                    <strong className="text-lg font-black text-indigo-400 block mt-1">Rs.{Math.round(targetPaid)}</strong>
                    <span className="text-[8.5px] text-neutral-500 block">My total bill contributions</span>
                  </div>

                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Contributed to Others</span>
                    <strong className="text-lg font-black text-amber-500 block mt-1">Rs.{Math.round(targetContributedToOthers)}</strong>
                    <span className="text-[8.5px] text-neutral-500 block">Bills paid by me supporting friends</span>
                  </div>

                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Total Owed to Me</span>
                    <strong className="text-lg font-black text-emerald-400 block mt-1">Rs.{Math.round(outstandingOwedToMe)}</strong>
                    <span className="text-[8.5px] text-neutral-400 block">Outstanding credits due by list</span>
                  </div>

                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Total I Owe others</span>
                    <strong className="text-lg font-black text-rose-400 block mt-1">Rs.{Math.round(outstandingOwedToOthers)}</strong>
                    <span className="text-[8.5px] text-neutral-400 block">Outstanding debts I must pay</span>
                  </div>

                  <div className="p-3.5 bg-slate-950 border border-white/5 rounded-xl">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Settlements Completed</span>
                    <strong className="text-lg font-black text-cyan-400 block mt-1">Rs.{Math.round(settlementSent + settlementReceived)}</strong>
                    <span className="text-[8.5px] text-neutral-400 block">Settle cash moved in {selectedMonth}</span>
                  </div>
                </div>

                {/* Monthly Splitting Progress Gauge */}
                <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-neutral-300">My Spending Allocation Profile</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {targetPaid > 0 ? Math.round((targetSpent / (targetPaid + 1)) * 100) : 0}% self-allocation ratio
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden flex">
                    <div 
                      style={{ width: `${Math.min(100, targetPaid > 0 ? (targetSpent / (targetPaid + 1)) * 100 : 0)}%` }} 
                      className="bg-emerald-500 h-full rounded-l-full"
                    />
                    <div 
                      style={{ width: `${Math.min(100, targetPaid > 0 ? (targetContributedToOthers / (targetPaid + 1)) * 100 : 0)}%` }} 
                      className="bg-indigo-500 h-full rounded-r-full"
                    />
                  </div>
                  <div className="flex justify-between text-[9px] text-neutral-500 font-mono">
                    <span>🟢 Green: My Eaten Portion</span>
                    <span>🔵 Blue: Support portion for others</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: YEAR-WISE ROLLUP */}
          {activeTab === 'yearly' && (
            <div className="space-y-4">
              
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Annual Summary Matrix</h4>
                    <p className="text-[9px] text-neutral-500">Summary grid and monthly distribution of: {selectedYear}</p>
                  </div>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setReportRange('yearly');
                      setSelectedYear(e.target.value);
                    }}
                    className="h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-emerald-400 px-3 font-mono focus:outline-none"
                  >
                    <option value="2025">Year 2025</option>
                    <option value="2026">Year 2026</option>
                    <option value="2027">Year 2027</option>
                  </select>
                </div>

                {/* Annual Highlights cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-950 border border-white/5 rounded-xl text-center">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Yearly Consumed</span>
                    <strong className="text-base font-black text-white block mt-1">Rs.{Math.round(yearlyGrandExpenseTotal)}</strong>
                  </div>
                  <div className="p-3 bg-slate-950 border border-white/5 rounded-xl text-center">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Yearly Paid</span>
                    <strong className="text-base font-black text-indigo-400 block mt-1">Rs.{Math.round(yearlyGrandPaidTotal)}</strong>
                  </div>
                  <div className="p-3 bg-slate-950 border border-white/5 rounded-xl text-center">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Yearly Handoffs</span>
                    <strong className="text-base font-black text-cyan-400 block mt-1">Rs.{Math.round(yearlyGrandSettlesTotal)}</strong>
                  </div>
                  <div className="p-3 bg-slate-950 border border-white/5 rounded-xl text-center">
                    <span className="text-[8.5px] font-mono text-neutral-500 uppercase block">Net Annual Balance</span>
                    <strong className={`text-base font-black block mt-1 ${yearlyGrandPaidTotal - yearlyGrandExpenseTotal >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {yearlyGrandPaidTotal - yearlyGrandExpenseTotal >= 0 ? '+' : ''}
                      Rs.{Math.round(yearlyGrandPaidTotal - yearlyGrandExpenseTotal)}
                    </strong>
                  </div>
                </div>

                {/* Bespoke Responsive SVG Yearly spending bar chart */}
                <div className="space-y-2">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-black block">Yearly Spending Distribution Trend</span>
                  <div className="h-48 border border-white/5 rounded-xl p-3 bg-slate-950 flex items-end justify-between relative overflow-hidden">
                    {/* Horizontal reference grid lines */}
                    <div className="absolute inset-x-0 top-1/4 border-b border-white/5 border-dashed z-0 pointer-events-none"></div>
                    <div className="absolute inset-x-0 top-1/2 border-b border-white/5 border-dashed z-0 pointer-events-none"></div>
                    <div className="absolute inset-x-0 top-3/4 border-b border-white/5 border-dashed z-0 pointer-events-none"></div>

                    {yearlyBreakdown.map((m) => {
                      const spendHeightPercent = (m.spent / maxMonthlyVal) * 75;
                      const paidHeightPercent = (m.paid / maxMonthlyVal) * 75;

                      return (
                        <div key={m.month} className="flex-1 flex flex-col items-center group relative z-10 min-w-0">
                          {/* Floating numerical value indicators on hover */}
                          <div className="absolute opacity-0 group-hover:opacity-100 bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-[8.5px] text-white -top-8 flex flex-col items-center shadow-2xl z-50 transition-all pointer-events-none">
                            <span>Eaten: Rs.{Math.round(m.spent)}</span>
                            <span>Paid: Rs.{Math.round(m.paid)}</span>
                          </div>

                          <div className="w-full flex items-end justify-center gap-1 h-32 px-1">
                            {/* Eaten Bar (Green) */}
                            <div 
                              style={{ height: `${Math.max(4, spendHeightPercent)}%` }} 
                              className="w-1.5 sm:w-2 bg-[#10b981] rounded-t-sm transition-all duration-300 hover:brightness-110"
                            />
                            {/* Paid Bar (Indigo) */}
                            <div 
                              style={{ height: `${Math.max(4, paidHeightPercent)}%` }} 
                              className="w-1.5 sm:w-2 bg-indigo-500 rounded-t-sm transition-all duration-300 hover:brightness-110"
                            />
                          </div>
                          
                          <span className="text-[9px] text-neutral-400 font-mono mt-1">{m.month}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-4 text-[9px] text-neutral-500 font-mono">
                    <span className="flex items-center gap-1">🟢 Eaten Share</span>
                    <span className="flex items-center gap-1">🔵 Bill Payments</span>
                  </div>
                </div>

                {/* Annual monthly breakdown tabular checklist */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-black block">Monthly breakdown Ledger</span>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-neutral-500 text-[9px] font-mono">
                          <th className="py-2 px-3">MONTH</th>
                          <th className="py-2 px-3">SPENT (MY CONSUMPTION)</th>
                          <th className="py-2 px-3">PAID (MY LEDGER BILLS)</th>
                          <th className="py-2 px-3">SETTLED HANDOFFS</th>
                          <th className="py-2 px-3 text-right">NET DIFFERENCE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono">
                        {yearlyBreakdown.map((m) => (
                          <tr key={m.month} className="hover:bg-white/5 transition-colors">
                            <td className="py-2 px-3 font-sans font-bold text-neutral-200">{m.fullName}</td>
                            <td className="py-2 px-3">Rs.{Math.round(m.spent)}</td>
                            <td className="py-2 px-3 text-indigo-400">Rs.{Math.round(m.paid)}</td>
                            <td className="py-2 px-3 text-cyan-400">Rs.{Math.round(m.settles)}</td>
                            <td className={`py-2 px-3 text-right font-bold ${m.balance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {m.balance >= 0 ? '+' : ''}Rs.{Math.round(m.balance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-white/10 bg-slate-950 font-mono font-bold text-white text-[11px]">
                          <td className="py-2.5 px-3 font-sans">GRAND TOTAL</td>
                          <td className="py-2.5 px-3">Rs.{Math.round(yearlyGrandExpenseTotal)}</td>
                          <td className="py-2.5 px-3 text-indigo-400">Rs.{Math.round(yearlyGrandPaidTotal)}</td>
                          <td className="py-2.5 px-3 text-cyan-400">Rs.{Math.round(yearlyGrandSettlesTotal)}</td>
                          <td className={`py-2.5 px-3 text-right ${yearlyGrandPaidTotal - yearlyGrandExpenseTotal >= 0 ? 'text-emerald-400' : 'text-rose-450'}`}>
                            {yearlyGrandPaidTotal - yearlyGrandExpenseTotal >= 0 ? '+' : ''}Rs.{Math.round(yearlyGrandPaidTotal - yearlyGrandExpenseTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 4: PEER-TO-PEER DIRECT CONTRIBUTIONS REPORT (MUTUAL GIVING & RECEIVING) (VERY IMPORTANT) */}
          {activeTab === 'contributions' && !isGlobalScope && (
            <div className="space-y-4">
              
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">P2P Peer Contribution Sheet</h4>
                    <p className="text-[9px] text-neutral-500">Traces actual funding balances exchanged between you & each other user</p>
                  </div>
                  
                  {/* Local filter inputs */}
                  <div className="relative shrink-0 w-full sm:w-48">
                    <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-neutral-500" />
                    <input
                      type="text"
                      placeholder="Search member..."
                      value={p2pSearchQuery}
                      onChange={(e) => setP2pSearchQuery(e.target.value)}
                      className="w-full h-8 bg-slate-950 border border-white/10 rounded-lg text-xs pl-8 pr-3 text-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Contribution comparative analytics visuals */}
                <div className="space-y-3.5">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-black block">Mutual Funding visualizers (Gave vs Received)</span>
                  
                  {searchedContributions.length === 0 ? (
                    <p className="text-xs text-neutral-500 text-center py-4">No matching companion records calculated in period.</p>
                  ) : (
                    searchedContributions.map((c) => {
                      const maxContributionVal = Math.max(...contributionDetails.map(item => Math.max(item.iGave, item.theyGave)), 500);
                      const iGavePercent = (c.iGave / maxContributionVal) * 100;
                      const theyGavePercent = (c.theyGave / maxContributionVal) * 100;

                      return (
                        <div key={c.id} className="p-3 bg-slate-950 rounded-xl border border-white/5 space-y-3 shrink-x-0">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`h-6.5 w-6.5 rounded-full ${c.avatarColor} flex items-center justify-center text-[10px] font-black text-white`}>
                                {c.initials}
                              </div>
                              <span className="text-xs font-bold text-white">{c.name}</span>
                            </div>
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                              c.net >= 0.1 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-indigo-500/10 text-indigo-400'
                            }`}>
                              {c.net >= 0.1 ? `Diff: I gave more (+Rs.${Math.round(c.net)})` : `Diff: They gave more (+Rs.${Math.round(Math.abs(c.net))})`}
                            </span>
                          </div>

                          {/* Dual comparison meters */}
                          <div className="space-y-2.5">
                            <div>
                              <div className="flex justify-between items-center text-[9px] text-neutral-400 mb-0.5">
                                <span>I funded {c.name}'s share & settlements:</span>
                                <strong className="text-emerald-400 font-mono">Rs.{Math.round(c.iGave)}</strong>
                              </div>
                              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                <div style={{ width: `${iGavePercent}%` }} className="bg-emerald-500 h-full rounded-full transition-all duration-300" />
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between items-center text-[9px] text-neutral-400 mb-0.5">
                                <span>{c.name} funded my share & settlements:</span>
                                <strong className="text-indigo-400 font-mono">Rs.{Math.round(c.theyGave)}</strong>
                              </div>
                              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                <div style={{ width: `${theyGavePercent}%` }} className="bg-indigo-500 h-full rounded-full transition-all duration-300" />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Concise text lists reports */}
                <div className="space-y-2 pt-2">
                  <span className="text-[10px] font-sans text-neutral-400 uppercase font-extrabold block">Mutual Funding Audit List Overview</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-950 border border-white/5 rounded-xl space-y-2">
                      <span className="text-[9px] font-mono text-emerald-400 uppercase font-black">Money I Funded to Roster:</span>
                      <div className="divide-y divide-white/5 space-y-1.5 text-xs">
                        {searchedContributions.map(c => (
                          <div key={c.id} className="pt-1.5 flex justify-between items-center">
                            <span className="text-neutral-400">I → {c.name}</span>
                            <strong className="text-white font-mono">Rs.{Math.round(c.iGave)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 bg-slate-950 border border-white/5 rounded-xl space-y-2">
                      <span className="text-[9px] font-mono text-indigo-400 uppercase font-black">Money Roster Funded to Me:</span>
                      <div className="divide-y divide-white/5 space-y-1.5 text-xs">
                        {searchedContributions.map(c => (
                          <div key={c.id} className="pt-1.5 flex justify-between items-center">
                            <span className="text-neutral-400">{c.name} → I</span>
                            <strong className="text-white font-mono">Rs.{Math.round(c.theyGave)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: MINING SPENTS RELATIONSHIPS (COMMUNAL COLLABORATIONS SPEND-WITH RELATIONS) */}
          {activeTab === 'relationships' && !isGlobalScope && (
            <div className="space-y-4">
              
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Dining Communal Relationships Spends</h4>
                  <p className="text-[9px] text-neutral-500">
                    Calculates co-spending levels (sum of total meals spent together) that Target user shares with each friend
                  </p>
                </div>

                {/* Spent With Comparative Bars */}
                <div className="space-y-3.5">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-black block">"Spent together" distribution list</span>
                  
                  {spentWithDetails.map((item) => {
                    const maxJointVal = Math.max(...spentWithDetails.map(x => x.spentWith), 1000);
                    const widthPercent = (item.spentWith / maxJointVal) * 100;

                    return (
                      <div key={item.id} className="p-3.5 bg-slate-950 rounded-xl border border-white/5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className={`h-8 w-8 rounded-full ${item.avatarColor} flex items-center justify-center font-black text-xs text-white`}>
                            {item.initials}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-white block">{item.name}</span>
                            <span className="text-[9px] text-neutral-500 block">Shared {item.sessions} meals</span>
                          </div>
                        </div>

                        {/* Relative width indicator bar */}
                        <div className="flex-1 space-y-1">
                          <div className="flex justify-end text-[10px] text-white font-mono font-bold">
                            Rs.{Math.round(item.spentWith)}
                          </div>
                          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                            <div style={{ width: `${widthPercent}%` }} className="bg-emerald-500 h-full rounded-full" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Communal metrics comparative table */}
                <div className="space-y-1.5 pt-2">
                  <span className="text-[9px] font-mono text-neutral-400 uppercase font-black block">Relationship Table Summary</span>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-neutral-500 text-[9px] font-mono">
                          <th className="py-2 px-3">COMPANION MEMBER</th>
                          <th className="py-2 px-3 text-center">JOINT CO-DINED SESSIONS</th>
                          <th className="py-2 px-3 text-right">TOTAL DINED AMOUNT TOGETHER</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono">
                        {spentWithDetails.map(s => (
                          <tr key={s.id} className="hover:bg-white/5 transition-colors">
                            <td className="py-2 px-3 font-sans font-bold text-white">{s.name}</td>
                            <td className="py-2 px-3 text-center">{s.sessions} times</td>
                            <td className="py-2 px-3 text-right text-emerald-400 font-bold">Rs.{Math.round(s.spentWith)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* CHRONOLOGICAL SEARCHABLE LEDGER & AUDIT GRID SECTION */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Dynamic Period Transactions Audit Ledger</h4>
                <p className="text-[9px] text-neutral-500">Double-entry logs of spending shares, bill pay credits & settled handshakes</p>
              </div>

              {/* Local Search and Filter selectors */}
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <div className="relative w-full sm:w-44 shrink-0">
                  <Search className="absolute left-2 top-2 w-3.5 h-3.5 text-neutral-500" />
                  <input
                    type="text"
                    placeholder="Search ledger..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-7.5 bg-slate-950 border border-white/10 rounded-lg text-[10px] pl-7 pr-2.5 text-white focus:outline-none"
                  />
                </div>

                <select
                  value={ledgerTypeFilter}
                  onChange={(e: any) => setLedgerTypeFilter(e.target.value)}
                  className="h-7.5 bg-slate-950 border border-white/10 rounded-lg text-[10px] text-white px-2 focus:outline-none w-full sm:w-auto"
                >
                  <option value="all">Every Type</option>
                  <option value="expense">Food Splits Only</option>
                  <option value="settlement">Settlements Only</option>
                </select>

                <select
                  value={ledgerPaidFilter}
                  onChange={(e: any) => setLedgerPaidFilter(e.target.value)}
                  className="h-7.5 bg-slate-950 border border-white/10 rounded-lg text-[10px] text-white px-2 focus:outline-none w-full sm:w-auto"
                >
                  <option value="all">Every Paid Role</option>
                  <option value="payer">Bills Paid by Persona</option>
                  <option value="participant">My Consumed Shares</option>
                </select>
              </div>
            </div>

            {ledgerEntries.length === 0 ? (
              <div className="text-center py-8 text-neutral-500 text-xs">
                <p className="font-bold">No ledger records matched the filters.</p>
                <p className="text-[10px] mt-0.5">Try altering search text or scope ranges.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {ledgerEntries.map((item) => (
                  <div 
                    key={item.id}
                    className="bg-slate-950 border border-white/5 p-3 rounded-xl flex justify-between items-center hover:border-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 ${
                        item.type === 'expense' ? 'bg-[#10b981]/10 text-emerald-400 border border-[#10b981]/20' : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                      }`}>
                        {item.type === 'expense' ? 'split' : 'settle'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <strong className="text-xs text-white truncate">{item.title}</strong>
                          <span className="text-[8px] font-mono text-neutral-500 bg-white/5 px-1 py-0.2 rounded shrink-0">{item.date}</span>
                        </div>
                        <p className="text-[10px] text-neutral-400 mt-0.5 truncate">{item.primaryField}</p>
                        <p className="text-[9px] text-neutral-500 truncate font-mono">{item.subField}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-2">
                      <strong className={`text-xs block font-mono font-bold ${item.isPositive ? 'text-emerald-400' : 'text-neutral-400'}`}>
                        {item.isPositive ? '+' : '-'}Rs.{item.amount}
                      </strong>
                      <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wider block mt-0.5">
                        {item.isPositive ? 'PAID CREDIT' : 'DEBIT CONSUMED'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </motion.div>
      </AnimatePresence>

    </div>
  );
}
