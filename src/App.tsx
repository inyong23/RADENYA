import { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Cashier } from './components/Cashier';
import { Inventory } from './components/Inventory';
import { Reports } from './components/Reports';
import { Admin } from './components/Admin';
import { Attendance } from './components/Attendance';
import { getUserProfile, getUserByUsername, seedInitialData, addAuditLog, createUserProfile } from './lib/db';
import { UserProfile } from './types';
import { LogIn, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LanguageProvider } from './contexts/LanguageContext';
import { Logo } from './components/Logo';

import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('cashier');
  
  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // Setup state
  const [newPassword, setNewPassword] = useState('');
  const [setupError, setSetupError] = useState('');
  const [isFirstInit, setIsFirstInit] = useState(false);
 // ✅ TAMBAHAN BARU — Init app
  useEffect(() => {
    const initApp = async () => {
      try {
        await seedInitialData();
        const savedUid = localStorage.getItem('radennya_logged_in_uid');
        if (savedUid) {
          const userProfile = await getUserProfile(savedUid);
          if (userProfile && userProfile.active) {
            setProfile(userProfile);
            setDefaultTab(userProfile.role);
          } else {
            localStorage.removeItem('radennya_logged_in_uid');
            setIsFirstInit(true);
          }
        } else {
          setIsFirstInit(true);
        }
      } catch (e) {
        console.error("Init error:", e);
      } finally {
        setLoading(false); // ← INI KUNCI UTAMANYA
      }
    };
    initApp();
  }, []);
  
 useEffect(() => {
    const syncOfflineOrders = async () => {
      const offlineQueue = JSON.parse(localStorage.getItem('offline_orders') || '[]');
      if (offlineQueue.length === 0) return;

      console.log(`🔄 Sinyal kembali! Menyinkronkan ${offlineQueue.length} transaksi...`);

      for (const order of offlineQueue) {
        try {
          // Sesuaikan URL ini dengan IP lokal / link localtunnel backend server.ts lu
          const response = await fetch('http://localhost:3000/api/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(order),
          });
          if (!response.ok) throw new Error('Server mampet');
        } catch (err) {
          console.error("Gagal sinkron, ditunda sampai jaringan stabil", err);
          return; 
        }
      }

      localStorage.removeItem('offline_orders');
      alert("🚀 Transaksi offline saat internet mati tadi sudah otomatis sinkron ke database!");
    };

    window.addEventListener('online', syncOfflineOrders);
    return () => window.removeEventListener('online', syncOfflineOrders);
  }, []);

  const setDefaultTab = (role?: string) => {
    if (!role) {
      setActiveTab('cashier');
      return;
    }
    const r = role.toLowerCase();
    if (r === 'cashier') setActiveTab('cashier');
    else if (r === 'logistic') setActiveTab('inventory');
    else if (r === 'manager') setActiveTab('reports');
    else if (r === 'owner') setActiveTab('cashier');
    else setActiveTab('cashier'); // default fallback
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);

    try {
      if (!username || !password) {
        setLoginError('Username and password are required.');
        return;
      }

      const userProfile = await getUserByUsername(username);
      if (!userProfile) {
        setLoginError('Invalid credentials.');
        return;
      }

      if (!userProfile.active) {
        setLoginError('Account is disabled. Contact Owner.');
        return;
      }

      if (userProfile.password !== password) {
        setLoginError('Invalid credentials.');
        return;
      }

      // Login success
      localStorage.setItem('radennya_logged_in_uid', userProfile.uid);
      addAuditLog(userProfile.username, 'LOGIN', 'User logged into the terminal');
      setProfile(userProfile);
      setDefaultTab(userProfile.role);
    } catch (e) {
      console.error("Login Error:", e);
      setLoginError('System error during login.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    if (profile) addAuditLog(profile.username, 'LOGOUT', 'User logged out');
    localStorage.removeItem('radennya_logged_in_uid');
    setProfile(null);
    setUsername('');
    setPassword('');
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    if (!profile) return;
    if (newPassword.length < 6) {
      setSetupError('Password must be at least 6 characters.');
      return;
    }
    
    try {
      setLoading(true);
      const updatedProfile = { ...profile, password: newPassword };
      await createUserProfile(updatedProfile, profile.username);
      setProfile(updatedProfile);
    } catch (e) {
      console.error("Setup error:", e);
      setSetupError('Failed to save password.');
    } finally {
      setLoading(false);
    }
  };

  //if (loading && !profile) {
   // return (
     // <div className="flex items-center justify-center min-h-screen bg-brand-bg">
       // <div className="flex flex-col items-center gap-4">
         // <Loader2 className="w-12 h-12 text-brand-accent animate-spin" />
          //<p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest">
            //Loading System Modules...
          //</p>
        //</div>
      //</div>
    //);
  //}
 // ✅ TAMBAHAN BARU — Loading screen saat init
  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-brand-bg">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-brand-accent animate-spin" />
          <p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest">
            Initializing System...
          </p>
        </div>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-brand-bg p-4 selection:bg-brand-accent/30">
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-brand-card rounded-[40px] border border-white/5 shadow-2xl p-10"
        >
          <div className="w-20 h-20 bg-brand-accent/10 border border-brand-accent/20 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-brand-accent/5 overflow-hidden">
            <Logo className="w-16 h-16" />
          </div>
          <div className="text-center mb-8">
            <h1 className="text-4xl font-display font-bold text-white mb-2 tracking-tight uppercase">Radennya</h1>
            <p className="text-slate-500 font-sans text-xs">Secure Terminal Login</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-xs p-3 rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {loginError}
              </div>
            )}
            
            {isFirstInit && (
              <div className="bg-brand-accent/10 border border-brand-accent/20 p-4 rounded-xl mb-4">
                <p className="text-brand-accent text-xs font-mono mb-2"><span className="font-bold">SYSTEM INFO:</span> First-time initialization is active.</p>
                <p className="text-slate-400 text-[10px] font-mono">Default credentials:<br/>Username: <strong className="text-white">owner</strong><br/>Password: <strong className="text-white">owner123</strong></p>
              </div>
            )}
            
            <div>
              <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-2 ml-2">Username</label>
              <input 
                type="text" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-brand-bg border border-white/10 rounded-2xl px-5 py-4 text-white text-sm outline-none focus:border-brand-accent transition-colors"
                placeholder="Enter username..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-2 ml-2">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-brand-bg border border-white/10 rounded-2xl px-5 py-4 text-white text-sm outline-none focus:border-brand-accent transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={false}
              className="w-full py-5 mt-4 bg-brand-accent hover:bg-emerald-400 disabled:opacity-50 text-black rounded-2xl font-bold uppercase tracking-[0.2em] text-[10px] transition-all shadow-2xl shadow-brand-accent/20 active:scale-95 flex items-center justify-center gap-3"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Access Terminal
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  if (profile.username === 'owner' && profile.password === 'owner123') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-brand-bg p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-brand-card rounded-3xl border border-brand-accent/30 shadow-2xl p-8"
        >
          <div className="text-center mb-6">
            <AlertCircle className="w-12 h-12 text-brand-accent mx-auto mb-4" />
            <h1 className="text-2xl font-display font-bold text-white uppercase tracking-tight">Security Required</h1>
            <p className="text-slate-400 text-xs mt-2">You are using default owner credentials. Please set a secure password to continue.</p>
          </div>
          
          <form onSubmit={handleSetupSubmit} className="space-y-4">
            {setupError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-xs p-3 rounded-lg text-center">
                {setupError}
              </div>
            )}
            <div>
              <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-1">New Password</label>
              <input 
                type="password" 
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent"
                placeholder="At least 6 characters"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-2 bg-brand-accent text-black rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-emerald-400 disabled:opacity-50 transition-all"
            >
              {loading ? 'Securing...' : 'Save & Continue'}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <LanguageProvider>
      <Layout 
        user={profile} 
        onLogout={handleLogout} 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            <ErrorBoundary>
              {activeTab === 'cashier' && profile && <Cashier user={profile} />}
              {activeTab === 'inventory' && <Inventory user={profile} />}
              {activeTab === 'reports' && <Reports />}
              {activeTab === 'attendance' && <Attendance user={profile} />}
              {activeTab === 'admin' && <Admin user={profile} />}
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </Layout>
    </LanguageProvider>
  );
}
