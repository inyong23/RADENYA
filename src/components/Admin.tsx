import React, { useState, useEffect } from 'react';
import { 
  getAllUsers, createUserProfile, deleteUser,
  getAuditLogs, createBackup, restoreBackup, wipeAllData
} from '../lib/db';
import { UserProfile, UserRole, AuditLog } from '../types';
import { Loader2, ShieldAlert, Users, Plus, Download, Upload, Activity, ShieldCheck, UserX, UserCheck, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AdminProps {
  user: UserProfile;
}

export const Admin: React.FC<AdminProps> = ({ user }) => {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  
  // User Form
  const [showUserForm, setShowUserForm] = useState(false);
  const [editUid, setEditUid] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<UserProfile>>({
    username: '',
    password: '',
    displayName: '',
    role: 'cashier',
    active: true
  });

  useEffect(() => {
    if (user.role === 'owner') {
      loadData();
    }
  }, [user.role]);

  const loadData = async () => {
    setLoading(true);
    const [u, l] = await Promise.all([getAllUsers(), getAuditLogs()]);
    setUsers(u);
    setLogs(l);
    setLoading(false);
  };

  const handleCreateOrUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.displayName || !formData.role) return;
    
    // For local system, if creating new user and password is not provided, set default
    const isNew = !editUid;
    if (isNew && !formData.password) formData.password = '123456';

    const newUser: UserProfile = {
      uid: editUid || `user_${Date.now()}`,
      username: formData.username,
      password: formData.password || undefined,
      displayName: formData.displayName,
      role: formData.role as UserRole,
      active: formData.active ?? true,
      email: formData.username + '@local.host',
      photoURL: `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.displayName)}&background=random`
    };

    await createUserProfile(newUser, user.username);
    setShowUserForm(false);
    setEditUid(null);
    setFormData({ username: '', password: '', displayName: '', role: 'cashier', active: true });
    loadData();
  };

  const handleEdit = (u: UserProfile) => {
    setEditUid(u.uid);
    setFormData({
      username: u.username,
      password: u.password,
      displayName: u.displayName,
      role: u.role,
      active: u.active
    });
    setShowUserForm(true);
  };

  const handleToggleActive = async (u: UserProfile) => {
    await createUserProfile({ ...u, active: !u.active }, user.username);
    loadData();
  };

  const handleDeleteUser = async (uid: string) => {
    if (!window.confirm('Delete this user permanently?')) return;
    await deleteUser(uid, user.username);
    loadData();
  };

  const handleBackup = async () => {
    const data = await createBackup();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `radennya-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm('WARNING: THIS WILL OVERWRITE CURRENT DATA. CONTINUE?')) return;
    
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      const success = await restoreBackup(content, user.username);
      if (success) {
        alert('System restored successfully. Please log in again.');
        window.location.reload();
      } else {
        alert('Failed to restore backup. Invalid format.');
      }
    };
    reader.readAsText(file);
  };

  const handleWipeAll = async () => {
    if (!window.confirm('CRITICAL: WIPE ALL TRANSACTIONS AND PRODUCTS? CONTINUE?')) return;
    await wipeAllData();
    alert('Wipe Complete');
    window.location.reload();
  };

  if (user.role !== 'owner') {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-center">
        <ShieldAlert className="w-16 h-16 text-red-500 mb-6" />
        <h2 className="text-2xl font-bold text-white uppercase">Access Denied</h2>
        <p className="text-slate-500">Owner privileges required to access this terminal.</p>
      </div>
    );
  }

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-accent w-10 h-10" /></div>;

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      <header className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-brand-accent/10 rounded-xl flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-brand-accent" />
            </div>
            <h1 className="text-4xl font-display font-bold text-white tracking-tight uppercase">Owner Panel</h1>
          </div>
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.3em] font-bold">System Configuration & Identity Auth</p>
        </div>
        <div className="flex gap-4">
          <button onClick={handleWipeAll} className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 hover:bg-red-500 hover:text-white text-red-500 px-4 py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest transition-all">
            <ShieldAlert className="w-4 h-4" /> Wipe
          </button>
          <button onClick={handleBackup} className="flex items-center gap-2 bg-brand-nav border border-white/10 hover:border-brand-accent text-white px-4 py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest transition-all">
            <Download className="w-4 h-4" /> Backup
          </button>
          <label className="flex items-center gap-2 bg-brand-nav border border-white/10 hover:border-brand-accent text-white px-4 py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest transition-all cursor-pointer">
            <Upload className="w-4 h-4" /> Restore
            <input type="file" accept=".json" className="hidden" onChange={handleRestore} />
          </label>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* User Management Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2 text-brand-accent">
              <Users className="w-4 h-4" />
              <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold">Personnel Roster</h3>
            </div>
            <button 
              onClick={() => { setEditUid(null); setFormData({ username:'', password:'', displayName:'', role:'cashier', active:true }); setShowUserForm(!showUserForm); }}
              className="bg-brand-accent hover:bg-emerald-400 text-black px-4 py-2 rounded-lg font-bold uppercase tracking-widest text-[9px] transition-all flex items-center gap-2"
            >
              <Plus className="w-3 h-3" /> Add Identity
            </button>
          </div>

          <AnimatePresence>
            {showUserForm && (
              <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:'auto' }} exit={{ opacity:0, height:0 }} className="overflow-hidden">
                <form onSubmit={handleCreateOrUpdateUser} className="bg-brand-nav border border-brand-accent/30 p-6 rounded-3xl mb-6 space-y-4">
                  <h4 className="text-white font-bold uppercase tracking-widest text-xs mb-4">{editUid ? 'Edit Identity' : 'Register New Identity'}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase tracking-widest mb-1">Username</label>
                      <input type="text" required value={formData.username} onChange={e=>setFormData({...formData, username: e.target.value})} className="w-full bg-brand-bg rounded-xl px-4 py-3 text-white outline-none border border-white/5 focus:border-brand-accent" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase tracking-widest mb-1">Password</label>
                      <input type="text" value={formData.password} onChange={e=>setFormData({...formData, password: e.target.value})} placeholder={editUid ? 'Leave empty to keep current' : 'Min 6 chars'} className="w-full bg-brand-bg rounded-xl px-4 py-3 text-white outline-none border border-white/5 focus:border-brand-accent" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase tracking-widest mb-1">Display Name</label>
                      <input type="text" required value={formData.displayName} onChange={e=>setFormData({...formData, displayName: e.target.value})} className="w-full bg-brand-bg rounded-xl px-4 py-3 text-white outline-none border border-white/5 focus:border-brand-accent" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase tracking-widest mb-1">Role Assignment</label>
                      <select value={formData.role} onChange={e=>setFormData({...formData, role: e.target.value as UserRole})} className="w-full bg-brand-bg rounded-xl px-4 py-3 text-white outline-none border border-white/5 focus:border-brand-accent">
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="logistic">Logistic</option>
                        <option value="cashier">Cashier</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end pt-2">
                    <button type="submit" className="bg-brand-accent text-black px-6 py-3 rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-emerald-400 transition-all">
                      Save Identity Configuration
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="bg-white/10 backdrop-blur-3xl rounded-[2rem] border border-white/20 overflow-hidden overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch] custom-scrollbar overscroll-contain shadow-[0_16px_40px_0_rgba(0,0,0,0.5)]">
            <table className="w-full text-left min-w-[600px]">
              <thead>
                <tr className="border-b border-white/10 bg-black/40">
                  <th className="p-4 text-[9px] font-bold text-slate-500 uppercase tracking-widest">User</th>
                  <th className="p-4 text-[9px] font-bold text-slate-500 uppercase tracking-widest">Role</th>
                  <th className="p-4 text-[9px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
                  <th className="p-4 text-[9px] font-bold text-slate-500 uppercase tracking-widest">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map(u => (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded border border-white/10 overflow-hidden shrink-0"><img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover"/></div>
                        <div>
                          <p className="text-white text-xs font-bold">{u.displayName}</p>
                          <p className="text-slate-500 text-[10px] font-mono">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4"><span className="text-[9px] font-mono font-bold uppercase tracking-widest text-brand-accent bg-brand-accent/10 px-2 py-1 rounded">{u.role}</span></td>
                    <td className="p-4">
                      {u.active ? 
                        <span className="text-[9px] uppercase tracking-widest text-emerald-400 flex flex-col items-start gap-1"><UserCheck className="w-3" /> Active</span> :
                        <span className="text-[9px] uppercase tracking-widest text-red-500 flex flex-col items-start gap-1"><UserX className="w-3" /> Disabled</span>
                      }
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button onClick={() => handleEdit(u)} className="text-slate-400 hover:text-white bg-white/5 px-3 py-1 rounded text-[9px] uppercase tracking-wider font-bold">Edit</button>
                        {u.uid !== user.uid && (
                          <>
                            <button onClick={() => handleToggleActive(u)} className="text-slate-400 hover:text-orange-400 bg-white/5 px-3 py-1 rounded text-[9px] uppercase tracking-wider font-bold">{u.active ? 'Disable' : 'Enable'}</button>
                            <button onClick={() => handleDeleteUser(u.uid)} className="text-red-400 hover:text-red-300 bg-red-500/10 px-3 py-1 rounded text-[9px] uppercase tracking-wider font-bold">Del</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Logs Section */}
        <div className="bg-white/10 backdrop-blur-3xl rounded-[2rem] border border-white/20 shadow-[0_16px_40px_0_rgba(0,0,0,0.5)] flex flex-col max-h-[800px]">
          <div className="p-6 border-b border-white/20 flex items-center justify-between bg-black/40 rounded-t-[2rem]">
            <div className="flex items-center gap-3">
              <Activity className="w-5 h-5 text-brand-accent drop-shadow-[0_0_8px_rgba(var(--brand-accent),0.5)]" />
              <h3 className="text-white font-bold tracking-widest uppercase text-xs font-mono drop-shadow-md">System Audit Log</h3>
            </div>
            <button onClick={loadData} className="text-slate-400 hover:text-white transition-colors bg-white/5 p-2 rounded-xl border border-white/10 hover:bg-white/10"><RefreshCcw className="w-4 h-4" /></button>
          </div>
          <div className="p-5 flex-1 overflow-y-auto scroll-smooth [-webkit-overflow-scrolling:touch] custom-scrollbar overscroll-contain space-y-4">
            {logs.map(log => (
              <div key={log.id} className="bg-white/5 backdrop-blur-xl border border-white/10 p-4 rounded-2xl hover:bg-white/10 transition-all shadow-[0_4px_16px_0_rgba(0,0,0,0.2)]">
                <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                  <span className="text-[10px] font-mono font-bold text-brand-accent uppercase tracking-widest px-2 py-1 bg-brand-accent/10 rounded">{log.action}</span>
                  <span className="text-[9px] font-mono text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-slate-200 text-xs mb-2 leading-relaxed">{log.details}</p>
                <p className="text-slate-500 text-[9px] font-mono uppercase tracking-wider flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> By: {log.username}
                </p>
              </div>
            ))}
            {logs.length === 0 && <p className="text-center text-slate-400 text-xs italic p-4 bg-black/20 rounded-2xl border border-white/5">No audit trails available.</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
