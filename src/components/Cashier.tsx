import React, { useState, useEffect } from 'react';
import { getProducts, createOrder } from '../lib/db';
import { Product, OrderItem, UserProfile } from '../types';
import { ShoppingCart, Plus, Minus, Trash2, Send, Wand2, Loader2, CheckCircle2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useLanguage } from '../contexts/LanguageContext';

interface CashierProps {
  user: UserProfile;
}

export const Cashier: React.FC<CashierProps> = ({ user }) => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderType, setOrderType] = useState<'dine-in' | 'takeaway'>('dine-in');
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'transfer'>('cash');
  const [amountPaid, setAmountPaid] = useState<number>(0);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    const data = await getProducts();
    setProducts(data);
    setLoading(false);
  };

  const getEffectiveStock = (product: Product) => {
    if (product.category !== 'package') return product.stockLevel;
    
    // Find master stocks
    const masterSate = products.find(p => p.name.includes('Sate (Master Supply)'))?.stockLevel || 0;
    const masterLontong = products.find(p => p.name.includes('Lontong Stock'))?.stockLevel || 0;
    const masterSambal = products.find(p => p.name.includes('Sambal Stock'))?.stockLevel || 0;
    
    let possible = Infinity;

    if (!product.sateCount && !product.lontongCount && !product.sambalCount) {
       if (product.itemCount) {
         possible = Math.floor(masterSate / product.itemCount);
         return possible === Infinity ? 0 : possible;
       }
       return product.stockLevel;
    }

    if (product.sateCount) {
      possible = Math.min(possible, Math.floor(masterSate / product.sateCount));
    }
    if (product.lontongCount) {
      possible = Math.min(possible, Math.floor(masterLontong / product.lontongCount));
    }
    if (product.sambalCount) {
      possible = Math.min(possible, Math.floor(masterSambal / product.sambalCount));
    }
    
    return possible === Infinity ? 0 : possible;
  };

  const addToCart = (product: Product) => {
    const effectiveStock = getEffectiveStock(product);
    const existing = cart.find(item => item.productId === product.id && item.type === orderType);
    const currentQty = existing ? existing.quantity : 0;

    if (currentQty >= effectiveStock) return;

    if (existing) {
      setCart(cart.map(item => (item.productId === product.id && item.type === orderType) ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { 
        productId: product.id, 
        name: product.name, 
        quantity: 1, 
        price: product.price,
        type: orderType 
      }]);
    }
  };

  const removeFromCart = (productId: string, type: 'dine-in' | 'takeaway') => {
    const existing = cart.find(item => item.productId === productId && item.type === type);
    if (existing && existing.quantity > 1) {
      setCart(cart.map(item => (item.productId === productId && item.type === type) ? { ...item, quantity: item.quantity - 1 } : item));
    } else {
      setCart(cart.filter(item => !(item.productId === productId && item.type === type)));
    }
  };

  const deleteFromCart = (productId: string, type: 'dine-in' | 'takeaway') => {
    setCart(cart.filter(item => !(item.productId === productId && item.type === type)));
  };

  const handleSuggest = async () => {
    if (cart.length === 0) return;
    setSuggestLoading(true);
    try {
      const response = await fetch('/api/gemini/suggest-addons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart.map(i => i.name) })
      });
      const data = await response.json();
      setSuggestions(data);
    } catch (e) {
      console.error(e);
      setSuggestions(["Suggestion system offline"]);
    } finally {
      setSuggestLoading(false);
    }
  };

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleSubmit = async () => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    
    // Determine order type
    const types = new Set(cart.map(i => i.type));
    let finalType: 'dine-in' | 'takeaway' | 'mixed' = orderType;
    if (types.size > 1) {
      finalType = 'mixed';
    } else if (types.size === 1) {
      finalType = Array.from(types)[0] as any;
    }

    // Bungkus data orderan rapi-rapi
    const orderData = {
      items: cart,
      total,
      type: finalType,
      paymentMethod,
      amountPaid: paymentMethod === 'cash' ? amountPaid : total,
      timestamp: new Date(),
      cashierName: user?.displayName || 'System'
    };

    // 🌟 LOGIKA ANTI-MATI-LAMPU (OFFLINE FIRST)
    if (navigator.onLine) {
      try {
        // Jika internet aman, kirim langsung ke database server pusat
        await createOrder(orderData);
        
        // Reset Layar Kasir setelah sukses
        resetCashierInterface();
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      } catch (e) {
        // Emergency: Sinyal tiba-tiba drop pas ditengah-tengah pencet tombol
        console.error("Koneksi gagal saat kirim, amankan ke memori internal gadget:", e);
        saveToOfflineQueue(orderData);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // Emergency: Wi-Fi Toko/Ruko mati total sejak awal
      saveToOfflineQueue(orderData);
      setIsSubmitting(false);
    }
  };

  // 📦 FUNGSI KANTONG PENYELAMAT DATA OFFLINE
  const saveToOfflineQueue = (orderData: any) => {
    const existingQueue = JSON.parse(localStorage.getItem('offline_orders') || '[]');
    existingQueue.push(orderData);
    localStorage.setItem('offline_orders', JSON.stringify(existingQueue));
    
    // Tetap reset layar biar kasir bisa melayani antrean pelanggan berikutnya tanpa macet!
    resetCashierInterface();
    alert(`⚠️ Wi-Fi/Server Putus! Transaksi ${orderData.paymentMethod.toUpperCase()} diamankan di memori iPad. Jangan panik, tetep jualan terus Bosku!`);
  };

  // PEMBERSIH LAYAR KASIR SETELAH TRANSAKSI Sukses / Masuk Kantong Offline
  const resetCashierInterface = () => {
    setCart([]);
    setSuggestions([]);
    fetchProducts(); // Refresh stok tusuk sate di layar
    setIsPaying(false);
    setAmountPaid(0);
  };

  const [isCartOpen, setIsCartOpen] = useState(false);

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-accent w-10 h-10" /></div>;

  const packages = products.filter(p => p.category === 'package');
  const addons = products.filter(p => p.category === 'addon');

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-3 gap-8 relative items-start">
      <div className="flex-grow space-y-8 pb-32 lg:pb-12 pr-0 lg:pr-4 lg:col-span-2">
        <div>
          <header className="mb-10 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-display font-bold text-white mb-1 tracking-tight">{t('newSale')}</h1>
              <p className="text-gray-500 font-mono text-[9px] md:text-[10px] uppercase tracking-[0.2em]">{t('terminal')} V4 // OPERATIONAL</p>
            </div>
            <div className="flex gap-2 p-1 bg-white/90 backdrop-blur-xl rounded-2xl border border-white w-full md:w-auto shadow-xl">
              <button 
                onClick={() => setOrderType('dine-in')}
                className={`px-4 md:px-8 py-3 md:py-3.5 rounded-xl transition-all text-xs font-bold uppercase tracking-widest flex-1 ${orderType === 'dine-in' ? 'bg-brand-accent text-black shadow-lg shadow-brand-accent/20' : 'text-slate-600 hover:text-black hover:bg-slate-100'}`}
              >
                {t('dineIn')}
              </button>
              <button 
                onClick={() => setOrderType('takeaway')}
                className={`px-4 md:px-8 py-3 md:py-3.5 rounded-xl transition-all text-xs font-bold uppercase tracking-widest flex-1 ${orderType === 'takeaway' ? 'bg-brand-accent text-black shadow-lg shadow-brand-accent/20' : 'text-slate-600 hover:text-black hover:bg-slate-100'}`}
              >
                {t('takeaway')}
              </button>
            </div>
          </header>

          <section className="mb-12">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg md:text-xl font-display font-bold text-white tracking-tight uppercase">Package Selection</h2>
              <span className="text-[9px] bg-white/5 px-2 py-1 rounded font-mono text-emerald-500 uppercase">Online</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {packages.map((p, idx) => {
                const stock = getEffectiveStock(p);
                return (
                  <button 
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={stock <= 0}
                    className={cn(
                      "group bg-white/10 backdrop-blur-xl p-5 rounded-3xl border border-white/20 hover:bg-white/20 hover:border-brand-accent/50 transition-all text-left relative overflow-hidden disabled:opacity-30 active:scale-[0.98] shadow-[0_8px_32px_rgba(0,0,0,0.3)]",
                      cart.some(i => i.productId === p.id) && "ring-2 ring-brand-accent/80 bg-white/20 shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                    )}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[10px] text-brand-accent font-bold font-mono">ID_{idx + 1}</span>
                      <span className="text-[9px] bg-white/5 px-1.5 py-0.5 rounded font-mono text-slate-400">UNIT</span>
                    </div>
                    <div className="flex flex-col mb-4">
                      <span className="font-semibold text-white text-base md:text-lg leading-tight mb-1">{p.name.split(' (')[0]}</span>
                      <span className="text-xs text-brand-accent font-mono font-bold">Rp {p.price.toLocaleString()}</span>
                    </div>
                    <div className={`text-[9px] font-bold uppercase tracking-wider ${stock > 10 ? 'text-slate-500' : 'text-red-500'}`}>
                      {t('stock')}: {stock}
                    </div>
                    <div className="absolute top-0 right-0 w-16 h-16 bg-brand-accent/5 -mr-8 -mt-8 rounded-full blur-2xl group-hover:bg-brand-accent/20 transition-all" />
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-600 mb-6 flex items-center gap-4">
              <div className="h-px w-8 bg-brand-accent/30" />
              Extras & Add-ons
              <div className="h-px flex-grow bg-white/5" />
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {addons.map(p => {
                const stock = getEffectiveStock(p);
                return (
                  <button 
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={stock <= 0}
                    className="bg-white/10 backdrop-blur-xl p-4 rounded-2xl border border-white/20 hover:bg-white/20 hover:border-brand-accent/50 transition-all text-left disabled:opacity-50 flex flex-col justify-between items-start group min-h-[110px] active:scale-[0.97] shadow-[0_8px_32px_rgba(0,0,0,0.3)]"
                  >
                    <div className="flex flex-col w-full">
                      <span className="font-medium text-white text-xs md:text-sm line-clamp-2 leading-snug">{p.name}</span>
                      <span className="text-xs text-brand-accent font-mono mt-1.5 font-bold">Rp {p.price.toLocaleString()}</span>
                    </div>
                    <div className="w-full flex justify-between items-end mt-3">
                       <span className="text-[8px] text-slate-500 uppercase tracking-widest font-bold">AVAIL {stock}</span>
                       <div className="w-7 h-7 bg-white/5 rounded-lg flex items-center justify-center text-sm group-hover:bg-brand-accent group-hover:text-black transition-all border border-white/5">
                        <Plus className="w-4 h-4" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Floating Cart Button for Mobile */}
      <div className="lg:hidden fixed bottom-6 right-6 z-40">
        <button 
          onClick={() => setIsCartOpen(true)}
          className="relative bg-brand-accent text-black p-5 rounded-full shadow-2xl shadow-brand-accent/30 active:scale-90 transition-transform group"
        >
          <ShoppingCart className="w-7 h-7" />
          {cart.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-black text-brand-accent text-[10px] font-bold w-6 h-6 rounded-full flex items-center justify-center border-2 border-brand-accent">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </button>
      </div>

      {/* Active Session Content (Cart) */}
      <aside className={cn(
        "fixed inset-0 lg:sticky lg:top-4 z-50 flex flex-col transition-all duration-300 transform lg:h-[calc(100vh-8rem)]",
        isCartOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
        "bg-black/60 lg:bg-transparent backdrop-blur-xl p-4 lg:p-0"
      )}>
        {/* Mobile Header for Sidebar */}
        <div className="lg:hidden p-5 mb-4 flex justify-between items-center border border-white/20 bg-white/10 rounded-[2rem] backdrop-blur-md shrink-0 shadow-xl">
          <h2 className="text-white font-display font-bold text-xl uppercase tracking-tighter">Current Order</h2>
          <button onClick={() => setIsCartOpen(false)} className="p-2 bg-white/5 rounded-full text-white/70 hover:text-white border border-white/10">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-grow lg:flex-grow-0 lg:h-full flex flex-col pb-4 lg:pb-0">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-[2.5rem] lg:rounded-[3rem] flex flex-col h-full shadow-[0_16px_40px_0_rgba(255,255,255,0.05)] text-white overflow-hidden relative">
            <div className="p-6 border-b border-white/20 flex items-center justify-between shrink-0 bg-black/20">
              <div className="flex items-center gap-3">
                <h2 className="font-display font-bold text-xl uppercase tracking-tight text-white">Active Session</h2>
              </div>
              <span className="bg-brand-accent text-black px-2 py-0.5 text-[10px] rounded font-mono uppercase font-bold shadow-sm">TERMINAL_01</span>
            </div>

            <div className="flex-grow overflow-y-auto scroll-smooth [-webkit-overflow-scrolling:touch] p-6 space-y-4 custom-scrollbar overscroll-contain">
              <AnimatePresence>
                {cart.map((item, idx) => (
                  <motion.div 
                    key={`${item.productId}-${item.type}-${idx}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="flex items-center justify-between gap-4 py-4 border-b border-white/10 last:border-0"
                  >
                    <div className="flex flex-col flex-grow min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                         <span className="text-sm font-bold text-white leading-tight">{item.name.split(' (')[0]}</span>
                         <span className={cn(
                           "text-[7px] px-1.5 py-0.5 rounded uppercase font-black tracking-tighter shrink-0",
                           item.type === 'dine-in' ? "bg-emerald-500/20 text-emerald-400" : "bg-blue-500/20 text-blue-400"
                         )}>
                           {item.type === 'dine-in' ? 'DINE' : 'TAKE'}
                         </span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono font-bold tracking-tight">Rp {item.price.toLocaleString()} x {item.quantity}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center bg-white/5 rounded-lg overflow-hidden border border-white/10">
                        <button onClick={() => removeFromCart(item.productId, item.type)} className="p-2 hover:bg-white/10 text-gray-300 transition-colors">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-[11px] font-bold text-white">{item.quantity}</span>
                        <button 
                          onClick={() => {
                            const prod = products.find(p => p.id === item.productId);
                            if (prod) {
                              const effectiveStock = getEffectiveStock(prod);
                              if (item.quantity >= effectiveStock) return;
                              const prevType = orderType;
                              setOrderType(item.type);
                              addToCart(prod);
                              setOrderType(prevType);
                            }
                          }} 
                          className="p-2 hover:bg-white/10 text-gray-300 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button onClick={() => deleteFromCart(item.productId, item.type)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-500/20 text-red-400 transition-colors border border-transparent hover:border-red-500/30">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {cart.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full py-20 text-gray-400">
                  <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6 border border-white/10">
                    <ShoppingCart className="w-10 h-10 opacity-30 text-white" />
                  </div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-gray-400 font-bold">READY TO SERVE</p>
                </div>
              )}
            </div>

            {/* AI Strategy Advice */}
            {cart.length > 0 && (
              <div className="px-6 py-4 bg-brand-accent/5 border-t border-white/10 shrink-0">
                <div className="flex items-center gap-2 mb-2 text-[9px] font-black text-brand-accent uppercase tracking-[0.2em]">
                  <Wand2 className="w-3 h-3" />
                  Smart Recommendations
                </div>
                {!suggestions.length ? (
                  <button 
                    onClick={handleSuggest}
                    disabled={suggestLoading}
                    className="text-[9px] text-emerald-400 hover:text-emerald-300 font-bold uppercase tracking-tight flex items-center gap-1"
                  >
                    {suggestLoading ? (
                      <><Loader2 className="w-3 h-3 animate-spin" /> Analyzing Patterns...</>
                    ) : 'Optimize Order Value'}
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s, i) => (
                      <span key={i} className="text-[9px] bg-brand-accent/10 text-brand-accent px-2 py-0.5 rounded font-bold uppercase tracking-tighter whitespace-nowrap border border-brand-accent/20">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="p-6 border-t border-white/20 space-y-5 bg-black/40 shrink-0 backdrop-blur-xl">
              <div className="flex justify-between items-end">
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-gray-400">Grand Total</span>
                <span className="text-3xl font-display font-black tracking-tighter text-white">Rp {total.toLocaleString()}</span>
              </div>
              
              {isPaying ? (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="grid grid-cols-3 gap-2">
                    {(['cash', 'qris', 'transfer'] as const).map(method => (
                      <button
                        key={method}
                        onClick={() => setPaymentMethod(method)}
                        className={cn(
                          "py-3.5 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all shadow-sm",
                          paymentMethod === method 
                            ? "bg-brand-accent text-black border-brand-accent shadow-[0_0_15px_rgba(var(--brand-accent),0.3)]" 
                            : "bg-white/5 border-white/10 text-gray-400 hover:border-white/30 hover:bg-white/10"
                        )}
                      >
                        {method}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === 'cash' && (
                    <div className="space-y-2 group">
                      <div className="flex justify-between items-center">
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Amount Tendered</label>
                        <span className="text-[9px] font-mono font-bold text-gray-400">AUTO_CALC</span>
                      </div>
                      <div className="relative">
                        <input 
                          type="number"
                          value={amountPaid === 0 ? '' : amountPaid}
                          onFocus={e => e.target.select()}
                          onChange={(e) => setAmountPaid(e.target.value === '' ? 0 : Number(e.target.value))}
                          className="w-full bg-white/5 border border-white/20 rounded-2xl px-5 py-4 text-xl font-mono font-bold outline-none focus:border-brand-accent focus:ring-4 focus:ring-brand-accent/20 transition-all pl-12 text-white placeholder:text-gray-500"
                          placeholder="0"
                        />
                        <span className="absolute left-5 top-1/2 -translate-y-1/2 font-mono font-bold text-gray-400 text-lg">Rp</span>
                      </div>
                      {amountPaid > total && (
                        <div className="flex justify-between items-center px-3 py-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20 animate-in zoom-in-95">
                          <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Balance Return</span>
                          <span className="font-mono font-black text-emerald-400 text-base leading-none">Rp {(amountPaid - total).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button 
                      onClick={() => setIsPaying(false)}
                      className="flex-1 bg-white/5 border border-white/10 text-gray-300 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button 
                      disabled={isSubmitting || (paymentMethod === 'cash' && amountPaid < total)}
                      onClick={handleSubmit}
                      className="flex-[2] bg-emerald-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-emerald-500/30 active:scale-95 transition-all disabled:opacity-40 hover:bg-emerald-400"
                    >
                      {isSubmitting ? 'SECURE_PROC' : 'COMMIT ORDER'}
                    </button>
                  </div>
                </div>
              ) : (
                <button 
                  disabled={isSubmitting || cart.length === 0}
                  onClick={() => setIsPaying(true)}
                  className="w-full bg-brand-accent text-black py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[11px] shadow-[0_0_20px_rgba(var(--brand-accent),0.4)] active:scale-95 transition-all disabled:opacity-30 disabled:border-white/10 flex items-center justify-center gap-3 hover:opacity-90"
                >
                  {isSubmitting ? 'Finalizing...' : (
                    <>
                      <Send className="w-4 h-4" />
                      Process Payment
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Success Notification */}
      <AnimatePresence>
        {showSuccess && (
          <motion.div 
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 50, x: '-50%' }}
            className="fixed bottom-8 left-1/2 bg-brand-accent text-black px-8 py-4 rounded-full shadow-2xl flex items-center gap-4 z-50"
          >
            <div className="bg-black/10 p-1 rounded-full"><CheckCircle2 className="w-6 h-6" /></div>
            <span className="font-bold font-serif italic text-lg text-black">Order Paid - View in Reports</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
