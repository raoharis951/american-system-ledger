import React, { useState } from 'react';
import { Expense, Member, UserRole } from '../types';
import { calculateSingleExpenseShares } from '../utils/finance';
import { Search, ChevronDown, ChevronUp, Trash2, Download, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { secureQueryExpenses } from '../utils/security';

interface HistoryProps {
  expenses: Expense[];
  members: Member[];
  onDeleteExpense: (id: string) => void;
  currentUserRole: UserRole;
  currentUserLinkedId: string;
}

export default function History({ 
  expenses, 
  members, 
  onDeleteExpense,
  currentUserRole,
  currentUserLinkedId
}: HistoryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPayer, setSelectedPayer] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isAdmin = currentUserRole === 'super_admin' || currentUserRole === 'group_admin';

  // Securely fetch split logs based on role
  const securedLedgerExpenses = secureQueryExpenses(expenses, currentUserRole, currentUserLinkedId);

  // Sorting: Newest first
  const sortedExpenses = [...securedLedgerExpenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Filtering logic
  const filteredExpenses = sortedExpenses.filter((e) => {
    const notesLower = (e.notes || '').toLowerCase();
    const payerLower = (e.payerName || '').toLowerCase();
    const searchLower = (searchTerm || '').toLowerCase();
    const matchesSearch = notesLower.includes(searchLower) || payerLower.includes(searchLower);
    const matchesPayer = selectedPayer === 'all' || e.payerId === selectedPayer;
    return matchesSearch && matchesPayer;
  });

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  // Triggers formatted CSV download
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "ID,Date,Notes,Payer Name,Payer ID,Split Mode,Bill Amount,Present Members Count\r\n";

    expenses.forEach((e) => {
      const row = [
        e.id,
        e.date,
        `"${e.notes.replace(/"/g, '""')}"`,
        e.payerName,
        e.payerId,
        e.splitMode,
        e.amount,
        e.presentMembers.length
      ].join(",");
      csvContent += row + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `AmericanSystem_FoodLedger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-4 bg-slate-950 pb-24">
      {/* Header Panel */}
      <div className="flex justify-between items-end">
        <div>
          <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
            Ledger History
          </span>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Food Splits Logs</h2>
        </div>
        
        <button
          onClick={handleExportCSV}
          className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-505 text-white flex items-center gap-1.5 text-[10px] font-bold active:scale-95 transition-all cursor-pointer"
          title="Export CSV Spreadsheet"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Modern High-End Search & Filtering controls */}
      <div className="space-y-2">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Search notes or payers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 bg-slate-900 border border-white/5 rounded-xl text-xs text-white pl-9 pr-4 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        {/* Payer Dropdown selector */}
        <div className="flex gap-2">
          <select
            value={selectedPayer}
            onChange={(e) => setSelectedPayer(e.target.value)}
            className="flex-1 bg-slate-900 border border-white/5 h-9 rounded-xl text-xs text-white px-2.5 focus:outline-none"
          >
            <option value="all">💳 All Payers</option>
            {members.filter(m => m.role !== 'super_admin').map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          
          <div className="px-3 bg-slate-900 border border-white/5 h-9 rounded-xl text-[10px] text-neutral-400 font-mono flex items-center justify-center shrink-0">
            {filteredExpenses.length} matches
          </div>
        </div>
      </div>

      {/* Transaction List Cards */}
      <div className="space-y-3">
        {filteredExpenses.length === 0 ? (
          <div className="bg-slate-900/40 border border-white/5 py-16 px-4 rounded-2xl text-center">
            <FileText className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
            <p className="text-neutral-400 text-xs font-semibold">No transactions match</p>
            <p className="text-neutral-600 text-[10px] mt-1">Try broadening your search keywords or clear payer filters.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredExpenses.map((expense) => {
              const isExpanded = expandedId === expense.id;
              const sharesBreakdown = calculateSingleExpenseShares(expense);

              const assocPayer = members.find(m => m.id === expense.payerId);
              const initials = assocPayer?.initials || expense.payerName.substring(0, 2).toUpperCase();
              const pColor = assocPayer?.avatarColor || 'bg-cyan-600';

              return (
                <div 
                  key={expense.id} 
                  className="bg-slate-900 border border-white/5 rounded-2xl overflow-hidden transition-all duration-300"
                >
                  {/* Card Header section (Clickable to Expand) */}
                  <div 
                    onClick={() => toggleExpand(expense.id)}
                    className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-850 transition-colors select-none"
                  >
                    <div className="flex items-center gap-3">
                      {/* Initials circle */}
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0 ${pColor}`}>
                        {initials}
                      </div>
                      
                      <div>
                        <h4 className="text-xs font-bold text-white line-clamp-1">{expense.notes}</h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 font-mono mt-0.5">
                          <span className="font-sans font-semibold text-emerald-400">{expense.payerName} paid</span>
                          <span>•</span>
                          <span>{expense.date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <span className="text-xs font-mono font-extrabold text-white">Rs.{expense.amount}</span>
                        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mt-0.5">
                          {expense.splitMode === 'equal' ? 'equal' : expense.splitMode === 'custom' ? 'ratio' : 'portion'}
                        </p>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-neutral-500" /> : <ChevronDown className="w-4 h-4 text-neutral-500" />}
                    </div>
                  </div>

                  {/* Expanded Portion details drawer */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="bg-slate-950/60 border-t border-white/5 p-3.5 space-y-3 overflow-hidden text-xs"
                      >
                        <div>
                          <span className="text-[9px] font-mono tracking-widest text-[#10b981] font-semibold uppercase">
                            Individual Shares breakdown
                          </span>
                          
                          <div className="space-y-2 mt-2">
                            {members.map((m) => {
                              const wasPresent = expense.presentMembers.includes(m.id);
                              const memberShare = sharesBreakdown[m.id] || 0;

                              return (
                                <div key={m.id} className="flex justify-between items-center bg-slate-900/40 p-2 rounded-xl border border-white/5">
                                  <div className="flex items-center gap-2">
                                    <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-[8px] font-bold text-white ${
                                      m.avatarColor || 'bg-indigo-650'
                                    }`}>
                                      {m.initials}
                                    </div>
                                    <span className="text-[11px] font-medium text-neutral-300">{m.name}</span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {wasPresent ? (
                                      <>
                                        <span className="text-[11px] font-mono font-bold text-emerald-400">
                                          Rs.{Math.round(memberShare)}
                                        </span>
                                        {expense.splitMode === 'weight' && expense.splitDetails && (
                                          <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded font-mono">
                                            {(((expense.splitDetails.find(d => d.memberId === m.id)?.value || 1.0)))} Portion
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      <span className="text-[10px] text-rose-500 font-bold bg-rose-500/10 px-2 py-0.5 rounded-full">
                                        Absent
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Actions Inside Card Drawer */}
                        <div className="flex justify-between items-center border-t border-white/5 pt-3 mt-1.5">
                          <span className="text-[9px] text-neutral-400 font-mono">
                            ID: {expense.id.split('_')[1] || expense.id}
                          </span>
                          
                          {isAdmin && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteExpense(expense.id);
                              }}
                              className="h-7 px-3 rounded-lg border border-rose-500/20 hover:bg-rose-500/10 text-rose-400 text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete Ledger Entry
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
