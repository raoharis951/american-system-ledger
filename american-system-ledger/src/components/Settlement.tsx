import React, { useState, useEffect } from 'react';
import { Member, Debt, Expense, Group, GroupMembership, HistoricalSettlement, PaymentConfirmation, UserRole } from '../types';
import { ArrowRight, Check, ShieldCheck, PlusCircle, RefreshCw, AlertCircle, CheckCircle2, XCircle, Clock, Bell, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { secureQuerySettlements } from '../utils/security';
import { calculateBalances } from '../utils/finance';

interface SettlementProps {
  members: Member[];
  onSettleDebt: (fromId: string, toId: string, amount: number) => void;
  pendingSettlementFiller: Debt | null;
  onClearPendingSettlementFiller: () => void;
  settlementHistory: { id: string; fromName: string; toName: string; amount: number; date: string }[];
  currentUserRole: UserRole;
  currentUserLinkedId: string;
  expenses: Expense[];
  groups?: Group[];
  memberships?: GroupMembership[];
  historicalSettlements?: HistoricalSettlement[];
  paymentConfirmations?: PaymentConfirmation[];
  onInitiatePaymentConfirmation?: (fromId: string, toId: string, amount: number) => void;
  onConfirmPayment?: (confId: string) => void;
  onRejectPayment?: (confId: string) => void;
}

export default function Settlement({
  members,
  onSettleDebt,
  pendingSettlementFiller,
  onClearPendingSettlementFiller,
  settlementHistory,
  currentUserRole,
  currentUserLinkedId,
  expenses,
  groups = [],
  memberships = [],
  historicalSettlements = [],
  paymentConfirmations = [],
  onInitiatePaymentConfirmation,
  onConfirmPayment,
  onRejectPayment,
}: SettlementProps) {
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [requireConfirmation, setRequireConfirmation] = useState(true);
  const [error, setError] = useState('');
  const [settleCategoryTab, setSettleCategoryTab] = useState<'active' | 'previous' | 'completed' | 'receivables' | 'payables' | 'confirmations'>('active');

  const incomingPending = paymentConfirmations.filter(
    (c) => c.toId?.toLowerCase() === currentUserLinkedId?.toLowerCase() && c.status === 'pending'
  );

  // Bootstrap initial selection
  useEffect(() => {
    if (members.length > 0) {
      const activeOnly = members.filter(m => m.status === 'active');
      const defaultSender = (currentUserRole === 'super_admin' || currentUserRole === 'group_admin') ? (activeOnly[0]?.id || members[0]?.id) : currentUserLinkedId;
      
      // Select secondary member as creditor who is NOT the sender
      const otherMembers = activeOnly.filter(m => m.id !== defaultSender);
      const defaultReceiver = otherMembers[0]?.id || activeOnly[0]?.id || members[0]?.id;
      
      setFromId(defaultSender);
      setToId(defaultReceiver);
    }
  }, [members, currentUserRole, currentUserLinkedId]);


  // Autofill if selected from recommendation
  useEffect(() => {
    if (pendingSettlementFiller) {
      setFromId(pendingSettlementFiller.fromId);
      setToId(pendingSettlementFiller.toId);
      setAmountStr(pendingSettlementFiller.amount.toString());
      onClearPendingSettlementFiller(); // Eat filler trigger
    }
  }, [pendingSettlementFiller]);

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amountStr);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please provide a valid settlement amount greater than zero.');
      return;
    }

    if (fromId === toId) {
      setError('A member cannot pay themselves. Please select separate members.');
      return;
    }

    if (requireConfirmation && onInitiatePaymentConfirmation) {
      onInitiatePaymentConfirmation(fromId, toId, parsedAmount);
      const receiverName = members.find(m => m.id === toId)?.name || 'Receiver';
      setSuccessMsg(`Sent payment notice! Verified notifications dispatched. ${receiverName} must confirm Rs.${parsedAmount} to settle.`);
      setAmountStr('');
      setError('');
      setTimeout(() => {
        setSuccessMsg('');
      }, 5000);
    } else {
      onSettleDebt(fromId, toId, parsedAmount);
      setSuccess(true);
      setAmountStr('');
      setError('');
      setTimeout(() => {
        setSuccess(false);
      }, 2000);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-5 bg-slate-950 pb-24">
      {/* Dynamic Success Alert Banner */}
      {success && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3.5 bg-emerald-500 text-slate-950 rounded-xl font-bold text-xs text-center flex items-center justify-center gap-2 shadow-lg mb-2"
        >
          <Check className="w-4.5 h-4.5 stroke-[3px]" />
          Settlement logged. Balances recalculated!
        </motion.div>
      )}

      {successMsg && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3.5 bg-indigo-500 text-white rounded-xl font-bold text-xs text-center flex items-center justify-center gap-2 shadow-lg mb-2"
        >
          <Bell className="w-4.5 h-4.5 text-indigo-300 animate-bounce" />
          <span>{successMsg}</span>
        </motion.div>
      )}

      <div>
        <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
          Cash Settling
        </span>
        <h2 className="text-xl font-extrabold text-white tracking-tight">Record Settlement</h2>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl font-semibold">
          {error}
        </div>
      )}

      {/* Settlement Input Board */}
      <form onSubmit={handleSettle} className="space-y-4">
        
        {/* Settlement flow visualization */}
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 space-y-4">
          <div className="flex justify-between items-center text-[10px] font-mono text-neutral-400 font-bold uppercase px-1">
            <span>SENDER (PAYING)</span>
            <span></span>
            <span>RECEIVER (CREDITOR)</span>
          </div>

          <div className="flex items-center justify-between gap-2.5">
            {/* Sender selection */}
            <div className="flex-1">
              <select
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                disabled={(currentUserRole !== 'super_admin' && currentUserRole !== 'group_admin')}
                className="w-full h-11 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none focus:border-rose-400 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {members.filter(m => m.role !== 'super_admin').map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            {/* Transfer arrow */}
            <div className="h-8 w-8 rounded-full bg-slate-950 border border-white/5 flex items-center justify-center text-emerald-400">
              <ArrowRight className="w-4 h-4" />
            </div>

            {/* Receiver selection */}
            <div className="flex-1">
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="w-full h-11 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none focus:border-emerald-400"
              >
                {members.filter(m => m.role !== 'super_admin').map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount and Stepper Input */}
          <div className="border-t border-white/5 pt-4">
            <label className="block text-[10px] font-mono text-neutral-400 tracking-wider font-semibold uppercase mb-1.5 text-center">
              Settlement Amount (Rs.)
            </label>
            <div className="relative flex items-center justify-center w-full max-w-[150px] mx-auto">
              <span className="absolute left-0 text-md font-bold text-neutral-400">Rs.</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={amountStr}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  setAmountStr(val);
                }}
                className="w-full text-center text-2xl font-extrabold text-white bg-transparent focus:outline-none placeholder-neutral-800"
              />
            </div>
          </div>
        </div>

        {/* Payment confirmation toggle */}
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="text-xs font-sans font-bold text-white">Require Recipient Verification</span>
            </div>
            {(currentUserRole === 'super_admin' || currentUserRole === 'group_admin') ? (
              <input
                type="checkbox"
                checked={requireConfirmation}
                onChange={(e) => setRequireConfirmation(e.target.checked)}
                className="h-4 w-4 rounded-md text-emerald-500 bg-slate-950 border-white/10 focus:ring-emerald-500 cursor-pointer"
              />
            ) : (
              <span className="text-[9px] font-mono tracking-widest font-black uppercase text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded border border-emerald-400/20">
                ACTIVE
              </span>
            )}
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed font-sans">
            {requireConfirmation ? (
              <span>
                <strong>Strong Security:</strong> This log will be sent as a pending payment warning to the recipient. Once they click <strong>Confirm</strong> in their dashboard, the settlement will execute and offset the ledger in the database.
              </span>
            ) : (
              <span>
                <strong>Bypass Mode:</strong> Instantly record this settlement in the shared ledger without waiting for receiver handshakes (Admin authorization override).
              </span>
            )}
          </p>
        </div>

        <button
          type="submit"
          className="w-full h-12 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer mt-4"
        >
          <PlusCircle className="w-4 h-4" />
          {requireConfirmation ? 'Request Payment Verification' : 'Log Direct Settlement'}
        </button>
      </form>

      {/* Mutual Ledger Breakdown as requested (when scrolled/viewed) */}
      {fromId && toId && fromId !== toId && (
        <div className="bg-slate-900 border border-white/5 rounded-2xl p-4 space-y-3.5">
          <div className="flex justify-between items-center px-1">
            <h4 className="text-xs font-bold text-white tracking-wide uppercase">Mutual Ledger Timeline</h4>
            <span className="text-[9px] text-[#10b981] font-mono font-bold tracking-widest uppercase">Direct balance state</span>
          </div>

          {(() => {
            // Find names
            const senderName = members.find(m => m.id === fromId)?.name || 'Sender';
            const receiverName = members.find(m => m.id === toId)?.name || 'Receiver';

            // Filter shared expenses
            const mutualExpenses = expenses.filter(e => 
              (e.payerId === fromId && e.presentMembers.includes(toId)) ||
              (e.payerId === toId && e.presentMembers.includes(fromId))
            );

            // Filter shared settlements
            const mutualSettlements = settlementHistory.filter(s => {
              const sFromLower = (s.fromName || '').toLowerCase();
              const sToLower = (s.toName || '').toLowerCase();
              const senderLower = senderName.toLowerCase();
              const receiverLower = receiverName.toLowerCase();
              return (sFromLower === senderLower && sToLower === receiverLower) ||
                     (sFromLower === receiverLower && sToLower === senderLower);
            });

            // Find net outstanding debt from calculation
            const { debts } = calculateBalances(expenses, members);
            const directDebt = debts.find(d => d.fromId === fromId && d.toId === toId);
            const reverseDebt = debts.find(d => d.fromId === toId && d.toId === fromId);

            let debtSummaryText = '';
            if (directDebt && directDebt.amount > 0) {
              debtSummaryText = `${senderName} owes ${receiverName} Rs. ${Math.round(directDebt.amount)}`;
            } else if (reverseDebt && reverseDebt.amount > 0) {
              debtSummaryText = `${receiverName} owes ${senderName} Rs. ${Math.round(reverseDebt.amount)}`;
            } else {
              debtSummaryText = 'All settled! No outstanding debt between these members.';
            }

            const combinedHistory = [
              ...mutualExpenses.map(e => ({
                id: e.id,
                type: 'expense' as const,
                title: e.notes || 'Group Food Expense',
                amount: e.amount,
                date: e.date,
                description: `Paid by ${e.payerName}`,
                isPaidBySender: e.payerId === fromId,
              })),
              ...mutualSettlements.map(s => ({
                id: s.id,
                type: 'settlement' as const,
                title: 'Recorded Cash Settle',
                amount: s.amount,
                date: s.date,
                description: `Settle: ${s.fromName} paid ${s.toName}`,
                isPaidBySender: (s.fromName || '').toLowerCase() === senderName.toLowerCase(),
              }))
            ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            return (
              <div className="space-y-3 font-sans">
                {/* Status Callout */}
                <div className="p-3 bg-slate-950 border border-white/5 rounded-xl flex items-center justify-between text-xs">
                  <span className="text-neutral-400 font-medium">Net Standing:</span>
                  <span className="font-extrabold text-[#10b981] font-mono">{debtSummaryText}</span>
                </div>

                {/* Scroller list */}
                <div className="max-h-48 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                  {combinedHistory.length === 0 ? (
                    <div className="text-center py-6 text-neutral-500 text-[10px]">
                      No recorded joint eating splits or payouts between {senderName} and {receiverName}.
                    </div>
                  ) : (
                    combinedHistory.map((item) => (
                      <div 
                        key={item.id}
                        className="p-2.5 bg-slate-950 border border-white/5 rounded-xl flex items-center justify-between gap-4 text-[11px] hover:border-white/10 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{item.title}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[9px] font-mono text-neutral-400">
                            <span>{item.date}</span>
                            <span>•</span>
                            <span className="truncate">{item.description}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-mono font-black ${item.isPaidBySender ? 'text-indigo-400' : 'text-rose-400'}`}>
                            Rs.{item.amount}
                          </span>
                          <span className="block text-[8px] font-mono text-neutral-500 uppercase tracking-widest mt-0.5">
                            {item.type}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Settlement Categories Switcher Dashboard */}
      <div className="space-y-4 pt-4 border-t border-white/5 font-sans">
        <div>
          <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
            Settlement Workspace
          </span>
          <h4 className="text-sm font-extrabold text-white tracking-wide">Structured Ledgers</h4>
        </div>

        {/* 5 subtabs scrollable bar */}
        <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none shrink-0 border-b border-white/5">
          {[
            { id: 'active', label: 'Active Group' },
            { id: 'previous', label: 'Previous Groups' },
            { id: 'completed', label: 'Settled' },
            { id: 'receivables', label: 'Receivables' },
            { id: 'payables', label: 'Payables' },
            { id: 'confirmations', label: `Approvals${incomingPending.length > 0 ? ` (${incomingPending.length})` : ''}` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSettleCategoryTab(tab.id as any)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg border shrink-0 transition-all cursor-pointer ${
                settleCategoryTab === tab.id
                  ? 'bg-emerald-500 border-emerald-500 text-slate-950 font-black shadow'
                  : 'bg-slate-900 border-white/15 text-neutral-400 hover:text-white hover:border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Categories content area */}
        <div className="space-y-2.5">
          {(() => {
            // Get debts using finance algorithm
            const { debts } = calculateBalances(expenses, members);
            
            // 1. Filter debts to active group details
            const userActiveMembership = memberships?.find(m => m.userId === currentUserLinkedId && m.status === 'active');
            const activeGroupId = userActiveMembership?.groupId || 'it_lunch_team';
            const activeGroupObj = groups?.find(g => g.id === activeGroupId);
            
            // Active group debts (where both members belong to active group)
            const activeGroupMembers = memberships?.filter(ms => ms.groupId === activeGroupId && ms.status === 'active').map(ms => ms.userId) || members.filter(m => m.role !== 'super_admin').map(m => m.id);
            const activeDebts = debts.filter(d => activeGroupMembers.includes(d.fromId) && activeGroupMembers.includes(d.toId));

            // Privacy rules: users see their own settlements, roles, etc. Admins see all.
            const filteredActiveDebts = (currentUserRole === 'super_admin' || currentUserRole === 'group_admin') 
              ? activeDebts 
              : activeDebts.filter(d => d.fromId === currentUserLinkedId || d.toId === currentUserLinkedId);

            if (settleCategoryTab === 'active') {
              return (
                <div className="space-y-2.5 animate-fadeIn">
                  <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold">
                    Balances in: {activeGroupObj?.name || 'IT Lunch Team'} ({filteredActiveDebts.length})
                  </span>
                  {filteredActiveDebts.length === 0 ? (
                    <div className="text-center py-6 bg-slate-900/40 rounded-xl text-neutral-500 text-xs">
                      All settled up inside this active pool! No outstanding debts.
                    </div>
                  ) : (
                    filteredActiveDebts.map((d, index) => (
                      <div key={index} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl flex items-center justify-between">
                        <div>
                          <p className="text-xs text-white">
                            <strong>{d.fromName}</strong> owes <strong>{d.toName}</strong>
                          </p>
                          <span className="text-[9px] font-mono text-neutral-500">Active Pool • {activeGroupObj?.name || 'Primary'}</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-rose-400">Rs.{Math.round(d.amount)}</span>
                      </div>
                    ))
                  )}
                </div>
              );
            }

            if (settleCategoryTab === 'previous') {
              // 2. Previous Group Settlements
              const exitedMemberships = memberships?.filter(m => m.userId === currentUserLinkedId && m.status === 'exited') || [];
              const exitedGroupIds = exitedMemberships.map(m => m.groupId);

              const userHistSettleRecords = historicalSettlements?.filter(hs => exitedGroupIds.includes(hs.previousGroupId) || hs.userId === currentUserLinkedId) || [];
              
              if (userHistSettleRecords.length === 0) {
                return (
                  <div className="text-center py-6 bg-slate-900/40 rounded-xl text-neutral-500 text-xs animate-fadeIn">
                    No historical pending debts from previous/archived groups.
                  </div>
                );
              }

              return (
                <div className="space-y-2.5 animate-fadeIn">
                  <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold">
                    Archived Settlement Records ({userHistSettleRecords.length})
                  </span>
                  {userHistSettleRecords.map((hs) => {
                    const prevGrp = groups?.find(g => g.id === hs.previousGroupId);
                    const userObj = members.find(m => m.id === hs.userId);
                    return (
                      <div key={hs.settlementId} className="p-3.5 bg-slate-900/60 border border-yellow-500/10 rounded-2xl space-y-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <h5 className="text-xs font-bold text-white">Former Group: {prevGrp?.name || 'Exited Group'}</h5>
                            <p className="text-[9px] font-mono text-amber-400 uppercase tracking-widest mt-0.5 font-bold">Status: {hs.status}</p>
                          </div>
                          <span className="text-[10px] bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 px-2.5 py-0.5 rounded-full font-mono font-bold">
                            {hs.receivableAmount > 0 ? `Receivable: Rs.${hs.receivableAmount}` : `Payable: Rs.${hs.payableAmount}`}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-neutral-400 leading-normal">
                          This represents financial relationship history of <strong>{userObj?.name || 'User'}</strong> preserved after leaving the group.
                        </p>
                      </div>
                    );
                  })}
                </div>
              );
            }

            if (settleCategoryTab === 'completed') {
              // 3. Completed settled transactions
              const securedSettleHistory = secureQuerySettlements(settlementHistory, currentUserRole, currentUserLinkedId, members);
              if (securedSettleHistory.length === 0) {
                return (
                  <div className="text-center py-6 bg-slate-900/40 rounded-xl text-neutral-500 text-xs animate-fadeIn">
                    No recorded payouts finalized yet.
                  </div>
                );
              }
              return (
                <div className="space-y-2 animate-fadeIn">
                  <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold">
                    Finalized cash transfers ({securedSettleHistory.length})
                  </span>
                  {securedSettleHistory.map((s) => (
                    <div key={s.id} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-4 rounded-full bg-emerald-950 text-emerald-400 text-[8px] flex items-center justify-center font-bold">✓</div>
                        <div>
                          <p className="text-xs text-white"><strong>{s.fromName}</strong> paid <strong>{s.toName}</strong></p>
                          <p className="text-[9px] font-mono text-neutral-500">{s.date}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-400">Rs.{s.amount}</span>
                    </div>
                  ))}
                </div>
              );
            }

            if (settleCategoryTab === 'receivables') {
              // 4. Pending Receivables: others owe currentUser
              const myReceivables = debts.filter(d => d.toId === currentUserLinkedId && d.amount > 0);
              if (myReceivables.length === 0) {
                return (
                  <div className="text-center py-6 bg-slate-900/40 rounded-xl text-neutral-500 text-xs animate-fadeIn">
                    You have no active pending receivables. Nobody owes you!
                  </div>
                );
              }
              return (
                <div className="space-y-2 animate-fadeIn">
                  <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold">
                    Money others owe me ({myReceivables.length})
                  </span>
                  {myReceivables.map((r, i) => (
                    <div key={i} className="p-3 bg-slate-900/60 border border-emerald-500/15 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="text-xs text-white"><strong>{r.fromName}</strong> owes you</p>
                        <span className="text-[9px] font-mono text-[#10b981] uppercase tracking-widest font-bold">PENDING COLLECT</span>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-[#10b981]">Rs.{Math.round(r.amount)}</span>
                    </div>
                  ))}
                </div>
              );
            }

            if (settleCategoryTab === 'payables') {
              // 5. Pending Payables: currentUser owes others
              const myPayables = debts.filter(d => d.fromId === currentUserLinkedId && d.amount > 0);
              if (myPayables.length === 0) {
                return (
                  <div className="text-center py-6 bg-slate-900/40 rounded-xl text-neutral-500 text-xs animate-fadeIn">
                    You have no active pending payables. Excellent!
                  </div>
                );
              }
              return (
                <div className="space-y-2 animate-fadeIn">
                  <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold">
                    Money you owe to others ({myPayables.length})
                  </span>
                  {myPayables.map((p, i) => (
                    <div key={i} className="p-3 bg-slate-900/60 border border-rose-500/15 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="text-xs text-white">You owe <strong>{p.toName}</strong></p>
                        <span className="text-[9px] font-mono text-rose-400 uppercase tracking-widest font-bold">PENDING OUTFLOW</span>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-rose-400">Rs.{Math.round(p.amount)}</span>
                    </div>
                  ))}
                </div>
              );
            }

            if (settleCategoryTab === 'confirmations') {
              const incomingPending = paymentConfirmations.filter(
                (c) => c.toId?.toLowerCase() === currentUserLinkedId?.toLowerCase() && c.status === 'pending'
              );
              const sentPending = paymentConfirmations.filter(
                (c) => c.fromId?.toLowerCase() === currentUserLinkedId?.toLowerCase() && c.status === 'pending'
              );
              const completedHistory = paymentConfirmations.filter(
                (c) => (c.fromId?.toLowerCase() === currentUserLinkedId?.toLowerCase() || c.toId?.toLowerCase() === currentUserLinkedId?.toLowerCase()) && c.status !== 'pending'
              );

              return (
                <div className="space-y-4 animate-fadeIn">
                  
                  {/* Incoming Approvals (Action Required) */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono text-emerald-400 block uppercase font-bold tracking-wider">
                      Verify Incoming Payments (Action Required)
                    </span>
                    {incomingPending.length === 0 ? (
                      <div className="p-4 text-center bg-slate-900/40 rounded-xl text-neutral-500 text-xs border border-white/5">
                        No pending payments require your verification right now.
                      </div>
                    ) : (
                      incomingPending.map((item) => (
                        <div key={item.id} className="p-4 bg-slate-900 border border-indigo-500/20 rounded-2xl space-y-3.5 shadow-xl">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="text-xs text-white">
                                <span className="font-extrabold text-[#10b981]">{item.fromName}</span> says they paid you
                              </p>
                              <span className="text-[9px] font-mono text-neutral-400 block mt-0.5 uppercase tracking-wider">{item.date}</span>
                            </div>
                            <span className="text-sm font-mono font-black text-emerald-400">Rs.{item.amount}</span>
                          </div>
                          
                          {/* Confirm/Reject CTAs */}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => onConfirmPayment?.(item.id)}
                              className="flex-1 h-8.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold text-[11px] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow transition-all"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5px]" />
                              Confirm Receipt
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectPayment?.(item.id)}
                              className="h-8.5 px-3 bg-[#be123c]/20 hover:bg-[#be123c]/30 text-rose-400 font-sans font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 cursor-pointer border border-[#be123c]/25 transition-all"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Decline
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Outgoing Pending Verification */}
                  <div className="space-y-2 pt-2">
                    <span className="text-[10px] font-mono text-indigo-400 block uppercase font-bold tracking-wider">
                      Sent Payments (Awaiting Recipient Verification)
                    </span>
                    {sentPending.length === 0 ? (
                      <div className="p-4 text-center bg-slate-900/40 rounded-xl text-neutral-500 text-xs border border-white/5">
                        No sent payments are awaiting recipient receipt verification.
                      </div>
                    ) : (
                      sentPending.map((item) => (
                        <div key={item.id} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl flex items-center justify-between text-xs">
                          <div>
                            <p className="text-white">You notified <strong>{item.toName}</strong></p>
                            <span className="text-[9px] font-mono text-neutral-500 block">Sent on {item.date}</span>
                          </div>
                          <div className="text-right flex flex-col items-end gap-1">
                            <span className="font-mono font-black text-white">Rs.{item.amount}</span>
                            <span className="text-[8px] font-mono text-yellow-500 uppercase tracking-widest font-extrabold flex items-center gap-1">
                              <span className="h-1.5 w-1.5 bg-yellow-400 rounded-full animate-ping"></span>
                              Awaiting Verification
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Verification logs history */}
                  {completedHistory.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <span className="text-[10px] font-mono text-neutral-500 block uppercase font-bold tracking-wider">
                        Settlement Verification History ({completedHistory.length})
                      </span>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {completedHistory.map((item) => (
                          <div key={item.id} className="p-2.5 bg-slate-900/40 border border-white/5 rounded-lg flex items-center justify-between text-[11px]">
                            <div>
                              <p className="text-neutral-300">
                                {item.fromName} → {item.toName}
                              </p>
                              <span className="text-[9px] font-mono text-neutral-500">{item.date}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-white block">Rs.{item.amount}</span>
                              <span className={`text-[8px] font-mono tracking-widest uppercase font-bold ${item.status === 'confirmed' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {item.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              );
            }

            return null;
          })()}
        </div>
      </div>

    </div>
  );
}
