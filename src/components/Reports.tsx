import { useState, useEffect } from 'react';
import { getOrders, getProducts } from '../lib/db';
import { Order, Product } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Users, Wand2, Loader2, ShoppingBag, Download, Printer, X } from 'lucide-react';
import Markdown from 'react-markdown';
import { useLanguage } from '../contexts/LanguageContext';
import * as XLSX from 'xlsx';

export const Reports = () => {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [trendReport, setTrendReport] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [filter, setFilter] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('daily');
  const [selectedReceipt, setSelectedReceipt] = useState<Order | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const o = await getOrders();
      const p = await getProducts();
      // Ensure timestamps are correctly structured if legacy
      const fixedOrders = o.map(order => ({
        ...order,
        timestamp: typeof order.timestamp === 'object' && order.timestamp.seconds ? order.timestamp.seconds * 1000 : order.timestamp
      }));
      setOrders(fixedOrders);
      setProducts(p);
      setLoading(false);
    };
    fetchData();
  }, []);

  const handleExport = () => {
    // Orders Data
    const ordersData = filteredOrders.map(o => ({
      InvoiceID: o.invoiceId || o.id,
      Cashier: o.cashierName || 'Unknown',
      Timestamp: new Date(o.timestamp).toLocaleString(),
      Type: o.type,
      Total: o.total,
      PaymentMethod: o.paymentMethod,
      AmountPaid: o.amountPaid,
      Items: o.items.map(i => `${i.name} (x${i.quantity})`).join(', ')
    }));

    const wb = XLSX.utils.book_new();
    const wsOrders = XLSX.utils.json_to_sheet(ordersData);
    XLSX.utils.book_append_sheet(wb, wsOrders, "Orders");
    XLSX.writeFile(wb, `Radennya_Report_${filter}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleAnalyze = async () => {
    setReportLoading(true);
    try {
      const response = await fetch('/api/gemini/analyze-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ salesData: filteredOrders.slice(0, 50).map(o => ({ total: o.total, type: o.type, items: o.items.map(i => i.name) })) })
      });
      const data = await response.json();
      setTrendReport(data.report);
    } catch (e) {
      console.error(e);
      setTrendReport("AI Analytics offline or unavailable.");
    } finally {
      setReportLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-accent w-10 h-10" /></div>;

  const now = Date.now();
  const filteredOrders = orders.filter(o => {
    if (filter === 'all') return true;
    const diff = now - o.timestamp;
    if (filter === 'daily') return diff <= 24 * 60 * 60 * 1000;
    if (filter === 'weekly') return diff <= 7 * 24 * 60 * 60 * 1000;
    if (filter === 'monthly') return diff <= 30 * 24 * 60 * 60 * 1000;
    return true;
  });

  const totalRevenue = filteredOrders.reduce((sum, o) => sum + o.total, 0);
  
  // Calculate revenue by item type to handle "mixed" orders correctly
  let dineInRevenue = 0;
  let takeawayRevenue = 0;
  filteredOrders.forEach(o => {
    o.items.forEach(i => {
      if (i.type === 'dine-in') dineInRevenue += i.price * i.quantity;
      else takeawayRevenue += i.price * i.quantity;
    });
  });

  const cashRevenue = filteredOrders.filter(o => o.paymentMethod === 'cash').reduce((sum, o) => sum + o.total, 0);
  const qrisRevenue = filteredOrders.filter(o => o.paymentMethod === 'qris').reduce((sum, o) => sum + o.total, 0);
  const transferRevenue = filteredOrders.filter(o => o.paymentMethod === 'transfer').reduce((sum, o) => sum + o.total, 0);

  // Profit calculation
  const totalCost = filteredOrders.reduce((totalC, order) => {
    return totalC + order.items.reduce((itemC, item) => {
      const product = products.find(p => p.id === item.productId);
      return itemC + (product ? product.hpp * item.quantity : 0);
    }, 0);
  }, 0);
  const totalProfit = totalRevenue - totalCost;

  const pieData = [
    { name: t('dineIn'), value: dineInRevenue, color: '#10b981' },
    { name: t('takeaway'), value: takeawayRevenue, color: '#3b82f6' },
  ];

  const paymentData = [
    { name: 'Cash', value: cashRevenue, color: '#f59e0b' },
    { name: 'QRIS', value: qrisRevenue, color: '#8b5cf6' },
    { name: 'Transfer', value: transferRevenue, color: '#ec4899' },
  ];

  // Sales by item and ingredients usage
  let totalSateUsed = 0;
  let totalLontongUsed = 0;
  let totalSambalUsed = 0;
  let totalItemsCount = 0;

  const itemSalesMap: { [key: string]: number } = {};
  filteredOrders.forEach(o => {
    o.items.forEach(i => {
      totalItemsCount += i.quantity;
      itemSalesMap[i.name] = (itemSalesMap[i.name] || 0) + i.quantity;
      
      const product = products.find(p => p.id === i.productId);
      if (product) {
        if (product.sateCount) totalSateUsed += product.sateCount * i.quantity;
        if (product.lontongCount) totalLontongUsed += product.lontongCount * i.quantity;
        if (product.sambalCount) totalSambalUsed += product.sambalCount * i.quantity;
      }
    });
  });
  const barData = Object.entries(itemSalesMap).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value).slice(0, 7);

  // Calculate Dine-in vs Takeaway Item breakdown
  const dineInItemsMap: { [key: string]: number } = {};
  const takeawayItemsMap: { [key: string]: number } = {};
  
  filteredOrders.forEach(o => {
    o.items.forEach(i => {
      if (i.type === 'dine-in') {
        dineInItemsMap[i.name] = (dineInItemsMap[i.name] || 0) + i.quantity;
      } else {
        takeawayItemsMap[i.name] = (takeawayItemsMap[i.name] || 0) + i.quantity;
      }
    });
  });

  const getTopItems = (map: { [key: string]: number }) => 
    Object.entries(map).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value).slice(0, 3);

  const topDineIn = getTopItems(dineInItemsMap);
  const topTakeaway = getTopItems(takeawayItemsMap);

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-display font-bold text-white mb-1 tracking-tight">GROWTH INTELLIGENCE</h1>
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.2em]">Data Acquisition // System Analytics</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-brand-nav rounded-xl border border-white/5 overflow-hidden">
            {['daily', 'weekly', 'monthly', 'all'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f as any)}
                className={`px-4 py-2 text-[10px] uppercase font-bold tracking-widest transition-all ${filter === f ? 'bg-brand-accent text-black' : 'text-slate-500 hover:text-white'}`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleExport}
              disabled={filteredOrders.length === 0}
              className="bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all border border-white/10 disabled:opacity-30"
            >
              <Download className="w-3 h-3" />
              Export
            </button>
            <button 
              onClick={handleAnalyze}
              disabled={reportLoading || filteredOrders.length === 0}
              className="bg-brand-accent hover:bg-emerald-400 text-black px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg shadow-brand-accent/10 disabled:opacity-30"
            >
              {reportLoading ? <Loader2 className="animate-spin w-3 h-3" /> : <Wand2 className="w-3 h-3" />}
              Analyze
            </button>
          </div>
        </div>
      </header>

      {/* Main KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <div className="bg-white/10 backdrop-blur-xl p-6 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]">
          <p className="text-slate-300 text-[10px] font-bold uppercase tracking-widest mb-4">Total Revenue</p>
          <p className="text-2xl font-display font-bold text-white drop-shadow-md">Rp {totalRevenue.toLocaleString()}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-xl p-6 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]">
          <p className="text-slate-300 text-[10px] font-bold uppercase tracking-widest mb-4">Gross Profit</p>
          <p className="text-2xl font-display font-bold text-brand-accent drop-shadow-md">Rp {totalProfit.toLocaleString()}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-xl p-6 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]">
          <p className="text-slate-300 text-[10px] font-bold uppercase tracking-widest mb-4">Total COGS (HPP)</p>
          <p className="text-2xl font-display font-bold text-orange-400 drop-shadow-md">Rp {totalCost.toLocaleString()}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-xl p-6 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]">
          <p className="text-slate-300 text-[10px] font-bold uppercase tracking-widest mb-4">Items Sold</p>
          <p className="text-2xl font-display font-bold text-white drop-shadow-md">{totalItemsCount} Units</p>
        </div>
      </div>

      {/* Raw Ingredients Usage */}
      <div className="bg-white/10 backdrop-blur-3xl border border-white/20 p-8 rounded-[2rem] mb-8 shadow-[0_16px_40px_0_rgba(0,0,0,0.4)]">
        <h3 className="text-brand-accent font-bold uppercase tracking-widest text-[10px] mb-6 flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Ingredient Utilization</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-black/30 p-6 rounded-3xl border border-white/10 shadow-inner">
            <span className="text-slate-400 text-xs font-mono uppercase tracking-widest">Sate Consumption</span>
            <div className="text-3xl font-bold text-white mt-2">{totalSateUsed} <span className="text-sm text-slate-500">sticks</span></div>
          </div>
          <div className="bg-black/20 p-6 rounded-2xl border border-brand-accent/10">
            <span className="text-slate-400 text-xs font-mono uppercase tracking-widest">Lontong Consumption</span>
            <div className="text-3xl font-bold text-white mt-2">{totalLontongUsed} <span className="text-sm text-slate-500">items</span></div>
          </div>
          <div className="bg-black/20 p-6 rounded-2xl border border-brand-accent/10">
            <span className="text-slate-400 text-xs font-mono uppercase tracking-widest">Sambal Consumption</span>
            <div className="text-3xl font-bold text-white mt-2">{totalSambalUsed} <span className="text-sm text-slate-500">ml</span></div>
          </div>
        </div>
      </div>

      <h2 className="text-xl font-display font-bold text-white uppercase tracking-widest border-b border-white/20 pb-4 mt-12 mb-8">Transactions Log</h2>
      <div className="bg-white/10 backdrop-blur-3xl rounded-[2rem] border border-white/20 overflow-hidden shadow-[0_16px_40px_0_rgba(0,0,0,0.5)] mb-12">
        <div className="overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch] custom-scrollbar overscroll-contain table-container max-h-[400px] overflow-y-auto">
          <table className="w-full text-left font-sans min-w-[800px]">
            <thead className="sticky top-0 bg-black/50 backdrop-blur-2xl z-10">
              <tr className="border-b border-white/10">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Invoice ID</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Timestamp</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Cashier</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Type</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Total (Rp)</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredOrders.sort((a,b)=>b.timestamp - a.timestamp).map(o => (
                <tr key={o.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4 font-mono text-[10px] text-brand-accent">{o.invoiceId || o.id}</td>
                  <td className="px-6 py-4 font-mono text-[10px] text-slate-400">{new Date(o.timestamp).toLocaleString()}</td>
                  <td className="px-6 py-4 text-xs font-bold text-white">{o.cashierName || 'SYSTEM'}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 bg-white/5 text-[9px] font-mono uppercase tracking-widest rounded ${o.type==='dine-in' ? 'text-emerald-400' : 'text-blue-400'}`}>{o.type}</span>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">{o.total.toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <button 
                      onClick={() => setSelectedReceipt(o)}
                      className="bg-white/5 hover:bg-brand-accent hover:text-black transition-all px-3 py-1.5 rounded text-[9px] font-bold uppercase tracking-widest flex items-center gap-1"
                    >
                       View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredOrders.length === 0 && <div className="p-8 text-center text-slate-500 text-xs">No transactions found for the selected period.</div>}
        </div>
      </div>

      <h2 className="text-xl font-display font-bold text-white uppercase tracking-widest border-b border-white/5 pb-4">Segmented Analysis</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white/10 backdrop-blur-2xl p-8 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] relative overflow-hidden group hover:bg-white/20 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-5"><Users className="w-20 h-20 text-brand-accent" /></div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 bg-brand-accent/10 rounded-lg flex items-center justify-center"><Users className="w-4 h-4 text-brand-accent" /></div>
            <h3 className="text-lg font-display font-bold text-white uppercase tracking-tight">{t('dineIn')}</h3>
          </div>
          <div className="flex justify-between items-end mb-8">
            <div>
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-1">Channel Revenue</p>
              <p className="text-3xl font-display font-bold text-brand-accent">Rp {dineInRevenue.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-1">Order Volume</p>
              <p className="text-xl font-display font-bold text-white">
                {filteredOrders.filter(o => o.items.some(i => i.type === 'dine-in')).length}
              </p>
            </div>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600 mb-3">Top Products (Dine-in)</p>
          <div className="space-y-2">
            {topDineIn.map((item, idx) => (
              <div key={item.name} className="flex justify-between items-center text-xs font-mono py-2 border-b border-white/5 last:border-0 text-slate-400">
                <span>{idx + 1}. {item.name}</span>
                <span className="text-white">{item.value} sold</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-2xl p-8 rounded-[2rem] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] relative overflow-hidden group hover:bg-white/20 transition-all">
        <div className="absolute top-0 right-0 p-6 opacity-5"><ShoppingBag className="w-20 h-20 text-blue-400" /></div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 bg-blue-400/10 rounded-lg flex items-center justify-center"><ShoppingBag className="w-4 h-4 text-blue-400" /></div>
            <h3 className="text-lg font-display font-bold text-white uppercase tracking-tight">{t('takeaway')}</h3>
          </div>
          <div className="flex justify-between items-end mb-8">
            <div>
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-1">Channel Revenue</p>
              <p className="text-3xl font-display font-bold text-blue-400">Rp {takeawayRevenue.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-1">Order Volume</p>
              <p className="text-xl font-display font-bold text-white">
                {filteredOrders.filter(o => o.items.some(i => i.type === 'takeaway')).length}
              </p>
            </div>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600 mb-3">Top Products (Takeaway)</p>
          <div className="space-y-2">
            {topTakeaway.map((item, idx) => (
              <div key={item.name} className="flex justify-between items-center text-xs font-mono py-2 border-b border-white/5 last:border-0 text-slate-400">
                <span>{idx + 1}. {item.name}</span>
                <span className="text-white">{item.value} sold</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Revenue Mix */}
        <div className="bg-white/5 backdrop-blur-xl p-8 rounded-3xl border border-white/10 flex flex-col shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]">
          <h3 className="text-lg font-display font-bold text-white mb-8 tracking-tight uppercase">Channel Distribution</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {pieData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#10b981' : '#3b82f6'} stroke="none" />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px', fontFamily: 'monospace' }} 
                  itemStyle={{ color: '#fff' }}
                  formatter={(value: number) => `Rp ${value.toLocaleString()}`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-12 mt-4">
            {pieData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: i === 0 ? '#10b981' : '#3b82f6' }} />
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-white uppercase tracking-widest">{d.name}</span>
                  <span className="text-[10px] font-mono text-slate-500">Rp {d.value.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Mix */}
        <div className="bg-white/5 backdrop-blur-xl p-8 rounded-3xl border border-white/10 flex flex-col shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]">
          <h3 className="text-lg font-display font-bold text-white mb-8 tracking-tight uppercase">Payment Architecture</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {paymentData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px', fontFamily: 'monospace' }} 
                  itemStyle={{ color: '#fff' }}
                  formatter={(value: number) => `Rp ${value.toLocaleString()}`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 mt-4">
            {paymentData.map((d) => (
              <div key={d.name} className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-white uppercase tracking-widest">{d.name}</span>
                  <span className="text-[10px] font-mono text-slate-500">Rp {d.value.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Selling Items */}
        <div className="bg-white/5 backdrop-blur-xl p-8 rounded-3xl border border-white/10 lg:col-span-2 shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]">
          <h3 className="text-lg font-display font-bold text-white mb-8 tracking-tight uppercase">Velocity Metrics: Top Movers</h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }} width={120} />
                <Tooltip 
                  cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px' }} 
                />
                <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {trendReport && (
        <div className="bg-white/[0.08] backdrop-blur-2xl p-10 rounded-3xl border border-brand-accent/30 overflow-hidden relative shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] mt-8">
          <div className="absolute top-0 right-0 p-10 opacity-[0.03] pointer-events-none">
            <Wand2 className="w-48 h-48" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-brand-accent/10 border border-brand-accent/20 rounded-lg flex items-center justify-center">
                <Wand2 className="w-4 h-4 text-brand-accent" />
              </div>
              <h3 className="text-xl font-display font-bold text-white tracking-tight uppercase">Intelligence Report</h3>
            </div>
            <div className="prose prose-sm prose-invert max-w-none prose-p:font-sans prose-headings:font-display">
              <Markdown>{trendReport}</Markdown>
            </div>
          </div>
        </div>
      )}

      {selectedReceipt && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white text-black p-8 rounded-xl max-w-sm w-full relative shadow-2xl receipt-print-area">
            <button onClick={()=>setSelectedReceipt(null)} className="absolute top-4 right-4 text-gray-500 hover:text-black print:hidden">
              <X className="w-6 h-6" />
            </button>
            <div className="text-center mb-6 border-b border-black/10 pb-6 mt-4">
              <h2 className="font-display font-black text-2xl uppercase tracking-widest mb-1">RADENNYA</h2>
              <p className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">Sate Taichan & Lontong</p>
              <div className="mt-4 space-y-1 text-xs font-mono">
                <p>INV: {selectedReceipt.invoiceId || selectedReceipt.id}</p>
                <p>Date: {new Date(selectedReceipt.timestamp).toLocaleString()}</p>
                <p>Cashier: {selectedReceipt.cashierName || 'SYSTEM'}</p>
              </div>
            </div>
            
            <div className="space-y-3 mb-6">
              {selectedReceipt.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-start text-xs font-mono">
                  <div className="flex gap-2">
                    <span className="w-4">{item.quantity}x</span>
                    <span>{item.name}</span>
                  </div>
                  <span>{(item.quantity * item.price).toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-black/10 pt-4 space-y-2 font-mono text-sm">
              <div className="flex justify-between font-bold">
                <span>TOTAL</span>
                <span>Rp {selectedReceipt.total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-600">
                <span>Payment ({selectedReceipt.paymentMethod})</span>
                <span>Rp {selectedReceipt.amountPaid?.toLocaleString() || selectedReceipt.total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-600">
                <span>CHANGE</span>
                <span>Rp {((selectedReceipt.amountPaid || selectedReceipt.total) - selectedReceipt.total).toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-8 text-center text-[10px] font-mono text-gray-500 uppercase tracking-widest">
              <p>Thank you for visiting</p>
              <p>--</p>
            </div>
            
            <button 
              onClick={() => window.print()}
              className="w-full mt-6 bg-black text-white py-3 rounded uppercase font-bold text-xs tracking-widest print:hidden flex items-center justify-center gap-2 hover:bg-gray-800"
            >
              <Printer className="w-4 h-4" /> Print Receipt
            </button>
          </div>
          <style>{`
            @media print {
              body * { visibility: hidden; }
              .receipt-print-area, .receipt-print-area * { visibility: visible; }
              .receipt-print-area { position: absolute; left: 0; top: 0; margin: 0; padding: 0; border: none; box-shadow: none; width: 100%; max-width: 100%; }
            }
          `}</style>
        </div>
      )}
    </div>
  );
};
