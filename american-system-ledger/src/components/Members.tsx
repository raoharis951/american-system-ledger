import React, { useState } from 'react';
import { Member, UserRole, MemberStatus, Group, GroupMembership, HistoricalSettlement, Expense, GroupInvitation } from '../types';
import { 
  UserPlus, ToggleLeft, ToggleRight, Trash2, Edit2, ShieldAlert, Check, Calendar, Mail, Shield, 
  Users, LogOut, PlusCircle, History, CheckCircle2, ChevronRight, XCircle, Users2,
  Copy, Plus, Search, Send, X, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { calculateBalances } from '../utils/finance';

interface MembersProps {
  members: Member[];
  onAddMember: (member: Omit<Member, 'id' | 'joinDate' | 'avatarColor' | 'initials' | 'uniqueId'>) => void;
  onUpdateMember: (id: string, updatedMember: Partial<Member>) => void;
  onDeleteMember: (id: string) => void;
  currentUserRole: UserRole;
  groups?: Group[];
  memberships?: GroupMembership[];
  historicalSettlements?: HistoricalSettlement[];
  onJoinGroup: (groupId: string, userId: string) => void;
  onCreateGroup: (name: string, description: string, userId: string) => void;
  onLeaveGroup: (groupId: string, userId: string) => void;
  currentUserLinkedId: string;
  expenses: Expense[];
  invitations: GroupInvitation[];
  onSendInvite: (groupId: string, senderId: string, receiverUniqueId: string) => void;
  onAcceptInvite: (inviteId: string) => void;
  onDeclineInvite: (inviteId: string) => void;
  onRemoveMemberFromGroup: (groupId: string, userId: string) => void;
}

export default function Members({
  members,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  currentUserRole,
  groups = [],
  memberships = [],
  historicalSettlements = [],
  onJoinGroup,
  onCreateGroup,
  onLeaveGroup,
  currentUserLinkedId,
  expenses,
  invitations = [],
  onSendInvite,
  onAcceptInvite,
  onDeclineInvite,
  onRemoveMemberFromGroup,
}: MembersProps) {
  // Add Member State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('member');
  const [status, setStatus] = useState<MemberStatus>('active');

  // Edit Member State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('member');
  const [editStatus, setEditStatus] = useState<MemberStatus>('active');

  // Invitation Modal State
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [searchUserId, setSearchUserId] = useState('');
  const [searchedUser, setSearchedUser] = useState<Member | null>(null);
  const [searchAttempted, setSearchAttempted] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  // Active sub-tab under Roster
  const [subTab, setSubTab] = useState<'roster' | 'admin'>('roster');

  // Group Workspace Form State
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [joinSelectedGroupId, setJoinSelectedGroupId] = useState('');

  // Info Banners
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Find User Active Group Context
  const activeMembership = memberships.find(m => m.userId === currentUserLinkedId && m.status === 'active');
  const activeGroupId = activeMembership?.groupId || null;
  const activeGroup = groups.find(g => g.id === activeGroupId && g.status === 'active') || null;

  const isSuperAdmin = currentUserRole === 'super_admin';
  const isGroupAdmin = activeGroup !== null && activeGroup.createdBy === currentUserLinkedId;
  const isAdmin = isSuperAdmin || isGroupAdmin;

  // Active group members filtering
  const activeGroupMemberships = memberships.filter(m => m.groupId === activeGroupId && m.status === 'active');
  const activeGroupMemberIds = activeGroupMemberships.map(m => m.userId);
  const activeGroupMembers = members.filter(m => activeGroupMemberIds.includes(m.id));

  // Legacy exited memberships
  const exitedMemberships = memberships.filter(m => m.userId === currentUserLinkedId && m.status === 'exited');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please specify a valid member name.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanEmail = email.trim() || `${name.toLowerCase().replace(/\s+/g, '')}@americansystem.us`;
    
    if (email.trim() && !emailPattern.test(email)) {
      setErrorMsg('Please enter a valid email format.');
      return;
    }

    const duplicate = members.find(m => m.name.toLowerCase() === name.trim().toLowerCase());
    if (duplicate) {
      setErrorMsg('A member with this name already exists in the ledger.');
      return;
    }

    onAddMember({
      name: name.trim(),
      email: cleanEmail,
      role,
      status,
    });

    setName('');
    setEmail('');
    setRole('member');
    setStatus('active');
    setErrorMsg('');
    setSuccessMsg('New member added successfully!');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleStartEdit = (m: Member) => {
    setEditingId(m.id);
    setEditName(m.name);
    setEditEmail(m.email);
    setEditRole(m.role);
    setEditStatus(m.status);
  };

  const handleSaveEdit = (id: string) => {
    if (!editName.trim()) return;
    onUpdateMember(id, {
      name: editName.trim(),
      email: editEmail.trim(),
      role: editRole,
      status: editStatus,
    });
    setEditingId(null);
    setSuccessMsg('Member profile updated successfully!');
    setTimeout(() => setSuccessMsg(''), 2000);
  };

  // Group creation handling
  const handleGroupCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) {
      setErrorMsg('Please specify a valid group name');
      return;
    }

    if (activeGroup && !isAdmin) {
      setErrorMsg('You must leave your current group before creating another group.');
      return;
    }

    try {
      onCreateGroup(newGroupName.trim(), newGroupDesc.trim(), currentUserLinkedId);
      setNewGroupName('');
      setNewGroupDesc('');
      setErrorMsg('');
      setSuccessMsg(`Group "${newGroupName}" created and joined successfully!`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error occurred creating group');
    }
  };

  // Group join handling
  const handleGroupJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinSelectedGroupId) {
      setErrorMsg('Please select a group to join');
      return;
    }

    if (activeGroup && !isAdmin) {
      setErrorMsg('You must leave your current group before joining another group.');
      return;
    }

    try {
      onJoinGroup(joinSelectedGroupId, currentUserLinkedId);
      setErrorMsg('');
      const joinedGrp = groups.find(g => g.id === joinSelectedGroupId);
      setSuccessMsg(`Successfully joined group "${joinedGrp?.name || 'New Group'}"!`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error joining group');
    }
  };

  // Group leave handling with strict math check
  const handleGroupLeaveClick = () => {
    if (!activeGroupId) return;

    // Run outstanding debt calculations for active pool
    const activeExp = expenses.filter(e => (e.groupId || 'it_lunch_team') === activeGroupId);
    const activePoolMemberships = memberships.filter(m => m.groupId === activeGroupId);
    const activePoolMemberIds = activePoolMemberships.map(m => m.userId);
    const activePoolMembers = members.filter(m => activePoolMemberIds.includes(m.id));

    const { debts } = calculateBalances(activeExp, activePoolMembers);
    const myOwedAmount = debts
      .filter(d => d.fromId === currentUserLinkedId)
      .reduce((sum, d) => sum + d.amount, 0);

    if (myOwedAmount > 0 && !isAdmin) {
      setErrorMsg('You cannot leave the group because you still owe money to group members. Please settle all payable balances first.');
      return;
    }

    try {
      onLeaveGroup(activeGroupId, currentUserLinkedId);
      setErrorMsg('');
      setSuccessMsg('You have successfully left the group. Receivables were preserved under previous settlements block.');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error leaving group');
    }
  };

  const myPendingCount = invitations.filter(i => i.receiverId === currentUserLinkedId && i.status === 'pending').length;

  const handleSearchUser = () => {
    setInviteError('');
    setInviteSuccess('');
    const trimmed = searchUserId.trim().toUpperCase();
    if (!trimmed) {
      setInviteError('Please specify a Unique User ID to query.');
      return;
    }
    const found = members.find(m => m.uniqueId === trimmed);
    setSearchedUser(found || null);
    setSearchAttempted(true);
  };

  const handleSendInviteClick = () => {
    setInviteError('');
    setInviteSuccess('');
    if (!activeGroupId) {
      setInviteError('You are not currently registered in an active eating group. Please create or join one first!');
      return;
    }
    if (!searchedUser) return;

    try {
      onSendInvite(activeGroupId, currentUserLinkedId, searchedUser.uniqueId);
      setInviteSuccess(`Group Request successfully dispatched to ${searchedUser.name}!`);
      setSearchUserId('');
      setSearchedUser(null);
      setSearchAttempted(false);
      setTimeout(() => {
        setIsInviteModalOpen(false);
        setInviteSuccess('');
      }, 1800);
    } catch (err: any) {
      setInviteError(err.message || 'Error transmitting invite request.');
    }
  };

  const handleAcceptInviteClick = (inviteId: string) => {
    try {
      onAcceptInvite(inviteId);
      setSuccessMsg('Successfully accepted invitation and joined group!');
      setErrorMsg('');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error accepting invite.');
      setSuccessMsg('');
    }
  };

  const handleDeclineInviteClick = (inviteId: string) => {
    try {
      onDeclineInvite(inviteId);
      setSuccessMsg('Successfully declined group invitation request.');
      setErrorMsg('');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error declining invite.');
      setSuccessMsg('');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 font-sans space-y-5 bg-slate-950 pb-24">
      {/* Page Header */}
      <div>
        <span className="text-[10px] font-mono tracking-widest text-[#10b981] font-bold uppercase">
          Unified Food Groups
        </span>
        <h2 className="text-xl font-extrabold text-white tracking-tight">Roster & Memberships</h2>
        <p className="text-xs text-neutral-400 mt-1">
          {activeGroup ? `Currently active inside "${activeGroup.name}"` : 'Manage group registration, or create a culinary team'}
        </p>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-white/5 pb-1">
        <button
          onClick={() => setSubTab('roster')}
          className={`px-4.5 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer min-h-[44px] ${
            subTab === 'roster'
              ? 'bg-[#10b981] text-slate-950 font-black'
              : 'text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10'
          }`}
        >
          <Users className="w-4 h-4" />
          {currentUserRole === 'super_admin' ? 'Members Directory' : 'My Group & Directory'}
        </button>
        <button
          onClick={() => setSubTab('admin')}
          className={`px-4.5 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 relative cursor-pointer min-h-[44px] ${
            subTab === 'admin'
              ? 'bg-[#10b981] text-slate-950 font-black'
              : 'text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10'
          }`}
        >
          <Shield className="w-4 h-4" />
          Global Admin Panel
        </button>
      </div>

      {/* Message feedback */}
      <AnimatePresence>
        {successMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -4 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0 }}
            className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2.5 text-xs text-emerald-400"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -4 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0 }}
            className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center gap-2.5 text-xs text-rose-400"
          >
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {subTab === 'roster' && (
        <div className="space-y-6 animate-fadeIn">
          {isSuperAdmin ? (
            /* Super Admin View: View & Manage the global directory */
            <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4">
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                <div className="flex items-center gap-2 text-left">
                  <Shield className="w-4.5 h-4.5 text-[#10b981]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">Global Members Directory</h3>
                </div>
                <span className="text-[10px] font-mono px-2.5 py-0.5 bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/25 rounded-full font-bold">
                  Total Accounts: {members.filter(m => m.role !== 'super_admin').length}
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed text-left">
                As the Platform Super Administrator, you have global directory visibility. Super admins are excluded from group operations, rosters, and financial splits to secure structural separation of duties. You can view, search, deactivate, or delete accounts here. Standard members can register accounts and join eating groups by requesting access.
              </p>

              {/* Members List with complete editing forms */}
              <div className="space-y-3 pt-2">
                {members.filter(m => m.role !== 'super_admin').map((m) => {
                  const isEditing = editingId === m.id;
                  // Get user's active membership group
                  const ms = memberships.find(ms_obj => ms_obj.userId === m.id && ms_obj.status === 'active');
                  const userGrp = ms ? groups.find(g => g.id === ms.groupId) : null;

                  return (
                    <div 
                      key={m.id} 
                      className={`bg-slate-950 border ${
                        m.status === 'active' ? 'border-white/5' : 'border-rose-500/10 opacity-75'
                      } rounded-2xl p-3.5 transition-all text-left`}
                    >
                      {isEditing ? (
                        <div className="space-y-3.5 text-left">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[9px] font-mono text-neutral-500 uppercase mb-1">Name</label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full h-9 bg-slate-900 border border-white/10 rounded-lg text-xs text-white px-2.5 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-mono text-neutral-500 uppercase mb-1">Email</label>
                              <input
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                className="w-full h-9 bg-slate-900 border border-white/10 rounded-lg text-xs text-white px-2.5 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                            <div>
                              <label className="block text-[9px] font-mono text-neutral-500 uppercase mb-1">Status</label>
                              <select
                                value={editStatus}
                                onChange={(e) => setEditStatus(e.target.value as MemberStatus)}
                                className="w-full h-9 bg-slate-900 border border-white/10 rounded-lg text-xs text-white px-2 focus:outline-none"
                              >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[9px] font-mono text-neutral-500 uppercase mb-1">Role</label>
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value as UserRole)}
                                className="w-full h-9 bg-slate-900 border border-white/10 rounded-lg text-xs text-white px-2 focus:outline-none"
                              >
                                <option value="member">Member</option>
                                <option value="group_admin">Group Admin</option>
                                <option value="super_admin">Super Admin</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-1 border-t border-white/5">
                            <button
                              onClick={() => setEditingId(null)}
                              className="text-[10px] font-mono text-neutral-400 hover:text-white px-2.5 py-1 rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleSaveEdit(m.id)}
                              className="bg-[#10b981] text-slate-950 text-[10px] font-extrabold px-3.5 py-1.5 rounded-lg hover:bg-[#10b981]/90 active:scale-95 transition-transform cursor-pointer"
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
                          <div className="flex items-center gap-3 text-left">
                            <div className={`h-8.5 w-8.5 rounded-full ${m.avatarColor || 'bg-slate-800'} text-white font-black text-[11px] flex items-center justify-center shrink-0 border border-white/10`}>
                              {m.initials || m.name.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="text-left min-w-0">
                              <h5 className="text-[11.5px] font-bold text-white flex items-center gap-1.5 truncate">
                                {m.name}
                                {m.status === 'inactive' && (
                                  <span className="text-[7.5px] bg-rose-500/10 text-rose-400 tracking-wider uppercase font-mono px-1 rounded border border-rose-500/20">Deactivated</span>
                                )}
                              </h5>
                              <p className="text-[9.5px] text-neutral-400 truncate mt-0.5">{m.email}</p>
                              <p className="text-[8.5px] text-neutral-500 font-mono mt-0.5">
                                Role: <span className="text-[#10b981]">{m.role.toUpperCase()}</span> • Group: <span className={userGrp ? "text-indigo-400 font-bold" : "text-neutral-500"}>{userGrp ? userGrp.name : 'Unassigned'}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 justify-end">
                            <button
                              onClick={() => {
                                onUpdateMember(m.id, { status: m.status === 'active' ? 'inactive' : 'active' });
                              }}
                              className="p-1 hover:bg-white/5 rounded text-neutral-400 hover:text-[#10b981] transition-colors cursor-pointer"
                              title={m.status === 'active' ? 'Deactivate' : 'Activate'}
                            >
                              {m.status === 'active' ? (
                                <ToggleRight className="w-5 h-5 text-[#10b981]" />
                              ) : (
                                <ToggleLeft className="w-5 h-5 text-neutral-500" />
                              )}
                            </button>
                            <button
                              onClick={() => handleStartEdit(m)}
                              className="p-1.5 hover:bg-white/5 rounded text-neutral-400 hover:text-white cursor-pointer"
                              title="Edit user details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {m.role !== 'super_admin' && (
                              <button
                                onClick={() => onDeleteMember(m.id)}
                                className="p-1.5 hover:bg-white/5 rounded text-rose-400 hover:text-rose-300 cursor-pointer"
                                title="Delete user"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* --- SECTION 1: MY GROUP MEMBERS --- */}
              <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4">
        <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
          <div className="flex items-center gap-2">
            <Users className="w-4.5 h-4.5 text-[#10b981]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">My Group Members</h3>
          </div>
          {activeGroup && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setInviteSuccess('');
                  setInviteError('');
                  setSearchUserId('');
                  setSearchedUser(null);
                  setSearchAttempted(false);
                  setIsInviteModalOpen(true);
                }}
                className="text-[10px] px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/20 hover:border-emerald-500 rounded-lg text-emerald-400 font-extrabold flex items-center gap-1 transition-all cursor-pointer"
              >
                <UserPlus className="w-3 h-3" />
                Add Member
              </button>

              <button
                onClick={handleGroupLeaveClick}
                className="text-[10px] px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/20 hover:border-rose-500 rounded-lg text-rose-400 font-extrabold flex items-center gap-1 transition-all cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Leave Group
              </button>
            </div>
          )}
        </div>

        {activeGroup ? (
          <div className="space-y-3.5">
            <div className="p-3 bg-slate-950/60 border border-white/5 rounded-xl">
              <h4 className="text-xs font-bold text-white mb-0.5">{activeGroup.name}</h4>
              <p className="text-[10.5px] text-neutral-400 leading-normal">{activeGroup.description || 'Active culinary eating and settlement workspace.'}</p>
            </div>

            {/* Structured Table Directory */}
            <div className="space-y-2.5">
              {activeGroupMembers.length === 0 ? (
                <p className="text-xs text-neutral-500 py-3 text-center">No active members joined.</p>
              ) : (
                activeGroupMembers.map((m) => {
                  const mm = memberships.find(ms => ms.userId === m.id && ms.groupId === activeGroupId);
                  return (
                    <div 
                      key={m.id}
                      className="p-3.5 bg-slate-950/70 border border-white/5 rounded-2xl flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-9 w-9 rounded-full ${m.avatarColor || 'bg-slate-800'} border border-white/10 text-white font-black text-xs flex items-center justify-center shrink-0`}>
                          {m.initials || m.name.substring(0,2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                            {m.name} {m.id === currentUserLinkedId ? <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-mono font-bold px-1 py-0.2 rounded border border-emerald-500/20">Me</span> : ''}
                          </p>
                          <div className="flex items-center gap-2 text-[9px] font-mono mt-0.5 text-neutral-400">
                            <span className="text-emerald-400">ID: {m.uniqueId}</span>
                            <span>•</span>
                            <span>Joined: {mm?.joinDate || '2026-06-01'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`px-2 py-0.5 text-[8px] font-mono tracking-wider font-extrabold uppercase rounded border ${
                          m.status === 'active' 
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                            : 'bg-rose-500/10 border-rose-500/10 text-rose-400'
                        }`}>
                          {m.status}
                        </span>

                        {/* Expel member button (Admin override) */}
                        {isAdmin && m.id !== currentUserLinkedId && (
                          <button
                            onClick={() => onRemoveMemberFromGroup(activeGroupId, m.id)}
                            className="h-7 px-2.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-400 border border-rose-500/25 hover:border-rose-500 rounded-lg text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                            title="Remove from group"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        ) : (
          <div className="p-6 bg-slate-950 border border-white/5 rounded-2xl text-center space-y-2.5">
            <Users2 className="w-8 h-8 text-neutral-600 mx-auto opacity-70" />
            <h4 className="text-sm font-bold text-white">No Active Group Found</h4>
            <p className="text-xs text-neutral-400 max-w-sm mx-auto leading-relaxed">
              Standard members can only reside inside <strong>one active eating group</strong> at a time.
              Please join an active team from the directory below or deploy a new workspace.
            </p>
          </div>
        )}
      </div>

      {/* --- SECTION 2: JOIN OR CREATE GROUP (ONE ACTIVE GROUP CONSTRAINT) --- */}
      {!activeGroup || isAdmin ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Join Panel */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Join Eating Group</h3>
            <form onSubmit={handleGroupJoinSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase mb-1">Select Active Group</label>
                <select
                  value={joinSelectedGroupId}
                  onChange={(e) => setJoinSelectedGroupId(e.target.value)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none"
                >
                  <option value="">-- Choose active pool --</option>
                  {groups.filter(g => g.status === 'active').map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Join existing group
              </button>
            </form>
          </div>

          {/* Create Panel */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Create New Group</h3>
            <form onSubmit={handleGroupCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase mb-1">Group Name</label>
                <input
                  type="text"
                  placeholder="e.g. IT Lunch Team"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[9px] font-mono text-neutral-500 font-bold uppercase mb-1">Brief Description</label>
                <input
                  type="text"
                  placeholder="Daily office meals split log"
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-indigo-500 hover:bg-indigo-400 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Create and join group
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-white/5 p-4 rounded-2xl flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Active Group Constraint Active</h4>
            <p className="text-[11px] text-neutral-400 leading-normal">
              You are currently registered in <strong>{activeGroup.name}</strong>.
              You must leave your current group before joining another group or creating a new team.
            </p>
          </div>
        </div>
      )}

      {/* --- SECTION 3: RECENTLY EXITED / LEGACY HISTORIC GROUPS (READ-ONLY) --- */}
      <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
          <History className="w-4.5 h-4.5 text-[#a855f7]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-white font-sans">Historical Group Records</h3>
        </div>

        {exitedMemberships.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">No exited, legacy, or historical group records found.</p>
        ) : (
          <div className="space-y-3">
            {exitedMemberships.map((em) => {
              const exitedGrp = groups.find(g => g.id === em.groupId);
              const histSettSObj = historicalSettlements.find(hs => hs.previousGroupId === em.groupId && hs.userId === em.userId);
              
              const grpExpenses = expenses.filter(e => e.groupId === em.groupId);

              return (
                <div 
                  key={em.id}
                  className="p-3.5 bg-slate-950 border border-amber-500/10 rounded-xl flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-extrabold text-white truncate">{exitedGrp?.name || 'Legacy Group Archive'}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[9px] font-mono text-neutral-400">
                      <span>Joined: {em.joinDate}</span>
                      <span>•</span>
                      <span className="text-amber-400 font-bold">Exited: {em.exitDate || '2026-06-02'}</span>
                      <span>•</span>
                      <span>Total food item records: {grpExpenses.length}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block px-1.5 py-0.5 border border-[#a855f7]/20 bg-[#a855f7]/10 text-[#a855f7] rounded-sm text-[8px] font-mono uppercase tracking-widest font-black">
                      Exited
                    </span>
                    <p className="text-[9px] font-mono text-neutral-500 mt-1">
                      {histSettSObj ? `Outstanding: Rs.${histSettSObj.receivableAmount}` : 'Settled on exit'}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
            </>
          )}
        </div>
      )}

      {subTab === 'admin' && (
        <div className="space-y-4 animate-fadeIn">
          {isSuperAdmin ? (
            <div className="bg-slate-900 border border-white/5 rounded-2xl p-4.5 space-y-4.5">
          <div className="border-b border-white/5 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Global Directory Workspace (Admin panel)</h3>
          </div>

          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-mono text-neutral-400 font-bold uppercase mb-1">Member Name (Must match login exact spelling)</label>
                <input
                  type="text"
                  placeholder="e.g. Haris, Saad"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[9px] font-mono text-neutral-400 font-bold uppercase mb-1">Billing Email (Must match auth exact spelling)</label>
                <input
                  type="email"
                  placeholder="e.g. haris@americansystem.us"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2.5 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-[9px] font-mono text-neutral-400 font-bold uppercase mb-1">Activation Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MemberStatus)}
                  className="w-full h-10 bg-slate-950 border border-white/10 rounded-xl text-xs text-white px-2 focus:outline-none"
                >
                  <option value="active">Active (Eats Daily)</option>
                  <option value="inactive">Inactive (Deactivated)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-10 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
            >
              <UserPlus className="w-4 h-4" />
              Register Member
            </button>
          </form>

          {/* Directory roster listing */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white tracking-wide uppercase">Roster Directory ({members.filter(m => m.role !== 'super_admin').length})</h4>

            <div className="space-y-2.5">
              {members.filter(m => m.role !== 'super_admin').map((m) => {
                const isEditing = editingId === m.id;
                return (
                  <div 
                    key={m.id} 
                    className={`bg-slate-950 border ${
                      m.status === 'active' ? 'border-white/5' : 'border-rose-500/10 opacity-70'
                    } rounded-2xl p-3.5 transition-all`}
                  >
                    {isEditing ? (
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[9px] font-mono text-neutral-500 uppercase">Edit Name</label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-white px-2 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-mono text-neutral-500 uppercase">Edit Email</label>
                            <input
                              type="email"
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              className="w-full h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-white px-2 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                          <div>
                            <label className="block text-[9px] font-mono text-neutral-500 uppercase">Edit Status</label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as MemberStatus)}
                              className="w-full h-8 bg-slate-950 border border-white/10 rounded-lg text-xs text-white px-1 focus:outline-none"
                            >
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-1 border-t border-white/5">
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-[10px] font-mono text-neutral-400 hover:text-white px-2.5 py-1 rounded"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveEdit(m.id)}
                            className="bg-emerald-500 text-slate-950 text-[10px] font-bold px-3 py-1 rounded-lg hover:bg-emerald-400 active:scale-95 transition-transform"
                          >
                            Save Profiles
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`h-9 w-9 rounded-full ${m.avatarColor || 'bg-slate-850'} border border-white/10 text-white font-black text-xs flex items-center justify-center relative shadow-md`}>
                            {m.initials}
                          </div>

                          <div>
                            <h5 className="text-xs font-bold text-white flex items-center gap-1.5 animate-fadeIn">
                              {m.name}
                              {m.status === 'inactive' && (
                                <span className="text-[8px] bg-rose-500/10 text-rose-400 tracking-wider uppercase font-mono px-1 rounded border border-rose-500/20">Deactivated</span>
                              )}
                            </h5>
                            <p className="text-[10px] text-neutral-400 mt-0.5 flex items-center gap-1">
                              <Mail className="w-3 h-3 text-neutral-500" />
                              {m.email}
                            </p>
                            <p className="text-[9px] text-neutral-500 mt-0.5 flex items-center gap-1 font-mono">
                              <Calendar className="w-3 h-3" /> Join: {m.joinDate || '2026-06-01'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onUpdateMember(m.id, { status: m.status === 'active' ? 'inactive' : 'active' })}
                            className="p-1 hover:bg-white/5 rounded text-neutral-400 hover:text-white transition-colors"
                          >
                            {m.status === 'active' ? (
                              <ToggleRight className="w-6 h-6 text-emerald-400" />
                            ) : (
                              <ToggleLeft className="w-6 h-6 text-neutral-500" />
                            )}
                          </button>

                          <button
                            onClick={() => handleStartEdit(m)}
                            className="p-1.5 hover:bg-white/5 rounded text-neutral-400 hover:text-white"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onDeleteMember(m.id)}
                            className="p-1.5 hover:bg-white/5 rounded text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
            <div className="bg-slate-900/60 border border-white/5 rounded-3xl p-8 text-center space-y-4 animate-fadeIn">
              <div className="relative h-16 w-16 bg-slate-950 border-2 border-dashed border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto shadow-xl animate-pulse">
                <Shield className="w-8 h-8 text-rose-400" />
                <div className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white rounded-full p-0.5 border border-slate-900 font-sans">
                  <ShieldAlert className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="space-y-2 max-w-sm mx-auto">
                <h3 className="text-sm font-sans font-black text-white uppercase tracking-wider">
                  Super Admin Configuration Only
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed font-sans">
                  You are currently logged in with a standard <strong>Member</strong> profile. To prevent system data tampering, only platform Super Administrators are permitted to manage global member rosters.
                </p>
              </div>
            </div>
          )}
        </div>
      )}



      {/* Search by Unique User ID Invitation Modal */}
      <AnimatePresence>
        {isInviteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-white/10 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl relative"
            >
              <button
                onClick={() => {
                  setIsInviteModalOpen(false);
                  setSearchedUser(null);
                  setSearchAttempted(false);
                  setSearchUserId('');
                  setInviteError('');
                  setInviteSuccess('');
                }}
                className="absolute top-4 right-4 p-1 hover:bg-white/5 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5 uppercase tracking-wide">
                  <UserPlus className="w-4 h-4 text-[#10b981]" />
                  Invite Group Member
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Search exact Unique User ID (e.g., TAL34892) to maintain security and privacy.
                </p>
              </div>

              {/* Input section */}
              <div className="space-y-2">
                <label className="block text-[9px] font-mono text-neutral-400 font-bold uppercase">Enter User ID</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="e.g. TAL34892"
                      value={searchUserId}
                      onChange={(e) => setSearchUserId(e.target.value)}
                      className="w-full h-11 bg-slate-950 border border-white/10 rounded-xl text-xs text-white pl-9 pr-3 focus:outline-none focus:border-[#10b981] font-mono uppercase transition-colors"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSearchUser();
                      }}
                    />
                    <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-3.5" />
                  </div>
                  <button
                    onClick={handleSearchUser}
                    className="h-11 px-4 bg-white hover:bg-neutral-200 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer transition-transform active:scale-95 shrink-0"
                  >
                    Search
                  </button>
                </div>
              </div>

              {/* Status/feedback block */}
              {inviteError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-[11px] text-rose-400 leading-normal flex items-start gap-2 animate-fadeIn">
                  <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{inviteError}</span>
                </div>
              )}

              {inviteSuccess && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-[11px] text-emerald-400 leading-normal flex items-start gap-2 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{inviteSuccess}</span>
                </div>
              )}

              {/* Search results display */}
              {searchAttempted && !searchedUser && !inviteError && (
                <div className="p-5 bg-slate-950 rounded-2xl border border-white/5 text-center space-y-1.5">
                  <p className="text-xs text-neutral-400">No user matched this Unique User ID.</p>
                  <p className="text-[10px] text-neutral-600">Please review exact spelling and format.</p>
                </div>
              )}

              {searchedUser && (
                <div className="p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-3.5 animate-fadeIn">
                  <p className="text-[9px] font-mono text-neutral-500 font-bold uppercase">User Found</p>
                  
                  <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-full ${searchedUser.avatarColor || 'bg-slate-800'} border border-white/10 text-white font-black text-xs flex items-center justify-center`}>
                      {searchedUser.initials || searchedUser.name.substring(0,2).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        {searchedUser.name}
                      </h4>
                      <p className="text-[10px] text-neutral-400 mt-0.5 font-mono">ID: {searchedUser.uniqueId}</p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[10px] border-t border-white/5 pt-3">
                    <span className="text-neutral-500 flex items-center gap-1">Status: <strong className="text-emerald-400 font-normal">Available</strong></span>
                    
                    <button
                      onClick={handleSendInviteClick}
                      className="h-8 px-3 bg-[#10b981] hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
                    >
                      <Send className="w-3 h-3" />
                      Send Group Request
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
