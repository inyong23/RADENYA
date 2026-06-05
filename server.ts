import express, { Request, Response } from 'express';
import { Pool } from 'pg';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'radennya_db',
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT || '5432'),
});

app.use(cors());
app.use(express.json());

// Test koneksi DB saat startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Gagal konek ke database:', err.message);
  } else {
    console.log('✅ Database terkoneksi');
    release();
  }
});

// ── INIT SEMUA TABEL ──────────────────────────────────────────
const initDatabase = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        category VARCHAR(20) NOT NULL,
        price DECIMAL(12,2) DEFAULT 0,
        hpp DECIMAL(12,2) DEFAULT 0,
        stock_level INT DEFAULT 0,
        unit VARCHAR(20),
        sate_count INT DEFAULT 0,
        lontong_count INT DEFAULT 0,
        sambal_count INT DEFAULT 0,
        item_count INT DEFAULT 0,
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(50) PRIMARY KEY,
        invoice_id VARCHAR(50),
        total DECIMAL(12,2) DEFAULT 0,
        type VARCHAR(20),
        payment_method VARCHAR(20),
        amount_paid DECIMAL(12,2) DEFAULT 0,
        cashier_name VARCHAR(50),
        branch VARCHAR(50) DEFAULT 'pusat',
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id VARCHAR(50) REFERENCES orders(id) ON DELETE CASCADE,
        product_id VARCHAR(50),
        name VARCHAR(100),
        quantity INT DEFAULT 1,
        price DECIMAL(12,2) DEFAULT 0,
        type VARCHAR(20)
      );

      CREATE TABLE IF NOT EXISTS users (
        uid VARCHAR(50) PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(100) NOT NULL,
        display_name VARCHAR(100),
        role VARCHAR(20) DEFAULT 'cashier',
        active BOOLEAN DEFAULT true,
        email VARCHAR(100),
        photo_url TEXT,
        branch VARCHAR(50) DEFAULT 'pusat',
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(100) PRIMARY KEY,
        username VARCHAR(50),
        action VARCHAR(50),
        details TEXT,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS stock_logs (
        id VARCHAR(100) PRIMARY KEY,
        product_id VARCHAR(50),
        quantity INT,
        type VARCHAR(10),
        reason TEXT,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS attendance (
        id VARCHAR(50) PRIMARY KEY,
        username VARCHAR(50),
        display_name VARCHAR(100),
        status VARCHAR(20),
        branch VARCHAR(50) DEFAULT 'pusat',
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS financial_journals (
        id SERIAL PRIMARY KEY,
        transaction_id VARCHAR(50),
        account_code VARCHAR(10),
        account_name VARCHAR(50),
        debit DECIMAL(12,2) DEFAULT 0,
        credit DECIMAL(12,2) DEFAULT 0,
        description TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ Semua tabel siap!');
  } catch (err) {
    console.error('❌ Database error:', err);
  }
};
initDatabase();

// ── PRODUCTS ──────────────────────────────────────────────────
app.get('/api/products', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT * FROM products WHERE active = true ORDER BY category, name`);
    const products = result.rows.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category,
      price: parseFloat(r.price),
      hpp: parseFloat(r.hpp),
      stockLevel: r.stock_level,
      unit: r.unit,
      sateCount: r.sate_count,
      lontongCount: r.lontong_count,
      sambalCount: r.sambal_count,
      itemCount: r.item_count,
    }));
    res.json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil produk' });
  }
});

app.post('/api/products', async (req: Request, res: Response) => {
  const { id, name, category, price, hpp, stockLevel, unit, sateCount, lontongCount, sambalCount, itemCount } = req.body;
  try {
    await pool.query(
      `INSERT INTO products (id, name, category, price, hpp, stock_level, unit, sate_count, lontong_count, sambal_count, item_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
       name=$2, category=$3, price=$4, hpp=$5, stock_level=$6, unit=$7,
       sate_count=$8, lontong_count=$9, sambal_count=$10, item_count=$11`,
      [id, name, category, price, hpp, stockLevel || 0, unit || null,
       sateCount || 0, lontongCount || 0, sambalCount || 0, itemCount || 0]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal simpan produk' });
  }
});

app.put('/api/products/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, price, hpp, stockLevel, unit, sateCount, lontongCount, sambalCount } = req.body;
  try {
    await pool.query(
      `UPDATE products SET name=$1, price=$2, hpp=$3, stock_level=$4, unit=$5,
       sate_count=$6, lontong_count=$7, sambal_count=$8 WHERE id=$9`,
      [name, price, hpp, stockLevel, unit, sateCount || 0, lontongCount || 0, sambalCount || 0, id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal update produk' });
  }
});

app.delete('/api/products/:id', async (req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE products SET active = false WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal hapus produk' });
  }
});

// ── ORDERS ────────────────────────────────────────────────────
app.post('/api/orders', async (req: Request, res: Response) => {
  const { id, invoiceId, items, total, type, paymentMethod, amountPaid, cashierName, branch, timestamp, totalHPP } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO orders (id, invoice_id, total, type, payment_method, amount_paid, cashier_name, branch, timestamp)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, invoiceId, total, type, paymentMethod, amountPaid, cashierName, branch || 'pusat', timestamp]
    );

    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, quantity, price, type)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, item.productId, item.name, item.quantity, item.price, item.type]
      );
    }

    // Jurnal akuntansi otomatis
    const accountCodeKas = paymentMethod === 'qris' ? '1120' : '1110';
    const accountNameKas = paymentMethod === 'qris' ? 'Bank / QRIS' : 'Kas Di Tangan';
    const hpp = totalHPP || 0;

    await client.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [invoiceId, accountCodeKas, accountNameKas, total, 0, `Penerimaan order ${invoiceId}`]
    );
    await client.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [invoiceId, '4110', 'Pendapatan Penjualan', 0, total, `Pendapatan atas order ${invoiceId}`]
    );
    if (hpp > 0) {
      await client.query(
        `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [invoiceId, '5110', 'Harga Pokok Penjualan', hpp, 0, `HPP order ${invoiceId}`]
      );
      await client.query(
        `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [invoiceId, '1210', 'Persediaan Bahan Baku', 0, hpp, `Pengurangan stok order ${invoiceId}`]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, invoiceId });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Order error:', error);
    res.status(500).json({ success: false, message: 'Gagal simpan order' });
  } finally {
    client.release();
  }
});

app.get('/api/orders', async (req: Request, res: Response) => {
  try {
    const ordersRes = await pool.query(`SELECT * FROM orders ORDER BY timestamp DESC`);
    const itemsRes = await pool.query(`SELECT * FROM order_items`);

    const orders = ordersRes.rows.map(o => ({
      id: o.id,
      invoiceId: o.invoice_id,
      total: parseFloat(o.total),
      type: o.type,
      paymentMethod: o.payment_method,
      amountPaid: parseFloat(o.amount_paid),
      cashierName: o.cashier_name,
      branch: o.branch,
      timestamp: parseInt(o.timestamp),
      items: itemsRes.rows
        .filter(i => i.order_id === o.id)
        .map(i => ({
          productId: i.product_id,
          name: i.name,
          quantity: i.quantity,
          price: parseFloat(i.price),
          type: i.type,
        }))
    }));
    res.json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil orders' });
  }
});

// ── USERS ─────────────────────────────────────────────────────
app.get('/api/users', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT * FROM users ORDER BY created_at`);
    const users = result.rows.map(u => ({
      uid: u.uid,
      username: u.username,
      password: u.password,
      displayName: u.display_name,
      role: u.role,
      active: u.active,
      email: u.email,
      photoURL: u.photo_url,
      branch: u.branch,
    }));
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil users' });
  }
});

app.post('/api/users', async (req: Request, res: Response) => {
  const { uid, username, password, displayName, role, active, email, photoURL, branch } = req.body;
  try {
    await pool.query(
      `INSERT INTO users (uid, username, password, display_name, role, active, email, photo_url, branch)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (uid) DO UPDATE SET
       username=$2, password=$3, display_name=$4, role=$5, active=$6, email=$7, photo_url=$8, branch=$9`,
      [uid, username, password, displayName, role, active, email || null, photoURL || null, branch || 'pusat']
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal simpan user' });
  }
});

app.delete('/api/users/:uid', async (req: Request, res: Response) => {
  try {
    await pool.query(`DELETE FROM users WHERE uid = $1`, [req.params.uid]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal hapus user' });
  }
});

// ── AUDIT LOGS ────────────────────────────────────────────────
app.post('/api/audit', async (req: Request, res: Response) => {
  const { id, username, action, details, timestamp } = req.body;
  try {
    await pool.query(
      `INSERT INTO audit_logs (id, username, action, details, timestamp)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
      [id, username, action, details, timestamp]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal simpan audit' });
  }
});

app.get('/api/audit', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 500`);
    const logs = result.rows.map(r => ({
      id: r.id,
      username: r.username,
      action: r.action,
      details: r.details,
      timestamp: parseInt(r.timestamp),
    }));
    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil audit' });
  }
});

// ── STOCK LOGS ────────────────────────────────────────────────
app.post('/api/stock-logs', async (req: Request, res: Response) => {
  const { id, productId, quantity, type, reason, timestamp } = req.body;
  try {
    await pool.query(
      `INSERT INTO stock_logs (id, product_id, quantity, type, reason, timestamp)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [id, productId, quantity, type, reason, timestamp]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal simpan stock log' });
  }
});

// ── ATTENDANCE ────────────────────────────────────────────────
app.post('/api/attendance', async (req: Request, res: Response) => {
  const { id, username, displayName, status, branch, timestamp } = req.body;
  try {
    await pool.query(
      `INSERT INTO attendance (id, username, display_name, status, branch, timestamp)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, username, displayName, status, branch || 'pusat', timestamp]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal simpan attendance' });
  }
});

app.get('/api/attendance', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT * FROM attendance ORDER BY timestamp DESC`);
    const records = result.rows.map(r => ({
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      status: r.status,
      branch: r.branch,
      timestamp: parseInt(r.timestamp),
    }));
    res.json({ success: true, data: records });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil attendance' });
  }
});

// ── LAPORAN ───────────────────────────────────────────────────
app.get('/api/reports/profit-loss', async (req: Request, res: Response) => {
  try {
    const omsetRes = await pool.query(`SELECT COALESCE(SUM(credit),0) as total FROM financial_journals WHERE account_code = '4110'`);
    const hppRes = await pool.query(`SELECT COALESCE(SUM(debit),0) as total FROM financial_journals WHERE account_code = '5110'`);
    const totalOmset = parseFloat(omsetRes.rows[0].total);
    const totalHPP = parseFloat(hppRes.rows[0].total);
    res.json({
      success: true,
      data: { total_pendapatan: totalOmset, total_hpp: totalHPP, laba_kotor: totalOmset - totalHPP }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal ambil laporan' });
  }
});

// ── MIGRATE (sekali pakai) ────────────────────────────────────
app.post('/api/migrate', async (req: Request, res: Response) => {
  const { products, orders, users, logs, audit, attendance } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const u of users || []) {
      await client.query(
        `INSERT INTO users (uid, username, password, display_name, role, active, email, photo_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (uid) DO NOTHING`,
        [u.uid, u.username, u.password, u.displayName, u.role, u.active, u.email || null, u.photoURL || null]
      );
    }

    for (const p of products || []) {
      await client.query(
        `INSERT INTO products (id, name, category, price, hpp, stock_level, unit, sate_count, lontong_count, sambal_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
        [p.id, p.name, p.category, p.price, p.hpp, p.stockLevel, p.unit || null,
         p.sateCount || 0, p.lontongCount || 0, p.sambalCount || 0]
      );
    }

    for (const o of orders || []) {
      await client.query(
        `INSERT INTO orders (id, invoice_id, total, type, payment_method, amount_paid, cashier_name, timestamp)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
        [o.id, o.invoiceId, o.total, o.type, o.paymentMethod, o.amountPaid, o.cashierName, o.timestamp]
      );
      for (const item of o.items || []) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, name, quantity, price, type)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [o.id, item.productId, item.name, item.quantity, item.price, item.type]
        );
      }
      const accountCodeKas = o.paymentMethod === 'qris' ? '1120' : '1110';
      const accountNameKas = o.paymentMethod === 'qris' ? 'Bank / QRIS' : 'Kas Di Tangan';
      await client.query(
        `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [o.invoiceId, accountCodeKas, accountNameKas, o.total, 0, `Penerimaan order ${o.invoiceId}`]
      );
      await client.query(
        `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [o.invoiceId, '4110', 'Pendapatan Penjualan', 0, o.total, `Pendapatan atas order ${o.invoiceId}`]
      );
    }

    for (const a of audit || []) {
      await client.query(
        `INSERT INTO audit_logs (id, username, action, details, timestamp)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
        [a.id, a.username, a.action, a.details, a.timestamp]
      );
    }

    for (const l of logs || []) {
      await client.query(
        `INSERT INTO stock_logs (id, product_id, quantity, type, reason, timestamp)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
        [l.id, l.productId, l.quantity, l.type, l.reason, l.timestamp]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'Migrasi berhasil!' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migrate error:', error);
    res.status(500).json({ success: false, message: 'Migrasi gagal', error: String(error) });
  } finally {
    client.release();
  }
});

// ── START SERVER ──────────────────────────────────────────────
export { pool };
export default app;

app.listen(3000, () => {
  console.log('🚀 Server Radennya Taichan running on http://localhost:3000');
});