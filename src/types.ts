export type UserRole = 'owner' | 'manager' | 'cashier' | 'logistic';

export interface UserProfile {
  uid: string;
  username: string;
  password?: string;
  email?: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  active: boolean;
}

export type Category = 'package' | 'addon';

export interface Product {
  id: string;
  name: string;
  category: Category;
  price: number;
  hpp: number;
  stockLevel: number;
  itemCount?: number; // legacy for backward compatibility, maybe sate sticks?
  sateCount?: number; // how many sate sticks it consumes
  lontongCount?: number; // how many lontong it consumes
  sambalCount?: number; // how much sambal (ml) it consumes
  unit?: string; // e.g., 'sticks', 'items', 'ml'
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  type: 'dine-in' | 'takeaway';
}

export interface Order {
  id: string;
  invoiceId?: string; // New field for Invoice ID
  cashierName?: string; // Record cashier who processed the order
  items: OrderItem[];
  total: number;
  type: 'dine-in' | 'takeaway' | 'mixed';
  paymentMethod: 'cash' | 'qris' | 'transfer';
  amountPaid: number;
  timestamp: any;
}

export interface InventoryLog {
  id: string;
  productId: string;
  quantity: number;
  type: 'in' | 'out' | 'adjustment';
  timestamp: any;
  reason: string;
}

export interface AuditLog {
  id: string;
  timestamp: number;
  username: string;
  action: string;
  details: string;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  username: string;
  role: UserRole;
  timestamp: number;
  status: 'PRESENT' | 'SICK' | 'OTHER';
  reason?: string;
  photoDataUrl?: string; // base64 encoded picture
}
