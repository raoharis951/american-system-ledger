import { Expense, Member, Debt, MemberBalance, SplitMode } from '../types';

export const DEFAULT_CATEGORIES = [
  'Lunch',
  'Dinner',
  'Breakfast',
  'Snacks',
  'Drinks',
  'Groceries',
  'Desserts'
];

export const DEFAULT_MEMBERS: Member[] = [
  { id: 'admin', uniqueId: 'ADM77123', name: 'System Admin', email: 'admin@system.internal', role: 'super_admin', status: 'active', joinDate: '2026-05-01', avatarColor: 'bg-slate-900', initials: 'SA', password: 'default123' },
];

/**
 * Calculates the exact expense sharing breakdown for a single expense entry.
 */
export function calculateSingleExpenseShares(expense: Expense): Record<string, number> {
  const shares: Record<string, number> = {};
  const presentCount = expense.presentMembers.length;

  if (presentCount === 0) return shares;

  // Initialize present members with 0
  expense.presentMembers.forEach((id) => {
    shares[id] = 0;
  });

  if (expense.splitMode === 'equal') {
    const equalShare = expense.amount / presentCount;
    expense.presentMembers.forEach((id) => {
      shares[id] = equalShare;
    });
  } else if (expense.splitMode === 'custom' && expense.splitDetails) {
    // Custom split can represent absolute amounts or ratios.
    // By matching present members, we resolve value mapping.
    expense.splitDetails.forEach((detail) => {
      if (expense.presentMembers.includes(detail.memberId)) {
        shares[detail.memberId] = detail.value;
      }
    });
  } else if (expense.splitMode === 'weight' && expense.splitDetails) {
    // Weight-based portions splitting
    const activeWeights = expense.splitDetails.filter((d) => 
      expense.presentMembers.includes(d.memberId)
    );
    const totalWeight = activeWeights.reduce((sum, d) => sum + d.value, 0);

    if (totalWeight > 0) {
      activeWeights.forEach((detail) => {
        shares[detail.memberId] = expense.amount * (detail.value / totalWeight);
      });
    } else {
      // Fallback to equal
      const equalShare = expense.amount / presentCount;
      expense.presentMembers.forEach((id) => {
        shares[id] = equalShare;
      });
    }
  }

  return shares;
}

/**
 * Computes individual balances and who owes how much for a collection of expenses.
 * It strictly respects both active and historical memberships.
 */
export function calculateBalances(expenses: Expense[], membersList: Member[]): {
  balances: MemberBalance[];
  debts: Debt[];
} {
  // Filter out any super admin as they are purely system managers and never payers/payees
  const activePoolMembers = membersList.filter(m => m.role !== 'super_admin');

  // Initialize balance maps
  const totalPaidMap: Record<string, number> = {};
  const totalConsumedMap: Record<string, number> = {};

  activePoolMembers.forEach((m) => {
    totalPaidMap[m.id] = 0;
    totalConsumedMap[m.id] = 0;
  });

  // Aggregate expenses
  expenses.forEach((expense) => {
    // Add paid amount to payer if they exist in active/inactive member lists
    if (totalPaidMap[expense.payerId] !== undefined) {
      totalPaidMap[expense.payerId] += expense.amount;
    }

    // Add consumed share to each present member
    const shares = calculateSingleExpenseShares(expense);
    Object.entries(shares).forEach(([memberId, shareAmount]) => {
      if (totalConsumedMap[memberId] !== undefined) {
        totalConsumedMap[memberId] += shareAmount;
      }
    });
  });

  // Calculate net balance for each member
  const balances: MemberBalance[] = activePoolMembers.map((m) => {
    const paid = totalPaidMap[m.id] || 0;
    const consumed = totalConsumedMap[m.id] || 0;
    return {
      id: m.id,
      name: m.name,
      status: m.status,
      totalPaid: paid,
      totalConsumed: consumed,
      netBalance: paid - consumed, // positive = creditor, negative = debtor
    };
  });

  // GREEDY SETTLEMENT MINIMIZATION ALGORITHM
  // Copy balances to run simulation
  const tempBalances = balances.map((b) => ({ ...b }));

  const debts: Debt[] = [];
  let iterations = 0;
  const maxIterations = 200; // expanded safety ceiling for large teams

  while (iterations < maxIterations) {
    // Sort to find biggest debtor and biggest creditor
    tempBalances.sort((a, b) => b.netBalance - a.netBalance);

    const biggestCreditor = tempBalances[0];
    const biggestDebtor = tempBalances[tempBalances.length - 1];

    if (!biggestCreditor || !biggestDebtor) break;

    // Check if remaining balances are effectively settled (within rounding tolerances)
    if (
      Math.abs(biggestCreditor.netBalance) < 0.1 ||
      Math.abs(biggestDebtor.netBalance) < 0.1
    ) {
      break;
    }

    const creditAmount = biggestCreditor.netBalance;
    const debitAmount = Math.abs(biggestDebtor.netBalance);
    const transferAmount = Math.min(creditAmount, debitAmount);

    // Record debt transaction
    debts.push({
      fromId: biggestDebtor.id,
      fromName: biggestDebtor.name,
      toId: biggestCreditor.id,
      toName: biggestCreditor.name,
      amount: Math.round(transferAmount),
    });

    biggestCreditor.netBalance -= transferAmount;
    biggestDebtor.netBalance += transferAmount;

    iterations++;
  }

  return { balances, debts };
}

/**
 * Return default seed historical data so the application looks gorgeous on launch.
 */
export function getSeedExpenses(): Expense[] {
  return [];
}
