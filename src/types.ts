/**
 * TypeScript Type Definitions for the American System Food Expense Splitter
 */

export type SplitMode = 'equal' | 'custom' | 'weight';
export type UserRole = 'super_admin' | 'group_admin' | 'member';
export type MemberStatus = 'active' | 'inactive';
export type SettlementStatus = 'Paid' | 'Unpaid' | 'Partially Paid' | 'Pending';

export interface Member {
  id: string;
  uniqueId: string; // Unique User ID (e.g., HAR10245)
  name: string;
  email: string;
  role: UserRole;
  status: MemberStatus;
  joinDate: string; // ISO format: YYYY-MM-DD
  avatarColor: string;
  initials: string;
  password?: string; // For password resets and credentials administration
  phone?: string; // Optional phone number
}

export interface ActivityLog {
  id: string;
  timestamp: string; // ISO format DateTime
  userId: string;
  userName: string;
  action: string;
  category: 'auth' | 'expense' | 'settlement' | 'member_management' | 'security';
}

export interface SplitData {
  memberId: string;
  value: number; // Represents percentage, custom absolute amount, or weight portion value
}

export interface Expense {
  id: string;
  amount: number;
  category: string; // e.g. "Lunch", "Dinner", "Snacks", "Drinks"
  payerId: string;
  payerName: string;
  date: string; // ISO format: YYYY-MM-DD
  time: string; // HH:MM
  splitMode: SplitMode;
  presentMembers: string[]; // List of member IDs present & included
  splitDetails?: SplitData[]; // Detailed values for custom ratios or weight portions
  notes: string;
  createdAt: string;
  createdBy: string; // Payer or admin email/id
  groupId?: string;
}

export interface Settlement {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  status: SettlementStatus;
  date: string; // ISO format: YYYY-MM-DD
  notes: string;
  createdAt: string;
  groupId?: string;
}

export interface WebNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  type: 'reminder' | 'settlement' | 'expense' | 'system';
}

export interface Debt {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}

export interface MemberBalance {
  id: string;
  name: string;
  status: MemberStatus;
  totalPaid: number;
  totalConsumed: number;
  netBalance: number; // Positive = should receive (creditor), Negative = owes (debtor)
}

export interface UserProfile {
  email: string;
  displayName: string;
  role: UserRole;
  uid: string;
  uniqueId: string;
}

export interface GroupInvitation {
  id: string; // Invitation ID
  groupId: string;
  senderId: string; // User ID (e.g. "haris")
  receiverId: string; // User ID (e.g. "talha")
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  sentDate: string; // YYYY-MM-DD
  acceptedDate?: string;
  expiryDate?: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  createdBy: string;
  status: 'active' | 'archived';
}

export interface GroupMembership {
  id: string;
  userId: string;
  groupId: string;
  joinDate: string;
  exitDate?: string;
  status: 'active' | 'exited';
  leaveEligibilityStatus: boolean;
}

export interface HistoricalSettlement {
  settlementId: string;
  previousGroupId: string;
  userId: string;
  payableAmount: number;
  receivableAmount: number;
  status: 'Pending' | 'Settled';
  settlementProgress: number;
}

export interface PaymentConfirmation {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  date: string;
  status: 'pending' | 'confirmed' | 'rejected';
  notes?: string;
  createdAt: string;
}

