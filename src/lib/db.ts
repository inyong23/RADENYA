import { Product, Order, UserProfile, UserRole, AuditLog, AttendanceRecord } from '../types';

const BACKEND_URL = 'https://creative-rewire-ongoing.ngrok-free.dev';

// Helper fetch ke backend
const api = async (path: string, options?: RequestInit) => {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
};

// ── AUDIT ─────────────────────────────────────────────────────
export const addAuditLog = (username: string, action: string, details: string) => {
  const id = `audit_${Date.now()}_${Math.random()}`;
  const timestamp = Date.now();
  // Fire and forget — tidak block UI
  api('/api/audit', {
    method: 'POST',
    body: JSON.stringify({ id, username, action, details, timestamp }),
  }).catch(e => console.warn('Audit log gagal:', e));
};

export const getAuditLogs = async (): Promise<AuditLog[]> => {
  const res = await api('/api/audit');
  return res.data || [];
};

// ── USERS ─────────────────────────────────────────────────────
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const res = await api('/api/users');
    const users: UserProfile[] = res.data || [];
    return users.find(u => u.uid === uid) || null;
  } catch {
    return null;
  }
};

export const getUserByUsername = async (username: string): Promise<UserProfile | null> => {
  try {
    const res = await api('/api/users');
    const users: UserProfile[] = res.data || [];
    return users.find(u => u.username?.toLowerCase() === username.toLowerCase()) || null;
  } catch {
    return null;
  }
};

export const createUserProfile = async (profile: UserProfile, performedBy?: string) => {
  await api('/api/users', {
    method: 'POST',
    body: JSON.stringify(profile),
  });
  if (performedBy) addAuditLog(performedBy, 'EDIT_USER', `Updated user: ${profile.username}`);
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
  const res = await api('/api/users');
  return res.data || [];
};

export const updateUserRole = async (uid: string, role: UserRole, performedBy: string) => {
  const users = await getAllUsers();
  const user = users.find(u => u.uid === uid);
  if (user) {
    await createUserProfile({ ...user, role }, performedBy);
    addAuditLog(performedBy, 'CHANGE_ROLE', `Changed role of ${user.username} to ${role}`);
  }
};

export const deleteUser = async (uid: string, performedBy: string) => {
  const users = await getAllUsers();
  const user = users.find(u => u.uid === uid);
  if (user) {
    await api(`/api/users/${uid}`, { method: 'DELETE' });
    addAuditLog(performedBy, 'DELETE_USER', `Deleted user: ${user.username}`);
  }
};

// ── SEED ──────────────────────────────────────────────────────
export const seedInitialData = async (): Promise<boolean> => {
  try {
    const res = await api('/api/users');
    const users: UserProfile[] = res.data || [];

    if (users.length === 0) {
      await api('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          uid: 'user_001',
          username: 'owner',
          password: 'owner123',
          displayName: 'System Owner',
          role: 'owner',
          active: true,
        }),
      });

      const productsRes = await api('/api/products');
      if ((productsRes.data || []).length === 0) {
        const initialProducts = [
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
        for (const p of initialProducts) {
          await api('/api/products', {
            method: 'POST',
            body: JSON.stringify({ ...p, id: `prod_${Date.now()}_${Math.random()}` }),
          });
        }
      }
      return true;
    }
    return false;
  } catch (e) {
    console.error('Seed error:', e);
    return false;
  }
};

// ── PRODUCTS ──────────────────────────────────────────────────
export const getProducts = async (): Promise<Product[]> => {
  const res = await api('/api/products');
  return res.data || [];
};

export const updateProduct = async (id: string, updates: Partial<Product>, performedBy?: string) => {
  const products = await getProducts();
  const product = products.find(p => p.id === id);
  if (product) {
    const updated = { ...product, ...updates };
    await api(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updated),
    });
    if (performedBy) addAuditLog(performedBy, 'UPDATE_PRODUCT', `Updated product ${product.name}`);
  }
};

export const addProduct = async (product: Omit<Product, 'id'>, performedBy?: string) => {
  const newProduct = { ...product, id: `prod_${Date.now()}` };
  await api('/api/products', {
    method: 'POST',
    body: JSON.stringify(newProduct),
  });
  if (performedBy) addAuditLog(performedBy, 'ADD_PRODUCT', `Added product ${product.name}`);
};

export const deleteProduct = async (id: string, performedBy?: string) => {
  const products = await getProducts();
  const product = products.find(p => p.id === id);
  if (product) {
    await api(`/api/products/${id}`, { method: 'DELETE' });
    if (performedBy) addAuditLog(performedBy, 'DELETE_PRODUCT', `Deleted product ${product.name}`);
  }
};

// ── ORDERS ────────────────────────────────────────────────────
export const createOrder = async (order: Omit<Order, 'id'>) => {
  const products = await getProducts();

  const today = new Date();
  const dateStr = `${today.getFullYear()}${(today.getMonth()+1).toString().padStart(2,'0')}${today.getDate().toString().padStart(2,'0')}`;
  const orders = await getOrders();
  const invCount = orders.filter(o => o.timestamp && new Date(o.timestamp).toDateString() === today.toDateString()).length + 1;
  const invoiceId = `INV-${dateStr}-${invCount.toString().padStart(4,'0')}`;
  const orderId = `order_${Date.now()}`;

  const totalHPP = order.items.reduce((sum, item) => {
    const product = products.find(p => p.id === item.productId);
    return sum + ((product?.hpp || 0) * item.quantity);
  }, 0);

  // Kirim ke PostgreSQL
  await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      id: orderId,
      invoiceId,
      items: order.items,
      total: order.total,
      type: order.type,
      paymentMethod: order.paymentMethod,
      amountPaid: order.amountPaid,
      cashierName: order.cashierName,
      timestamp: Date.now(),
      totalHPP,
    }),
  });

  // Update stok di backend
  const masterSate = products.find(p => p.name.includes('Sate (Master Supply)'));
  const masterLontong = products.find(p => p.name.includes('Lontong Stock'));
  const masterSambal = products.find(p => p.name.includes('Sambal Stock'));

  for (const item of order.items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) continue;

    if (product.sateCount && masterSate) {
      const consumption = product.sateCount * item.quantity;
      await updateProduct(masterSate.id, { stockLevel: masterSate.stockLevel - consumption });
      masterSate.stockLevel -= consumption;
    }
    if (product.lontongCount && masterLontong) {
      const consumption = product.lontongCount * item.quantity;
      await updateProduct(masterLontong.id, { stockLevel: masterLontong.stockLevel - consumption });
      masterLontong.stockLevel -= consumption;
    }
    if (product.sambalCount && masterSambal) {
      const consumption = product.sambalCount * item.quantity;
      await updateProduct(masterSambal.id, { stockLevel: masterSambal.stockLevel - consumption });
      masterSambal.stockLevel -= consumption;
    }
    if (product.category !== 'package' && !product.sateCount && !product.lontongCount && !product.sambalCount) {
      await updateProduct(product.id, { stockLevel: product.stockLevel - item.quantity });
    }
  }

  addAuditLog(order.cashierName || 'Unknown', 'TRANSACTION', `Processed order ${invoiceId} for ${order.total}`);
};

export const getOrders = async (): Promise<Order[]> => {
  const res = await api('/api/orders');
  return res.data || [];
};

// ── ATTENDANCE ────────────────────────────────────────────────
export const getAttendance = async (): Promise<AttendanceRecord[]> => {
  const res = await api('/api/attendance');
  return res.data || [];
};

export const addAttendance = async (record: Omit<AttendanceRecord, 'id' | 'timestamp'>) => {
  await api('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      id: `att_${Date.now()}`,
      ...record,
      timestamp: Date.now(),
    }),
  });
  addAuditLog(record.username, 'ATTENDANCE', `Checked in as ${record.status}`);
};

// ── BACKUP & RESTORE ──────────────────────────────────────────
export const createBackup = async (): Promise<string> => {
  const [products, orders, users, audit, attendance] = await Promise.all([
    getProducts(), getOrders(), getAllUsers(), getAuditLogs(), getAttendance(),
  ]);
  return JSON.stringify({ products, orders, users, audit, attendance });
};

export const restoreBackup = async (jsonData: string, performedBy: string): Promise<boolean> => {
  try {
    const data = JSON.parse(jsonData);
    await api('/api/migrate', { method: 'POST', body: JSON.stringify(data) });
    addAuditLog(performedBy, 'RESTORE_BACKUP', 'System restored from backup');
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
};

export const resetReports = async () => {
  console.warn('Reset reports tidak tersedia di mode PostgreSQL');
};

export const wipeAllData = async () => {
  console.warn('Wipe data tidak tersedia di mode PostgreSQL');
};

export const fullReset = resetReports;