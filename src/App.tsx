import React, { useState, useEffect } from 'react';
import AndroidFrame from './components/AndroidFrame';
import IosFrame from './components/IosFrame';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import AddExpense from './components/AddExpense';
import History from './components/History';
import Settlement from './components/Settlement';
import Reports from './components/Reports';
import Members from './components/Members';
import DevHub from './components/DevHub';
import { Expense, UserProfile, Debt, WebNotification, Member, UserRole, MemberStatus, Group, GroupMembership, HistoricalSettlement, GroupInvitation, PaymentConfirmation, ActivityLog } from './types';
import { getSeedExpenses, DEFAULT_MEMBERS, calculateBalances } from './utils/finance';
import { logActivity, getAuditLogs } from './utils/security';
import { getApiUrl } from './utils/api';
import { 
  LayoutDashboard, 
  PlusCircle, 
  History as HistoryIcon, 
  CreditCard, 
  Sparkles, 
  LogOut, 
  Smartphone, 
  Monitor, 
  BarChart2, 
  Users, 
  Check, 
  AlertCircle,
  HelpCircle,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Device Mode: 'web' | 'android' | 'ios'
  const [deviceMode, setDeviceMode] = useState<'web' | 'android' | 'ios'>('web');
  
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentUserLinkedId, setCurrentUserLinkedId] = useState<string>('haris');
  
  // Active internal view tab
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'add' | 'history' | 'settle' | 'reports' | 'members'>('dashboard');

  // Ledger state synchronized with localStorage
  const [members, setMembers] = useState<Member[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlementHistory, setSettlementHistory] = useState<{ id: string; fromName: string; toName: string; amount: number; date: string }[]>([]);

  // Grouping System States
  const [groups, setGroups] = useState<Group[]>([]);
  const [memberships, setMemberships] = useState<GroupMembership[]>([]);
  const [historicalSettlements, setHistoricalSettlements] = useState<HistoricalSettlement[]>([]);
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [paymentConfirmations, setPaymentConfirmations] = useState<PaymentConfirmation[]>([]);
  // Synchronized activity logs for super admin live monitor
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  // Automatic settlement filler cross-routing
  const [pendingSettlementFiller, setPendingSettlementFiller] = useState<Debt | null>(null);

  // Dynamic status notifications inside phone status shade
  const [notifications, setNotifications] = useState<WebNotification[]>([]);

  // Bootstrap seed elements and establish real-time server-side local database sync
  useEffect(() => {
    // Fast local user fallbacks
    const savedUser = localStorage.getItem('american_system_user');
    const savedLinkId = localStorage.getItem('american_system_link_id');
    if (savedUser && savedLinkId) {
      setCurrentUser(JSON.parse(savedUser));
      setCurrentUserLinkedId(savedLinkId);
      setIsAuthenticated(true);
    }

    const syncFromDatabase = async () => {
      try {
        const response = await fetch(getApiUrl('/api/db'), {
          headers: { 'Accept': 'application/json' }
        });
        if (response.ok) {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            if (data.members) {
              setMembers(data.members);
              localStorage.setItem('american_system_members', JSON.stringify(data.members));
            }
            if (data.groups) {
              setGroups(data.groups);
              localStorage.setItem('american_system_groups', JSON.stringify(data.groups));
            }
            if (data.memberships) {
              setMemberships(data.memberships);
              localStorage.setItem('american_system_group_memberships', JSON.stringify(data.memberships));
            }
            if (data.expenses) {
              const sortedExpenses = [...data.expenses].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              setExpenses(sortedExpenses);
              localStorage.setItem('american_system_expenses', JSON.stringify(sortedExpenses));
            }
            if (data.settlements) {
              setSettlementHistory(data.settlements);
              localStorage.setItem('american_system_settlements', JSON.stringify(data.settlements));
            }
            if (data.invitations) {
              setInvitations(data.invitations);
              localStorage.setItem('american_system_group_invitations', JSON.stringify(data.invitations));
            }
            if (data.paymentConfirmations) {
              const sortedConfirmations = [...data.paymentConfirmations].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              
              // Real-time payment approvals notification engine
              const activeLinkId = localStorage.getItem('american_system_link_id') || currentUserLinkedId;
              if (activeLinkId) {
                const currentNotifiedIds = JSON.parse(localStorage.getItem('notified_payment_ids') || '[]');
                const newIncoming = sortedConfirmations.filter(c => 
                  c.toId?.toLowerCase() === activeLinkId.toLowerCase() && 
                  c.status === 'pending' && 
                  !currentNotifiedIds.includes(c.id)
                );
                
                if (newIncoming.length > 0) {
                  newIncoming.forEach(item => {
                    const fallbackName = item.fromName || 'A member';
                    pushNotification(
                      'New Payment Received for Approval',
                      `${fallbackName} has sent you a Rs.${item.amount} payment. Verify it under Settle > Approvals tab.`,
                      'settlement'
                    );
                    currentNotifiedIds.push(item.id);
                  });
                  localStorage.setItem('notified_payment_ids', JSON.stringify(currentNotifiedIds));
                }
              }

              setPaymentConfirmations(sortedConfirmations);
              localStorage.setItem('american_system_payment_confirmations', JSON.stringify(sortedConfirmations));
            }
            if (data.historicalSettlements) {
              setHistoricalSettlements(data.historicalSettlements);
              localStorage.setItem('american_system_historical_settlements', JSON.stringify(data.historicalSettlements));
            }
            if (data.activityLogs && data.activityLogs.length > 0) {
              setActivityLogs(data.activityLogs);
              localStorage.setItem('american_system_audit_logs', JSON.stringify(data.activityLogs));
            } else {
              setActivityLogs(getAuditLogs());
            }
          } else {
            console.warn('Sync received non-JSON payload (likely static HTML fallback), skipping parse.');
          }
        }
      } catch (error) {
        console.error('Error synchronizing with local server database:', error);
      }
    };

    // Immediate sync on load
    syncFromDatabase();

    // Establish real-time light sync check every 4 seconds
    const intervalId = setInterval(syncFromDatabase, 4000);

    setNotifications([
      {
        id: 'notif_init',
        title: 'Local Database Active',
        body: 'American System is running on a high-precision, server-side local database! All updates are persisted securely.',
        time: 'Just now',
        read: false,
        type: 'system'
      },
      {
        id: 'notif_pub',
        title: 'SMTP Mailer Active',
        body: 'Nodemailer mailer gateway is active. Verification codes are pushed directly from the local loop.',
        time: 'Just now',
        read: true,
        type: 'system'
      }
    ]);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  // System Security Click & Interaction Action Audit Logger Hook
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      if (!isAuthenticated || !currentUser) return;

      const target = e.target as HTMLElement;
      if (!target) return;

      const clickable = target.closest('button, a, [role="button"], input, select, textarea');
      if (!clickable) return;

      let label = clickable.getAttribute('aria-label') || clickable.getAttribute('title') || clickable.textContent?.trim();
      const tagName = clickable.tagName.toLowerCase();

      // Resolve icon names for quiet buttons
      if (!label && tagName === 'button') {
        const firstIcon = clickable.querySelector('svg');
        if (firstIcon) {
          const classes = firstIcon.getAttribute('class') || '';
          const iconNameMatch = classes.match(/lucide-([a-z0-9-]+)/i);
          if (iconNameMatch && iconNameMatch[1]) {
            label = `Icon Action (${iconNameMatch[1]})`;
          } else {
            label = 'Lucide Icon Action';
          }
        } else {
          label = 'interactive element';
        }
      }

      if (!label) return;

      // Clean multiple characters inside label
      label = label.replace(/\s+/g, ' ').substring(0, 60);

      // Guard Super Admin workspace clicks to avoid telemetry feedback loops inside system logs
      if (currentUser.role === 'super_admin') {
        const textLower = label.toLowerCase();
        if (
          textLower.includes('system trail') ||
          textLower.includes('financial trail') ||
          textLower.includes('member activity') ||
          textLower.includes('reload') ||
          textLower.includes('search log') ||
          textLower.includes('squad') ||
          textLower.includes('copy') ||
          textLower.includes('clear') ||
          textLower.includes('wipe')
        ) {
          return;
        }
      }

      const logDescription = `Clicked ${tagName} component: "${label}"`;

      logActivity(
        currentUserLinkedId,
        currentUser.displayName || currentUser.email,
        logDescription,
        'security'
      );
    };

    document.addEventListener('click', handleGlobalClick);
    return () => {
      document.removeEventListener('click', handleGlobalClick);
    };
  }, [isAuthenticated, currentUser, currentUserLinkedId]);

  const updateGroupsState = async (newGroups: Group[]) => {
    try {
      setGroups(newGroups);
      localStorage.setItem('american_system_groups', JSON.stringify(newGroups));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups: newGroups })
      });
    } catch (e) {
      console.error('Error updating groups:', e);
    }
  };

  const updateMembershipsState = async (newMemberships: GroupMembership[]) => {
    try {
      setMemberships(newMemberships);
      localStorage.setItem('american_system_group_memberships', JSON.stringify(newMemberships));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberships: newMemberships })
      });
    } catch (e) {
      console.error('Error updating memberships:', e);
    }
  };

  const updateHistoricalSettlementsState = async (newHist: HistoricalSettlement[]) => {
    try {
      setHistoricalSettlements(newHist);
      localStorage.setItem('american_system_historical_settlements', JSON.stringify(newHist));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historicalSettlements: newHist })
      });
    } catch (e) {
      console.error('Error updating historical settlements:', e);
    }
  };

  const updateInvitationsState = async (newInvitations: GroupInvitation[]) => {
    try {
      setInvitations(newInvitations);
      localStorage.setItem('american_system_group_invitations', JSON.stringify(newInvitations));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitations: newInvitations })
      });
    } catch (e) {
      console.error('Error updating invitations:', e);
    }
  };

  const updatePaymentConfirmationsState = async (newConfs: PaymentConfirmation[]) => {
    try {
      setPaymentConfirmations(newConfs);
      localStorage.setItem('american_system_payment_confirmations', JSON.stringify(newConfs));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentConfirmations: newConfs })
      });
    } catch (e) {
      console.error('Error updating payment confirmations:', e);
    }
  };

  // Sync state changes with localStorage and Local Database
  const updateMembersState = async (newMembers: Member[]) => {
    try {
      setMembers(newMembers);
      localStorage.setItem('american_system_members', JSON.stringify(newMembers));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ members: newMembers })
      });
    } catch (e) {
      console.error('Error updating members:', e);
    }
  };

  const updateExpensesState = async (newExp: Expense[]) => {
    try {
      setExpenses(newExp);
      localStorage.setItem('american_system_expenses', JSON.stringify(newExp));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expenses: newExp })
      });
    } catch (e) {
      console.error('Error updating expenses:', e);
    }
  };

  const updateSettlesState = async (newSet: typeof settlementHistory) => {
    try {
      setSettlementHistory(newSet);
      localStorage.setItem('american_system_settlements', JSON.stringify(newSet));
      await fetch(getApiUrl('/api/db/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settlements: newSet })
      });
    } catch (e) {
      console.error('Error updating settlements:', e);
    }
  };

  // Auth logins
  const handleAuthSuccess = (profile: UserProfile, linkedId: string) => {
    setCurrentUser(profile);
    setCurrentUserLinkedId(linkedId);
    setIsAuthenticated(true);
    localStorage.setItem('american_system_user', JSON.stringify(profile));
    localStorage.setItem('american_system_link_id', linkedId);

    // Refresh member list from localStorage to capture newly signed-up accounts
    const savedMembers = localStorage.getItem('american_system_members');
    if (savedMembers) {
      setMembers(JSON.parse(savedMembers));
    }

    // Dynamic alerts injection
    pushNotification(
      'Signed In Securely',
      `Session authorized for user ${profile.displayName}. Syncing food balances ledger.`,
      'expense'
    );
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setCurrentUserLinkedId('haris');
    localStorage.removeItem('american_system_user');
    localStorage.removeItem('american_system_link_id');
  };

  // Registry addition and mutations for membership rows
  const handleAddMember = (rawInfo: Omit<Member, 'id' | 'joinDate' | 'avatarColor' | 'initials'>) => {
    const rawName = rawInfo.name;
    const cleanId = rawName.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now();
    const initials = rawName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    const colors = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-cyan-600', 'bg-fuchsia-600'];
    const assignedColor = colors[Math.floor(Math.random() * colors.length)];

    const newM: Member = {
      ...rawInfo,
      id: cleanId,
      joinDate: new Date().toISOString().split('T')[0],
      avatarColor: assignedColor,
      initials,
    };

    const updated = [...members, newM];
    updateMembersState(updated);

    pushNotification(
      'New Member Added',
      `${newM.name} was enrolled into the "American System" group roster directory.`,
      'reminder'
    );
  };

  const handleUpdateMember = (id: string, updatedFields: Partial<Member>) => {
    const updated = members.map((m) => {
      if (m.id === id) {
        const after = { ...m, ...updatedFields };
        // Recalculate initials if change occurs
        if (updatedFields.name) {
          after.initials = updatedFields.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
        }
        return after;
      }
      return m;
    });

    updateMembersState(updated);

    const targetName = members.find(m => m.id === id)?.name || 'Member';
    pushNotification(
      'Member Registry Updated',
      `${targetName} profile parameters were mutated. Checked database status.`,
      'reminder'
    );
  };

  const handleDeleteMember = (id: string) => {
    const targetName = members.find(m => m.id === id)?.name || 'Member';
    const updated = members.filter(m => m.id !== id);
    updateMembersState(updated);

    pushNotification(
      'Member Enrolment Revoked',
      `Revoked ${targetName} from food splits calculations directory list.`,
      'reminder'
    );
  };

  // Group Workspace Interaction Handlers
  const handleJoinGroup = (groupId: string, userId: string) => {
    // Check if user already belongs to an active group
    const currentActive = memberships.find(m => m.userId === userId && m.status === 'active');
    if (currentActive && currentUser?.role !== 'admin') {
      throw new Error("You must leave your current group before joining another group.");
    }

    const newMembership: GroupMembership = {
      id: `m_ship_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      userId,
      groupId,
      joinDate: new Date().toISOString().split('T')[0],
      status: 'active',
      leaveEligibilityStatus: true
    };

    updateMembershipsState([...memberships, newMembership]);

    const targetGrpName = groups.find(g => g.id === groupId)?.name || groupId;
    const targetMemName = members.find(m => m.id === userId)?.name || 'Member';
    logActivity(
      userId,
      targetMemName,
      `Joined eating group: "${targetGrpName}"`,
      'member_management'
    );

    pushNotification(
      'Joined Eating Group',
      `Joined group "${targetGrpName}" as active member.`,
      'reminder'
    );
  };

  const handleCreateGroup = (name: string, description: string, userId: string) => {
    // Check if user already belongs to an active group
    const currentActive = memberships.find(m => m.userId === userId && m.status === 'active');
    if (currentActive && currentUser?.role !== 'admin') {
      throw new Error("You must leave your current group before joining another group.");
    }

    const newGroupId = `group_${name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
    const newGroup: Group = {
      id: newGroupId,
      name,
      description,
      createdAt: new Date().toISOString().split('T')[0],
      createdBy: userId,
      status: 'active'
    };

    updateGroupsState([...groups, newGroup]);

    // Automatically join the newly created group
    const newMembership: GroupMembership = {
      id: `m_ship_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      userId,
      groupId: newGroupId,
      joinDate: new Date().toISOString().split('T')[0],
      status: 'active',
      leaveEligibilityStatus: true
    };

    updateMembershipsState([...memberships, newMembership]);

    const targetMemName = members.find(m => m.id === userId)?.name || 'Member';
    logActivity(
      userId,
      targetMemName,
      `Created and initialized new eating group: "${name}"`,
      'member_management'
    );

    pushNotification(
      'Created Eating Group',
      `Created and joined new eating group "${name}".`,
      'reminder'
    );
  };

  const handleLeaveGroup = (groupId: string, userId: string) => {
    // Math check for outstanding liabilities
    const activeExp = expenses.filter(e => (e.groupId || 'it_lunch_team') === groupId);
    const activePoolMemberships = memberships.filter(m => m.groupId === groupId);
    const activePoolMemberIds = activePoolMemberships.map(m => m.userId);
    const activePoolMembers = members.filter(m => activePoolMemberIds.includes(m.id));

    const { debts } = calculateBalances(activeExp, activePoolMembers);
    const myOwedAmount = debts
      .filter(d => d.fromId === userId)
      .reduce((sum, d) => sum + d.amount, 0);

    if (myOwedAmount > 0 && currentUser?.role !== 'admin') {
      throw new Error("You cannot leave the group because you still owe money to group members. Please settle all payable balances first.");
    }

    // Capture receivables and preserve under legacy historical settlements archive pool
    const myReceivables = debts.filter(d => d.toId === userId && d.amount > 0);
    const newHistSettlements: HistoricalSettlement[] = myReceivables.map(d => ({
      settlementId: `hist_settle_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      previousGroupId: groupId,
      userId: userId,
      payableAmount: 0,
      receivableAmount: d.amount,
      status: 'Pending',
      settlementProgress: 0
    }));

    if (newHistSettlements.length > 0) {
      updateHistoricalSettlementsState([...historicalSettlements, ...newHistSettlements]);
    }

    // Exited transition of membership
    const updatedMemberships = memberships.map(m => {
      if (m.userId === userId && m.groupId === groupId && m.status === 'active') {
        return {
          ...m,
          status: 'exited' as const,
          exitDate: new Date().toISOString().split('T')[0],
          leaveEligibilityStatus: true
        };
      }
      return m;
    });

    updateMembershipsState(updatedMemberships);

    const targetGrpName = groups.find(g => g.id === groupId)?.name || groupId;
    const targetMemName = members.find(m => m.id === userId)?.name || 'Member';
    logActivity(
      userId,
      targetMemName,
      `Exited group: "${targetGrpName}"`,
      'member_management'
    );

    pushNotification(
      'Left Eating Group',
      `Successfully exited eating group "${targetGrpName}".`,
      'reminder'
    );
  };

  const getUserOutstandingDebtInGroup = (userId: string, groupId: string): number => {
    const groupExpenses = expenses.filter(e => e.groupId === groupId);
    const groupMemberships = memberships.filter(m => m.groupId === groupId);
    const groupMemberIds = groupMemberships.map(m => m.userId);
    const groupMembers = members.filter(m => groupMemberIds.includes(m.id));

    const { debts } = calculateBalances(groupExpenses, groupMembers);
    const myOwedAmount = debts
      .filter(d => d.fromId === userId)
      .reduce((sum, d) => sum + d.amount, 0);
    return myOwedAmount;
  };

  const getUserTotalPayableDebt = (userId: string): number => {
    const myGroupIds = memberships
      .filter(m => m.userId === userId && (m.status === 'active' || m.status === 'exited'))
      .map(m => m.groupId);

    const uniqueGroupIds: string[] = Array.from(new Set<string>(myGroupIds));

    let totalDebt = 0;
    uniqueGroupIds.forEach((gId: string) => {
      totalDebt += getUserOutstandingDebtInGroup(userId, gId);
    });
    return totalDebt;
  };

  const handleSendInvite = (groupId: string, senderId: string, receiverUniqueId: string) => {
    const trimmedId = receiverUniqueId.trim().toUpperCase();
    const receiver = members.find(m => m.uniqueId === trimmedId);
    if (!receiver) {
      throw new Error(`No user found with Unique User ID "${trimmedId}". Search must be exact.`);
    }

    if (receiver.id === senderId) {
      throw new Error("You cannot invite yourself to your own eating group.");
    }

    const alreadyMember = memberships.some(m => m.userId === receiver.id && m.groupId === groupId && m.status === 'active');
    if (alreadyMember) {
      throw new Error(`${receiver.name} is already an active member of this group.`);
    }

    const pendingInvite = invitations.some(i => i.groupId === groupId && i.receiverId === receiver.id && i.status === 'pending');
    if (pendingInvite) {
      throw new Error(`A pending invitation has already been transmitted to ${receiver.name}.`);
    }

    const newInvite: GroupInvitation = {
      id: `invite_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      groupId,
      senderId,
      receiverId: receiver.id,
      status: 'pending',
      sentDate: new Date().toISOString().split('T')[0]
    };

    const updatedInvites = [...invitations, newInvite];
    updateInvitationsState(updatedInvites);

    pushNotification(
      'Group Invitation Protocol',
      `Sent group request to ${receiver.name} (${trimmedId}). Waiting for manual approval.`,
      'reminder'
    );
  };

  const handleAcceptInvite = (inviteId: string) => {
    const invite = invitations.find(i => i.id === inviteId);
    if (!invite) return;

    const receiverId = invite.receiverId;
    const targetGroupId = invite.groupId;

    // Rule 1: One Active Group Rule
    const activeGroupMembership = memberships.find(m => m.userId === receiverId && m.status === 'active');
    if (activeGroupMembership) {
      throw new Error("One Active Group Constraint: You must leave your current active group before joining another group.");
    }

    // Rule 2: Pending Payable Validation
    const totalDebt = getUserTotalPayableDebt(receiverId);
    if (totalDebt > 0.1) {
      throw new Error(`Pending Payable Constraint: You cannot join a new group because you have an outstanding unpaid balance of Rs.${Math.round(totalDebt)} in previous/current groups. Please settle all payables first.`);
    }

    // Accept invite
    const nextInvites = invitations.map(i => i.id === inviteId ? { ...i, status: 'accepted' as const, acceptedDate: new Date().toISOString().split('T')[0] } : i);
    updateInvitationsState(nextInvites);

    // Join Group Membership update
    let mship = memberships.find(m => m.userId === receiverId && m.groupId === targetGroupId);
    let updatedMemberships: GroupMembership[];
    if (mship) {
      updatedMemberships = memberships.map(m => (m.userId === receiverId && m.groupId === targetGroupId) ? { ...m, status: 'active' as const, joinDate: new Date().toISOString().split('T')[0] } : m);
    } else {
      const newMembership: GroupMembership = {
        id: `m_ship_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: receiverId,
        groupId: targetGroupId,
        joinDate: new Date().toISOString().split('T')[0],
        status: 'active',
        leaveEligibilityStatus: true
      };
      updatedMemberships = [...memberships, newMembership];
    }
    updateMembershipsState(updatedMemberships);

    const targetGroupName = groups.find(g => g.id === targetGroupId)?.name || 'Culinary Club';
    pushNotification(
      'Joined Eating Group',
      `You successfully accepted the invite and joined "${targetGroupName}".`,
      'reminder'
    );
  };

  const handleDeclineInvite = (inviteId: string) => {
    const nextInvites = invitations.map(i => i.id === inviteId ? { ...i, status: 'rejected' as const } : i);
    updateInvitationsState(nextInvites);
    pushNotification(
      'Invitation Declined',
      `Decreed rejection to group invite.`,
      'reminder'
    );
  };

  const handleRemoveMemberFromGroup = (groupId: string, userId: string) => {
    const nextMemberships = memberships.map(m => 
      (m.userId === userId && m.groupId === groupId) 
        ? { ...m, status: 'exited' as const, exitDate: new Date().toISOString().split('T')[0] } 
        : m
    );
    updateMembershipsState(nextMemberships);

    const targetUser = members.find(m => m.id === userId);
    pushNotification(
      'Member Removed From Group',
      `Admin removed "${targetUser?.name || 'User'}" from active group.`,
      'reminder'
    );
  };

  // Logging new entry
  const handleAddExpense = (newExpenseRaw: Omit<Expense, 'id' | 'createdAt'>) => {
    const freshExpense: Expense = {
      ...newExpenseRaw,
      id: `exp_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    const updated = [freshExpense, ...expenses];
    updateExpensesState(updated);

    pushNotification(
      'New Split Logged',
      `${freshExpense.payerName} added Rs.${freshExpense.amount} for "${freshExpense.notes}". Split details logged.`,
      'expense'
    );
  };

  // Settle specific recommended cash debit
  const handleSettleAction = (debt: Debt) => {
    setPendingSettlementFiller(debt);
    setCurrentTab('settle');
  };

  const handleCreateSettlement = (fromId: string, toId: string, amount: number) => {
    const sender = members.find((m) => m.id === fromId || (fromId && m.id?.toLowerCase() === fromId.toLowerCase()));
    const receiver = members.find((m) => m.id === toId || (toId && m.id?.toLowerCase() === toId.toLowerCase()));

    const matchObj = {
      id: `settle_${Date.now()}`,
      fromName: sender ? sender.name : 'Unknown',
      toName: receiver ? receiver.name : 'Unknown',
      amount,
      date: new Date().toISOString().split('T')[0],
    };

    const updated = [matchObj, ...settlementHistory];
    updateSettlesState(updated);

    // Record dynamic cash transfer adjustment in full ledger
    const settlementExpense: Expense = {
      id: `exp_settle_${Date.now()}`,
      amount: amount,
      category: 'Settlement',
      payerId: fromId,
      payerName: sender ? sender.name : 'Unknown',
      date: matchObj.date,
      time: '12:00',
      splitMode: 'custom',
      presentMembers: [toId],
      splitDetails: [{ memberId: toId, value: amount }],
      notes: `Cash Reimbursement: ${sender?.name} settled Rs.${amount} to ${receiver?.name}`,
      createdAt: new Date().toISOString(),
      createdBy: sender?.email || 'admin@americansystem.us',
    };

    updateExpensesState([settlementExpense, ...expenses]);

    pushNotification(
      'Cash Reimbursement Settled',
      `${sender?.name} reimbursement of Rs.${amount} to ${receiver?.name} has been processed.`,
      'settlement'
    );
  };

  const handleInitiatePaymentConfirmation = (fromId: string, toId: string, amount: number) => {
    const sender = members.find((m) => m.id === fromId || (fromId && m.id?.toLowerCase() === fromId.toLowerCase()));
    const receiver = members.find((m) => m.id === toId || (toId && m.id?.toLowerCase() === toId.toLowerCase()));

    const newConf: PaymentConfirmation = {
      id: `p_conf_${Date.now()}`,
      fromId: sender ? sender.id : fromId,
      fromName: sender ? sender.name : 'Unknown',
      toId: receiver ? receiver.id : toId,
      toName: receiver ? receiver.name : 'Unknown',
      amount,
      date: new Date().toISOString().split('T')[0],
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    const updated = [newConf, ...paymentConfirmations];
    updatePaymentConfirmationsState(updated);

    pushNotification(
      'Payment Verification Requested',
      `${sender ? sender.name : 'A member'} initiated a Rs.${amount} reimbursement to ${receiver ? receiver.name : 'you'}. Pending confirmation from recipient.`,
      'settlement'
    );
  };

  const handleConfirmPayment = (confId: string) => {
    const match = paymentConfirmations.find((c) => c.id === confId);
    if (!match) return;

    // Move to confirmed status
    const updated = paymentConfirmations.map((c) =>
      c.id === confId ? { ...c, status: 'confirmed' as const } : c
    );
    updatePaymentConfirmationsState(updated);

    // Apply real ledger settlement
    handleCreateSettlement(match.fromId, match.toId, match.amount);

    pushNotification(
      'Payment Confirmed Ready',
      `You verified and confirmed Rs.${match.amount} from ${match.fromName}. Settlement completed.`,
      'settlement'
    );
  };

  const handleRejectPayment = (confId: string) => {
    const match = paymentConfirmations.find((c) => c.id === confId);
    if (!match) return;

    // Move to rejected status
    const updated = paymentConfirmations.map((c) =>
      c.id === confId ? { ...c, status: 'rejected' as const } : c
    );
    updatePaymentConfirmationsState(updated);

    pushNotification(
      'Reimbursement Rejected',
      `You rejected payment notification of Rs.${match.amount} from ${match.fromName}.`,
      'settlement'
    );
  };

  const handleDeleteExpense = (id: string) => {
    const target = expenses.find((e) => e.id === id);
    const updated = expenses.filter((e) => e.id !== id);
    updateExpensesState(updated);

    if (target) {
      pushNotification(
        'Transaction Rollbacked',
        `Expense ledger entry "${target.notes}" was rolled back and deleted.`,
        'reminder'
      );
    }
  };

  // Notification helper
  const pushNotification = (title: string, body: string, type: WebNotification['type']) => {
    const item: WebNotification = {
      id: `notif_${Date.now()}`,
      title,
      body,
      time: 'Just now',
      read: false,
      type
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const handleClearNotifications = () => {
    setNotifications([]);
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) => 
      prev.map((notif) => (notif.id === id ? { ...notif, read: true } : notif))
    );
  };

  const handleDeleteGroup = (groupId: string) => {
    const updatedGroups = groups.filter(g => g.id !== groupId);
    updateGroupsState(updatedGroups);

    const updatedMemberships = memberships.filter(m => m.groupId !== groupId);
    updateMembershipsState(updatedMemberships);

    const updatedExpenses = expenses.filter(e => e.groupId !== groupId);
    updateExpensesState(updatedExpenses);

    const updatedInvitations = invitations.filter(i => i.groupId !== groupId);
    updateInvitationsState(updatedInvitations);

    const updatedSettle = settlementHistory.filter((s: any) => s.groupId !== groupId);
    updateSettlesState(updatedSettle);
    
    logActivity(
      'security',
      currentUser?.displayName || 'Super Admin',
      `Super Admin deleted group ID: ${groupId}`,
      'security'
    );
  };

  const handleClearAllData = () => {
    localStorage.removeItem('american_system_expenses');
    localStorage.removeItem('american_system_settlements');
    localStorage.removeItem('american_system_groups');
    localStorage.removeItem('american_system_group_memberships');
    localStorage.removeItem('american_system_historical_settlements');
    localStorage.removeItem('american_system_group_invitations');
    localStorage.removeItem('american_system_payment_confirmations');
    
    setExpenses([]);
    setSettlementHistory([]);
    setGroups([]);
    setMemberships([]);
    setHistoricalSettlements([]);
    setInvitations([]);
    setPaymentConfirmations([]);
    setNotifications([]);

    localStorage.setItem('american_system_members', JSON.stringify(DEFAULT_MEMBERS));
    setMembers(DEFAULT_MEMBERS);

    logActivity(
      'security',
      'System Operator',
      'Super Admin cleared and truncated platform database',
      'security'
    );

    handleLogout();
  };

  // Find User Active Group Context
  const activeMembership = memberships.find(m => m.userId === currentUserLinkedId && m.status === 'active');
  const activeGroupId = activeMembership?.groupId || null;
  const activeGroup = groups.find(g => g.id === activeGroupId && g.status === 'active') || null;
  const activeGroupMemberships = memberships.filter(m => m.groupId === activeGroupId && m.status === 'active');
  const activeGroupMemberIds = activeGroupMemberships.map(m => m.userId);

  const renderInteractiveArea = () => {
    const isLockedOut = isAuthenticated && currentUser?.role !== 'super_admin' && activeGroup === null && currentTab !== 'members';
    
    if (isLockedOut) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-6 animate-fadeIn py-20 bg-slate-950">
          <div className="relative h-16 w-16 bg-slate-900 border border-white/5 rounded-3xl flex items-center justify-center mx-auto shadow-xl">
            <Lock className="w-7 h-7 text-[#10b981]" />
            <div className="absolute -top-1 -right-1 bg-[#10b981] h-3.5 w-3.5 rounded-full border-2 border-slate-950" />
          </div>

          <div className="space-y-2.5 max-w-sm mx-auto">
            <h3 className="text-sm font-sans font-black text-white uppercase tracking-wider">
              Active Squad Required
            </h3>
            <p className="text-xs text-neutral-400 leading-relaxed font-sans">
              To log expense splits, settle debts, or visualize reports, you must first join or register a foodsharing Squad profile.
            </p>
          </div>

          <button
            onClick={() => setCurrentTab('members')}
            className="px-5 h-10 bg-emerald-500 hover:bg-[#10b981] text-slate-950 font-sans font-black rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg hover:shadow-[#10b981]/15 active:scale-95 transition-transform"
          >
            👥 Setup / Join eating room
          </button>
        </div>
      );
    }
    
    return renderTabContent();
  };

  // Helper for dynamic component rendering injection based on screen state tabs
  const renderTabContent = () => {
    const userRole = currentUser?.role || 'member';
    switch (currentTab) {
      case 'dashboard':
        return (
          <Dashboard
            expenses={expenses}
            members={members}
            onSettlementQuickAction={handleSettleAction}
            currentUserLinkedId={currentUserLinkedId}
            currentUserRole={userRole}
          />
        );
      case 'add':
        return (
          <AddExpense 
            members={members}
            expenses={expenses}
            onAddExpense={handleAddExpense} 
            currentUserLinkedId={currentUserLinkedId}
            currentUserRole={userRole}
            groups={groups}
            onUpdateMembers={updateMembersState}
            onDeleteGroup={handleDeleteGroup}
          />
        );
      case 'history':
        return (
          <History 
            expenses={expenses} 
            members={members}
            onDeleteExpense={handleDeleteExpense} 
            currentUserRole={userRole}
            currentUserLinkedId={currentUserLinkedId}
          />
        );
      case 'settle':
        return (
          <Settlement
            members={members}
            onSettleDebt={handleCreateSettlement}
            pendingSettlementFiller={pendingSettlementFiller}
            onClearPendingSettlementFiller={() => setPendingSettlementFiller(null)}
            settlementHistory={settlementHistory}
            currentUserRole={userRole}
            currentUserLinkedId={currentUserLinkedId}
            expenses={expenses}
            groups={groups}
            memberships={memberships}
            historicalSettlements={historicalSettlements}
            paymentConfirmations={paymentConfirmations}
            onInitiatePaymentConfirmation={handleInitiatePaymentConfirmation}
            onConfirmPayment={handleConfirmPayment}
            onRejectPayment={handleRejectPayment}
          />
        );
      case 'reports':
        return (
          <Reports 
            expenses={expenses}
            settlements={settlementHistory}
            members={members}
            currentUserRole={userRole}
            currentUserLinkedId={currentUserLinkedId}
          />
        );
      case 'members':
        return (
          <Members 
            members={members}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={handleDeleteMember}
            currentUserRole={userRole}
            groups={groups}
            memberships={memberships}
            historicalSettlements={historicalSettlements}
            onJoinGroup={handleJoinGroup}
            onCreateGroup={handleCreateGroup}
            onLeaveGroup={handleLeaveGroup}
            currentUserLinkedId={currentUserLinkedId}
            expenses={expenses}
            invitations={invitations}
            onSendInvite={handleSendInvite}
            onAcceptInvite={handleAcceptInvite}
            onDeclineInvite={handleDeclineInvite}
            onRemoveMemberFromGroup={handleRemoveMemberFromGroup}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-x-hidden flex flex-col justify-between">
      
      {/* ===================== PLATFORM PROFESSIONAL TOPBAR ===================== */}
      <div className="sticky top-0 z-50 w-full bg-slate-900/98 backdrop-blur-md border-b border-white/5 py-3.5 px-6 flex flex-col md:flex-row justify-between items-center gap-3 select-none">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 bg-emerald-500 rounded flex items-center justify-center font-black text-xs text-slate-950">
            A
          </div>
          <span className="text-sm font-black text-white tracking-widest font-mono uppercase">
            AMERICAN SYSTEM
          </span>
          <span className="hidden sm:inline text-[9px] bg-slate-950 text-emerald-400 border border-emerald-500/10 px-2.5 py-0.5 rounded-full font-mono font-bold uppercase">
            PRO-GRADE LEDGER
          </span>
        </div>

        {/* Dynamic platform indicators */}
        <div className="text-[10px] font-mono uppercase px-3 py-1 rounded-full bg-[#10b981]/10 border border-[#10b981]/20 text-[#10b981] flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Active Secure Verification Session
        </div>

        {/* Top profile view helper state */}
        {isAuthenticated && (
          <div className="text-xs flex items-center gap-2 bg-slate-950 px-3 py-1 rounded-full border border-white/5">
            <span className="text-neutral-400 block sm:inline">User Profile:</span>
            <span className="font-extrabold text-[#10b981] font-sans block truncate max-w-[150px]">{currentUser?.displayName}</span>
          </div>
        )}
      </div>

      {/* ===================== MAIN GRID CONTAINER WITH ACTIVE LAYOUT SWITCHER ===================== */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 max-w-full relative">
        
        {/* VIEW 1: TRADITIONAL WEB VIEW DESKTOP VIEWPORT PORTAL (Widescreen SaaS Layout Mode) */}
        {deviceMode === 'web' ? (
          <div className={`${currentUser?.role === 'super_admin' ? 'xl:col-span-8' : 'xl:col-span-12'} grid grid-cols-1 lg:grid-cols-12 bg-slate-950`}>
            {/* SaaS Responsive Navigation Sidebar (3/12 of the viewport grid) */}
            {isAuthenticated && (
              <div className="lg:col-span-3 border-r border-white/5 p-6 space-y-7 bg-slate-950 flex flex-col justify-between">
                <div className="space-y-6">
                  <div>
                    <h4 className="text-[10px] font-mono tracking-widest text-neutral-500 uppercase font-bold">Web Navigation</h4>
                    <div className="space-y-1.5 mt-3 select-none">
                      <button
                        onClick={() => setCurrentTab('dashboard')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'dashboard' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        Group Overview
                      </button>

                      <button
                        onClick={() => setCurrentTab('add')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'add' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <PlusCircle className="w-4 h-4" />
                        Log Food Split
                      </button>

                      <button
                        onClick={() => setCurrentTab('history')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'history' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <HistoryIcon className="w-4 h-4" />
                        Ledger History logs
                      </button>

                      <button
                        onClick={() => setCurrentTab('settle')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'settle' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        Cash Settlements
                      </button>

                      <button
                        onClick={() => setCurrentTab('reports')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'reports' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <BarChart2 className="w-4 h-4" />
                        Monthly Reporting
                      </button>

                      <button
                        onClick={() => setCurrentTab('members')}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                          currentTab === 'members' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-400 hover:text-white bg-slate-900/10'
                        }`}
                      >
                        <Users className="w-4 h-4" />
                        Manage Members
                      </button>
                    </div>
                  </div>

                  {activeGroup ? (
                    <div className="p-4.5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3 text-xs">
                      <span className="text-[9px] font-mono tracking-widest text-[#10b981] font-bold uppercase block">Active Group Details</span>
                      <div className="space-y-1.5 text-neutral-400 text-[11px]">
                        <p>Group: <strong className="text-white">{activeGroup.name}</strong></p>
                        {activeGroup.description && (
                          <p className="text-neutral-500 italic mt-0.5">"{activeGroup.description}"</p>
                        )}
                        <p className="pt-1.5">Registered Members: <strong className="text-neutral-200">{activeGroupMemberIds.length}</strong></p>
                        <p>Expenses Tracked: <strong className="text-amber-400 font-mono font-bold">{expenses.filter(e => e.groupId === activeGroupId).length}</strong></p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4.5 bg-[#10b981]/5 border border-[#10b981]/15 rounded-2xl space-y-2 text-xs">
                      <span className="text-[9px] font-mono tracking-widest text-emerald-400 font-bold uppercase block">Squad Profile Status</span>
                      <p className="text-[11px] text-neutral-400 leading-relaxed font-sans">
                        No active foodsharing group is registered. Please create or join a group to start tracking splits.
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-4 border-t border-white/5">
                  {isAuthenticated && (
                    <div className="flex justify-between items-center bg-slate-905 border border-white/5 p-2.5 rounded-xl">
                      <div className="flex items-center gap-2">
                        <div className="h-6.5 w-6.5 rounded-full bg-indigo-500 text-white font-black text-xs flex items-center justify-center uppercase">
                          {currentUser?.displayName.substring(0,2)}
                        </div>
                        <span className="text-xs font-bold text-slate-200 block truncate max-w-[120px]">{currentUser?.displayName}</span>
                      </div>
                      <button 
                        onClick={handleLogout}
                        className="p-1 text-rose-400 hover:text-rose-300 rounded active:scale-95 transition-all cursor-pointer"
                        title="End Session"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <span className="text-[9px] font-mono text-neutral-600 block text-center">PRODUCTION SESSION</span>
                </div>
              </div>
            )}

            {/* SaaS Responsive Core Viewport (9/12 or 12/12 of the viewport grid) */}
            <div className={`${isAuthenticated ? 'lg:col-span-9' : 'lg:col-span-12'} flex flex-col min-h-screen overflow-hidden bg-slate-950`}>
              {!isAuthenticated ? (
                <div className="flex-1 flex items-center justify-center py-20 px-4">
                  <div className="w-full max-w-sm">
                    <Auth onAuthSuccess={handleAuthSuccess} />
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col overflow-y-auto">
                  {renderInteractiveArea()}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* VIEW 2: HIGH FIDELITY ANDROID SMARTPHONE SIMULATOR CONTAINER */}
        {deviceMode === 'android' ? (
          <div className={`${currentUser?.role === 'super_admin' ? 'xl:col-span-8' : 'xl:col-span-12'} flex flex-col justify-center items-center py-4 bg-gradient-to-b from-slate-950 to-indigo-950/20 border-r border-white/5 min-h-[850px]`}>
            <AndroidFrame
              currentScreenName={currentTab}
              onHomePress={() => setCurrentTab('dashboard')}
              onBackPress={() => {
                if (currentTab !== 'dashboard') setCurrentTab('dashboard');
              }}
              notifications={notifications}
              onClearNotifications={handleClearNotifications}
              onMarkNotificationRead={handleMarkNotificationRead}
            >
              {/* Phone Content Viewport */}
              {!isAuthenticated ? (
                <Auth onAuthSuccess={handleAuthSuccess} />
              ) : (
                <div className="flex-1 flex flex-col justify-between overflow-hidden relative">
                  
                  {/* Floating TOP action pills on phone context to navigate to extra modules reports/members easily */}
                  <div className="bg-slate-900/95 backdrop-blur border-b border-white/5 py-2 px-3 flex justify-between items-center z-30 select-none">
                    <span className="text-[10px] font-sans font-black text-neutral-300 tracking-wider uppercase">American System</span>
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setCurrentTab('reports')}
                        className={`px-2.5 py-1 rounded-full text-[9px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          currentTab === 'reports' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-neutral-400 border border-white/5'
                        }`}
                        title="Monthly reports analytics"
                      >
                        <BarChart2 className="w-3 h-3 text-cyan-400" />
                        Spend Analytics
                      </button>

                      <button 
                        onClick={() => setCurrentTab('members')}
                        className={`px-2.5 py-1 rounded-full text-[9px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          currentTab === 'members' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-neutral-400 border border-white/5'
                        }`}
                        title="Manage membership Roster"
                      >
                        <Users className="w-3 h-3 text-indigo-400" />
                        Members
                      </button>
                    </div>
                  </div>

                  {/* Dynamic sub screens */}
                  <div className="flex-1 flex flex-col overflow-y-auto pb-4">
                    {renderInteractiveArea()}
                  </div>

                  {/* Simulated Android Navigation Bar Tab links */}
                  <div className="h-16 bg-slate-900/98 backdrop-blur-md border-t border-white/5 grid grid-cols-4 px-2.5 z-30 select-none pb-1 font-sans">
                    <button
                      onClick={() => setCurrentTab('dashboard')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'dashboard' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <LayoutDashboard className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-bold tracking-wide">Home</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('add')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'add' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <PlusCircle className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-bold tracking-wide">Log Split</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('history')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'history' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <HistoryIcon className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-bold tracking-wide">Ledger</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('settle')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'settle' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <CreditCard className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-bold tracking-wide">Settles</span>
                    </button>
                  </div>

                </div>
              )}
            </AndroidFrame>
          </div>
        ) : null}

        {/* VIEW 3: HIGH FIDELITY APPLE iOS SMARTPHONE SIMULATOR CONTAINER */}
        {deviceMode === 'ios' ? (
          <div className={`${currentUser?.role === 'super_admin' ? 'xl:col-span-8' : 'xl:col-span-12'} flex flex-col justify-center items-center py-4 bg-gradient-to-b from-slate-950 to-[#0e1629] border-r border-white/5 min-h-[850px]`}>
            <IosFrame
              currentScreenName={currentTab}
              onHomePress={() => setCurrentTab('dashboard')}
              onBackPress={() => {
                if (currentTab !== 'dashboard') setCurrentTab('dashboard');
              }}
              notifications={notifications}
              onClearNotifications={handleClearNotifications}
              onMarkNotificationRead={handleMarkNotificationRead}
            >
              {/* iPhone Content Viewport */}
              {!isAuthenticated ? (
                <Auth onAuthSuccess={handleAuthSuccess} />
              ) : (
                <div className="flex-1 flex flex-col justify-between overflow-hidden relative">
                  
                  {/* Cupertino floating app header */}
                  <div className="bg-slate-900/95 backdrop-blur-md border-b border-white/5 py-2.5 px-4 flex justify-between items-center z-30 select-none">
                    <span className="text-[11px] font-semibold text-white tracking-wide">American System</span>
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setCurrentTab('reports')}
                        className={`px-2.5 py-1 rounded-full text-[9px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          currentTab === 'reports' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-neutral-400 border border-white/5'
                        }`}
                      >
                        📊 Analytics
                      </button>

                      <button 
                        onClick={() => setCurrentTab('members')}
                        className={`px-2.5 py-1 rounded-full text-[9px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          currentTab === 'members' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-neutral-400 border border-white/5'
                        }`}
                      >
                        👥 Members
                      </button>
                    </div>
                  </div>

                  {/* View sub screens */}
                  <div className="flex-1 flex flex-col overflow-y-auto pb-4">
                    {renderInteractiveArea()}
                  </div>

                  {/* iOS Style Simulated Bottom Tabbar */}
                  <div className="h-16 bg-slate-900/98 backdrop-blur-md border-t border-white/5 grid grid-cols-4 px-2.5 z-30 select-none pb-1 font-sans">
                    <button
                      onClick={() => setCurrentTab('dashboard')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'dashboard' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <LayoutDashboard className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-semibold">Home</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('add')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'add' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <PlusCircle className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-semibold">Log Split</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('history')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'history' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <HistoryIcon className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-semibold font-sans">Ledger</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('settle')}
                      className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        currentTab === 'settle' ? 'text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <CreditCard className="w-4.5 h-4.5 stroke-[2px]" />
                      <span className="text-[9px] font-semibold">Settling</span>
                    </button>
                  </div>

                </div>
              )}
            </IosFrame>
          </div>
        ) : null}

        {/* ===================== COLUMN 3: PLATFORM SUPER ADMIN WORKSPACE ===================== */}
        {currentUser?.role === 'super_admin' && (
          <div className="col-span-1 xl:col-span-4 bg-slate-900 border-l border-white/5 flex flex-col overflow-hidden">
            <DevHub
              deviceMode={deviceMode}
              setDeviceMode={setDeviceMode}
              members={members}
              groups={groups}
              expenses={expenses}
              settlements={settlementHistory}
              onDeleteGroup={handleDeleteGroup}
              onClearAllData={handleClearAllData}
              onUpdateMembers={updateMembersState}
              activityLogs={activityLogs}
            />
          </div>
        )}

      </div>

    </div>
  );
}
