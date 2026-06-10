import { getApiUrl } from './api';
import { Expense, Member, Debt, MemberBalance, ActivityLog, UserRole } from '../types';
import { calculateBalances } from './finance';

/**
 * Access Control and Query Isolation Controller for "American System" RBAC
 */

// Retrieve Activity Logs from dynamic storage
export function getAuditLogs(): ActivityLog[] {
  const saved = localStorage.getItem('american_system_audit_logs');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }

  // Seed default audit logs to demonstrate role-based events on launch
  const defaultLogs: ActivityLog[] = [
    {
      id: 'log_seed_1',
      timestamp: '2026-06-01T09:12:00Z',
      userId: 'system',
      userName: 'System Sentinel',
      action: 'Role-Based Access Control initialized. Permissions enforcement active.',
      category: 'security',
    },
    {
      id: 'log_seed_2',
      timestamp: '2026-06-01T10:05:00Z',
      userId: 'haris',
      userName: 'Haris (Admin)',
      action: 'Enforced encryption rules on com.americansystem.foodsharing binary modules.',
      category: 'security',
    },
    {
      id: 'log_seed_3',
      timestamp: '2026-06-01T11:40:00Z',
      userId: 'talha',
      userName: 'Talha (Admin)',
      action: 'Audited monthly reporting matrix balances for Q2 alignment.',
      category: 'member_management',
    }
  ];
  localStorage.setItem('american_system_audit_logs', JSON.stringify(defaultLogs));
  return defaultLogs;
}

// Log new admin or user activity to persistence node
export function logActivity(
  userId: string,
  userName: string,
  action: string,
  category: ActivityLog['category']
) {
  const logs = getAuditLogs();
  const entry: ActivityLog = {
    id: `log_${Date.now()}`,
    timestamp: new Date().toISOString(),
    userId,
    userName,
    action,
    category,
  };
  const updated = [entry, ...logs].slice(0, 50); // Keep last 50 entries
  localStorage.setItem('american_system_audit_logs', JSON.stringify(updated));

  try {
    fetch(getApiUrl('/api/db/log-activity'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry)
    }).catch((e) => {
      console.warn('Silent fallback: logActivity local DB dispatch deferred.', e);
    });
  } catch (err) {
    console.error('Silent fallback: logActivity exception.', err);
  }
}

/**
 * Securely enforces and filters Expense data.
 * Under high-precision RBAC:
 * - Super Admin sees everything.
 * - Group members and group admins see only expenses inside their active group.
 */
export function secureQueryExpenses(
  expenses: Expense[],
  userRole: UserRole,
  userId: string,
  userGroupId?: string | null
): Expense[] {
  if (userRole === 'super_admin') {
    return expenses;
  }
  if (!userGroupId) {
    return [];
  }
  return expenses.filter(
    (e) => e.groupId === userGroupId
  );
}

/**
 * Securely filters Settlement Cash handoffs history.
 * - Super Admin sees all global settlements.
 * - Group members see only settlements belonging to their active group.
 */
export function secureQuerySettlements(
  settlements: { id: string; fromName: string; toName: string; amount: number; date: string; groupId?: string }[],
  userRole: UserRole,
  userId: string,
  members: Member[],
  userGroupId?: string | null
): { id: string; fromName: string; toName: string; amount: number; date: string }[] {
  if (userRole === 'super_admin') {
    return settlements;
  }
  if (!userGroupId) {
    return [];
  }
  return settlements.filter((s) => s.groupId === userGroupId);
}

/**
 * Securely calculates and filters balances/debts list.
 * - Super Admin gets the absolute global state of everyone.
 * - Group members and group admins get balances/debts calculated specifically for their active group.
 */
export function secureQueryBalancesAndDebts(
  expenses: Expense[],
  members: Member[],
  userRole: UserRole,
  userId: string,
  userGroupId?: string | null
): {
  balances: MemberBalance[];
  debts: Debt[];
} {
  if (userRole === 'super_admin') {
    return calculateBalances(expenses, members);
  }

  if (!userGroupId) {
    return { balances: [], debts: [] };
  }

  // Calculate balances only over group's subset
  const groupExpenses = expenses.filter((e) => e.groupId === userGroupId);
  const { balances, debts } = calculateBalances(groupExpenses, members);

  return { balances, debts };
}

/**
 * Enforces role-based rules for members list.
 * Obscures sensitive credentials parameters or passwords (if stored) from regular users.
 * Enforces group boundaries (members cannot see other members outside their group).
 */
export function secureQueryMembers(
  members: Member[],
  userRole: UserRole,
  userId: string,
  userGroupId?: string | null,
  memberships?: { userId: string; groupId: string; status: string }[]
): Member[] {
  if (userRole === 'super_admin') {
    return members;
  }
  
  if (!userGroupId || !memberships) {
    // If not in a group, standard user can only see themselves
    return members
      .filter((m) => m.id === userId)
      .map((m) => {
        const { password, ...scrubbed } = m;
        return scrubbed as Member;
      });
  }

  // Filter members inside the same group
  const groupUserIds = memberships
    .filter((ms) => ms.groupId === userGroupId && ms.status === 'active')
    .map((ms) => ms.userId);

  return members
    .filter((m) => groupUserIds.includes(m.id))
    .map((m) => {
      const { password, ...scrubbed } = m;
      return scrubbed as Member;
    });
}

