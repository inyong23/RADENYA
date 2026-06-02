import express, { Request, Response } from 'express';
import { Pool } from 'pg';
import cors from 'cors'; // <--- Satpam Lintas Port UDAH MASUK!

const app = express();

// MIDDLEWARE (Wajib urutannya begini)
app.use(cors());
app.use(express.json());

// CONFIG DATABASE POSTGRESQL LU
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'RFBROTHER1453',
  port: 5432,
});

// FUNGSI INIT DATABASE
const initDatabase = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS financial_journals (
        id SERIAL PRIMARY KEY,
        transaction_id VARCHAR(50),
        created_at TIMESTAMP DEFAULT NOW(),
        account_code VARCHAR(10),
        account_name VARCHAR(50),
        debit DECIMAL(12, 2) DEFAULT 0.00,
        credit DECIMAL(12, 2) DEFAULT 0.00,
        description TEXT
      );
    `);
    console.log('⚡ Database PostgreSQL Terhubung & Tabel Akuntansi Siap Tempur!');
  } catch (err) {
    console.error('❌ Waduh, Koneksi Database Gagal. Cek password lu lagi:', err);
  }
};
initDatabase();

// ENDPOINT CHECKOUT KASIR
app.post('/api/checkout', async (req: Request, res: Response) => {
  const { orderId, totalPayment, totalHPP, paymentMethod } = req.body;

  try {
    const accountCodeKas = paymentMethod === 'QRIS' ? '1120' : '1110';

    await pool.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description) VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, accountCodeKas, paymentMethod === 'QRIS' ? 'Bank / QRIS' : 'Kas Di Tangan', totalPayment, 0, `Penerimaan order ${orderId}`]
    );

    await pool.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description) VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, '4110', 'Pendapatan Penjualan', 0, totalPayment, `Pendapatan atas order ${orderId}`]
    );

    await pool.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description) VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, '5110', 'Harga Pokok Penjualan (HPP)', totalHPP, 0, `Beban HPP bahan baku order ${orderId}`]
    );

    await pool.query(
      `INSERT INTO financial_journals (transaction_id, account_code, account_name, debit, credit, description) VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, '1210', 'Persediaan Bahan Baku F&B', 0, totalHPP, `Pengurangan fisik sate order ${orderId}`]
    );

    res.status(200).json({ success: true, message: 'Transaksi masuk ke database PostgreSQL!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mencatat keuangan ke database' });
  }
});

// ENDPOINT LAPORAN KEUANGAN
app.get('/api/reports/profit-loss', async (req: Request, res: Response) => {
  try {
    const omsetRes = await pool.query(`SELECT SUM(credit) as total FROM financial_journals WHERE account_code = '4110'`);
    const hppRes = await pool.query(`SELECT SUM(debit) as total FROM financial_journals WHERE account_code = '5110'`);

    const totalOmset = parseFloat(omsetRes.rows[0].total || '0');
    const totalHPP = parseFloat(hppRes.rows[0].total || '0');
    const labaKotor = totalOmset - totalHPP;

    res.status(200).json({
      success: true,
      data: { total_pendapatan: totalOmset, total_hpp: totalHPP, laba_kotor: labaKotor }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menarik laporan keuangan' });
  }
});

// JALANKAN SERVER
app.listen(3000, () => {
  console.log('Server Radenya Taichan running on http://localhost:3000');
});