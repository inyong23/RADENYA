import { Product, Order, UserProfile, UserRole, AuditLog, AttendanceRecord } from '../types';

const PRODUCTS_KEY = 'radennya_products';
const ORDERS_KEY = 'radennya_orders';
const LOGS_KEY = 'radennya_logs';
const USERS_KEY = 'radennya_users';
const AUDIT_KEY = 'radennya_audit';
const ATTENDANCE_KEY = 'radennya_attendance';

// Helper to get data from localStorage
const getLocalData = <T>(key: string): T[] => {
  try {
    const data = localStorage.getItem(key);
    if (!data) return [];
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    // Filter out null/undefined elements defensively
    return parsed.filter(item => item !== null && item !== undefined);
  } catch (e) {
    console.error(`Failed to parse local data for ${key}:`, e);
    return [];
  }
};

// Helper to save data to localStorage
const saveLocalData = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const addAuditLog = (username: string, action: string, details: string) => {
  const logs = getLocalData<AuditLog>(AUDIT_KEY);
  logs.unshift({
    id: `audit_${Date.now()}_${Math.random()}`,
    timestamp: Date.now(),
    username,
    action,
    details
  });
  saveLocalData(AUDIT_KEY, logs);
};

export const getAuditLogs = async (): Promise<AuditLog[]> => {
  return getLocalData<AuditLog>(AUDIT_KEY);
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const users = getLocalData<UserProfile>(USERS_KEY);
    return users.find(u => u?.uid === uid) || null;
  } catch (e) {
    console.error("Error getting user profile", e);
    return null;
  }
};

export const getUserByUsername = async (username: string): Promise<UserProfile | null> => {
  try {
    if (!username) return null;
    const users = getLocalData<UserProfile>(USERS_KEY);
    return users.find(u => u?.username?.toLowerCase() === username.toLowerCase()) || null;
  } catch (e) {
    console.error("Error finding user by username:", e);
    return null;
  }
};

export const createUserProfile = async (profile: UserProfile, performedBy?: string) => {
  const users = getLocalData<UserProfile>(USERS_KEY);
  const existingIndex = users.findIndex(u => u?.uid === profile.uid);
  if (existingIndex > -1) {
    users[existingIndex] = profile;
    if (performedBy) addAuditLog(performedBy, 'EDIT_USER', `Updated user: ${profile?.username}`);
  } else {
    users.push(profile);
    if (performedBy) addAuditLog(performedBy, 'CREATE_USER', `Created user: ${profile?.username}`);
  }
  saveLocalData(USERS_KEY, users);
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
  return getLocalData<UserProfile>(USERS_KEY);
};

export const updateUserRole = async (uid: string, role: UserRole, performedBy: string) => {
  const users = getLocalData<UserProfile>(USERS_KEY);
  const user = users.find(u => u.uid === uid);
  if (user) {
    user.role = role;
    saveLocalData(USERS_KEY, users);
    addAuditLog(performedBy, 'CHANGE_ROLE', `Changed role of ${user.username} to ${role}`);
  }
};

export const deleteUser = async (uid: string, performedBy: string) => {
  const users = getLocalData<UserProfile>(USERS_KEY);
  const user = users.find(u => u.uid === uid);
  if (user) {
    const filtered = users.filter(u => u.uid !== uid);
    saveLocalData(USERS_KEY, filtered);
    addAuditLog(performedBy, 'DELETE_USER', `Deleted user: ${user.username}`);
  }
};

export const seedInitialData = async (): Promise<boolean> => {
  let seededUsers = false;
  // Seed Owner if no users exist
  const users = getLocalData<UserProfile>(USERS_KEY);
  if (users.length === 0) {
    seededUsers = true;
    const owner: UserProfile = {
      uid: 'user_001',
      username: 'owner',
      password: 'owner123', // Default credential requiring change
      displayName: 'System Owner',
      role: 'owner',
      active: true
    };
    users.push(owner);
    saveLocalData(USERS_KEY, users);
    addAuditLog('System', 'INIT', 'Created default owner account');
  }

  const products = getLocalData<Product>(PRODUCTS_KEY);
  if (products.length === 0) {
    const initialProducts: Omit<Product, 'id'>[] = [
      { name: 'Raden (7 sate, 1 lontong)', category: 'package', price: 10000, hpp: 6000, stockLevel: 0, sateCount: 7, lontongCount: 1, sambalCount: 0 },
      { name: 'Pangeran (10 sate, 1 lontong)', category: 'package', price: 15000, hpp: 9000, stockLevel: 0, sateCount: 10, lontongCount: 1, sambalCount: 0 },
      { name: 'Patih (15 sate, 2 lontong)', category: 'package', price: 34000, hpp: 20000, stockLevel: 0, sateCount: 15, lontongCount: 2, sambalCount: 0 },
      { name: 'Raja (20 sate, 3 lontong)', category: 'package', price: 47000, hpp: 30000, stockLevel: 0, sateCount: 20, lontongCount: 3, sambalCount: 0 },
      { name: 'Istana (25 sate, 4 lontong)', category: 'package', price: 59000, hpp: 40000, stockLevel: 0, sateCount: 25, lontongCount: 4, sambalCount: 0 },
      { name: 'Prasmanan (30 sate, 5 lontong)', category: 'package', price: 72000, hpp: 50000, stockLevel: 0, sateCount: 30, lontongCount: 5, sambalCount: 0 },
      { name: 'Sate (Master Supply)', category: 'addon', price: 2500, hpp: 1200, stockLevel: 1000, unit: 'sticks' },
      { name: 'Lontong Stock', category: 'addon', price: 3000, hpp: 1500, stockLevel: 100, unit: 'items' },
      { name: 'Sambal Stock', category: 'addon', price: 3000, hpp: 1000, stockLevel: 5000, unit: 'ml' },
      { name: 'Kerupuk Putih', category: 'addon', price: 2000, hpp: 1000, stockLevel: 100 },
      { name: 'Es Teh Manis', category: 'addon', price: 5000, hpp: 2000, stockLevel: 100 },
      { name: 'Jeruk Hangat', category: 'addon', price: 7000, hpp: 3000, stockLevel: 100 },
    ];

    const seeded = initialProducts.map((p, i) => ({ ...p, id: `prod_${i}_${Date.now()}` }));
    saveLocalData(PRODUCTS_KEY, seeded);
    addAuditLog('System', 'INIT', 'Seeded initial products');
  } else {
    // Remove retired addons
    const retiredAddons = ['Sate Tusuk', 'Lontong', 'Sambal'];
    let updated = false;
    
    for (let i = products.length - 1; i >= 0; i--) {
      if (retiredAddons.includes(products[i].name)) {
        products.splice(i, 1);
        updated = true;
      }
    }
    
    if (updated) {
      saveLocalData(PRODUCTS_KEY, products);
    }
  }
  return seededUsers;
};

export const getProducts = async (): Promise<Product[]> => {
  return getLocalData<Product>(PRODUCTS_KEY);
};

export const updateProduct = async (id: string, updates: Partial<Product>, performedBy?: string) => {
  const products = getLocalData<Product>(PRODUCTS_KEY);
  const index = products.findIndex(p => p.id === id);
  if (index > -1) {
    const oldStock = products[index].stockLevel;
    products[index] = { ...products[index], ...updates };
    saveLocalData(PRODUCTS_KEY, products);
    
    if (updates.stockLevel !== undefined && updates.stockLevel !== oldStock && performedBy) {
      addAuditLog(performedBy, 'UPDATE_STOCK', `Updated stock for ${products[index].name} from ${oldStock} to ${updates.stockLevel}`);
    } else if (performedBy) {
      addAuditLog(performedBy, 'UPDATE_PRODUCT', `Updated product ${products[index].name}`);
    }
  }
};

export const addProduct = async (product: Omit<Product, 'id'>, performedBy?: string) => {
  const products = getLocalData<Product>(PRODUCTS_KEY);
  products.push({ ...product, id: `prod_${Date.now()}` } as Product);
  saveLocalData(PRODUCTS_KEY, products);
  if (performedBy) addAuditLog(performedBy, 'ADD_PRODUCT', `Added product ${product.name}`);
};

export const deleteProduct = async (id: string, performedBy?: string) => {
  const products = getLocalData<Product>(PRODUCTS_KEY);
  const product = products.find(p => p.id === id);
  if (product) {
    const filtered = products.filter(p => p.id !== id);
    saveLocalData(PRODUCTS_KEY, filtered);
    if (performedBy) addAuditLog(performedBy, 'DELETE_PRODUCT', `Deleted product ${product.name}`);
  }
};

export const createOrder = async (order: Omit<Order, 'id'>) => {
  const products = getLocalData<Product>(PRODUCTS_KEY);
  const orders = getLocalData<Order>(ORDERS_KEY);
  const logs = getLocalData<any>(LOGS_KEY);

  // Generate simple invoice ID
  const today = new Date();
  const dateStr = `${today.getFullYear()}${(today.getMonth()+1).toString().padStart(2,'0')}${today.getDate().toString().padStart(2,'0')}`;
  const invCount = orders.filter(o => o.timestamp && new Date(o.timestamp).toDateString() === today.toDateString()).length + 1;
  const invoiceId = `INV-${dateStr}-${invCount.toString().padStart(4, '0')}`;

  const newOrder: Order = {
    ...order,
    id: `order_${Date.now()}`,
    invoiceId,
    timestamp: Date.now()
  };

  const masterSate = products.find(p => p.name.includes('Sate (Master Supply)'));
  const masterLontong = products.find(p => p.name.includes('Lontong Stock'));
  const masterSambal = products.find(p => p.name.includes('Sambal Stock'));

  for (const item of order.items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) continue;

    // Component consumption (for packages OR individual items that track components)
    if (product.sateCount && masterSate) {
      const consumption = product.sateCount * item.quantity;
      masterSate.stockLevel -= consumption;
      logs.push({
        id: `log_comp_${Date.now()}_${Math.random()}`,
        productId: masterSate.id,
        quantity: consumption,
        type: 'out',
        timestamp: Date.now(),
        reason: `${product.name} x${item.quantity}`
      });
    }
    if (product.lontongCount && masterLontong) {
      const consumption = product.lontongCount * item.quantity;
      masterLontong.stockLevel -= consumption;
      logs.push({
        id: `log_comp_${Date.now()}_${Math.random()}`,
        productId: masterLontong.id,
        quantity: consumption,
        type: 'out',
        timestamp: Date.now(),
        reason: `${product.name} x${item.quantity}`
      });
    }
    if (product.sambalCount && masterSambal) {
      const consumption = product.sambalCount * item.quantity;
      masterSambal.stockLevel -= consumption;
      logs.push({
        id: `log_comp_${Date.now()}_${Math.random()}`,
        productId: masterSambal.id,
        quantity: consumption,
        type: 'out',
        timestamp: Date.now(),
        reason: `${product.name} x${item.quantity}`
      });
    }

    // Direct deduction for items that don't track components and are not the master stocks themselves
    if (product.category !== 'package' && !product.sateCount && !product.lontongCount && !product.sambalCount) {
      product.stockLevel -= item.quantity;
    }
  }

  orders.unshift(newOrder);
  saveLocalData(ORDERS_KEY, orders);
  saveLocalData(PRODUCTS_KEY, products);
  saveLocalData(LOGS_KEY, logs);
  
  addAuditLog(order.cashierName || 'Unknown', 'TRANSACTION', `Processed order ${invoiceId} for ${order.total}`);
};

export const getOrders = async (): Promise<Order[]> => {
  return getLocalData<Order>(ORDERS_KEY);
};

export const getAttendance = async (): Promise<AttendanceRecord[]> => {
  return getLocalData<AttendanceRecord>(ATTENDANCE_KEY);
};

export const addAttendance = async (record: Omit<AttendanceRecord, 'id' | 'timestamp'>) => {
  const records = getLocalData<AttendanceRecord>(ATTENDANCE_KEY);
  records.unshift({
    ...record,
    id: `att_${Date.now()}`,
    timestamp: Date.now()
  });
  saveLocalData(ATTENDANCE_KEY, records);
  addAuditLog(record.username, 'ATTENDANCE', `Checked in as ${record.status}`);
};

export const createBackup = async (): Promise<string> => {
  const data = {
    products: getLocalData(PRODUCTS_KEY),
    orders: getLocalData(ORDERS_KEY),
    users: getLocalData(USERS_KEY),
    logs: getLocalData(LOGS_KEY),
    audit: getLocalData(AUDIT_KEY),
    attendance: getLocalData(ATTENDANCE_KEY)
  };
  return JSON.stringify(data);
};

export const restoreBackup = async (jsonData: string, performedBy: string): Promise<boolean> => {
  try {
    const data = JSON.parse(jsonData);
    if (data.products) saveLocalData(PRODUCTS_KEY, data.products);
    if (data.orders) saveLocalData(ORDERS_KEY, data.orders);
    if (data.users) saveLocalData(USERS_KEY, data.users);
    if (data.logs) saveLocalData(LOGS_KEY, data.logs);
    if (data.audit) saveLocalData(AUDIT_KEY, data.audit);
    if (data.attendance) saveLocalData(ATTENDANCE_KEY, data.attendance);
    
    addAuditLog(performedBy, 'RESTORE_BACKUP', 'System restored from backup');
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
};

export const resetReports = async () => {
  saveLocalData(ORDERS_KEY, []);
  saveLocalData(LOGS_KEY, []);
};

export const wipeAllData = async () => {
  saveLocalData(PRODUCTS_KEY, []);
  saveLocalData(ORDERS_KEY, []);
  saveLocalData(LOGS_KEY, []);
  saveLocalData(AUDIT_KEY, []);
  saveLocalData(ATTENDANCE_KEY, []);
  // We should probably preserve USERS, or re-seed them, let's keep users out of wipe all except if it's a hard reset
};

export const fullReset = resetReports;
