import React, { useState, useEffect } from 'react';
import { getProducts, updateProduct, addProduct, deleteProduct } from '../lib/db';
import { Product } from '../types';
import { Package, Plus, Search, Edit3, Save, X, Loader2, TrendingUp, Trash2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { UserProfile } from '../types';

interface InventoryProps {
  user: UserProfile;
}

export const Inventory: React.FC<InventoryProps> = ({ user }) => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Product>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newProduct, setNewProduct] = useState<Omit<Product, 'id'>>({
    name: '',
    category: 'addon',
    price: 0,
    hpp: 0,
    stockLevel: 0,
    sateCount: 0,
    lontongCount: 0,
    sambalCount: 0,
    unit: ''
  });

  const canEdit = user.role === 'owner' || user.role === 'manager' || user.role === 'logistic';
  const canDelete = user.role === 'owner' || user.role === 'manager';

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    const data = await getProducts();
    setProducts(data);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newProduct.name) return;
    await addProduct(newProduct, user.username);
    setIsAdding(false);
    setNewProduct({ name: '', category: 'addon', price: 0, hpp: 0, stockLevel: 0, sateCount: 0, lontongCount: 0, sambalCount: 0, unit: '' });
    fetchProducts();
  };

  const startEdit = (p: Product) => {
    if (!canEdit) return;
    setEditingId(p.id);
    setEditValues(p);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const handleSave = async (id: string) => {
    await updateProduct(id, editValues, user.username);
    setEditingId(null);
    fetchProducts();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this asset?')) return;
    await deleteProduct(id, user.username);
    fetchProducts();
  };

  const getEffectiveStock = (product: Product) => {
    if (product.category !== 'package') return product.stockLevel;
    
    // Find master stocks
    const masterSate = products.find(p => p.name.includes('Sate (Master Supply)'))?.stockLevel || 0;
    const masterLontong = products.find(p => p.name.includes('Lontong Stock'))?.stockLevel || 0;
    const masterSambal = products.find(p => p.name.includes('Sambal Stock'))?.stockLevel || 0;
    
    let possible = Infinity;
    
    // Fallback to legacy itemCount logic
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

  // Safe number paring that allows empty string for typing but falls back to 0
  const parseNum = (val: string) => val === '' ? 0 : Number(val);

  const filtered = products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  // Find Master supplies
  const sateSupply = products.find(p => p.name.includes('Sate (Master Supply)'));
  const lontongSupply = products.find(p => p.name.includes('Lontong Stock'));
  const sambalSupply = products.find(p => p.name.includes('Sambal Stock'));

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-accent w-10 h-10" /></div>;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-white mb-1 tracking-tight uppercase">Asset Terminal</h1>
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.2em]">{t('inventory')} Matrix v4.0 // LOGIC CONTROLLER</p>
        </div>
        <div className="relative flex gap-3">
          {canEdit && (
            <button 
              onClick={() => setIsAdding(true)}
              className="bg-brand-accent hover:bg-emerald-400 text-black p-2 rounded-xl transition-all shadow-lg shadow-brand-accent/20"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="FILTER CATALOG..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl py-2 pl-12 pr-6 text-white text-[10px] font-mono w-full md:w-64 outline-none focus:border-brand-accent/50 transition-all uppercase tracking-widest"
            />
          </div>
        </div>
      </header>

      {isAdding && (
        <div className="bg-white/[0.05] backdrop-blur-2xl border border-white/10 p-8 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] animate-in fade-in slide-in-from-top-4">
           <div className="flex justify-between items-center mb-6">
              <h3 className="text-white font-display font-bold uppercase tracking-tight">New Asset Entry</h3>
              <button onClick={() => setIsAdding(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
           </div>
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-6">
              <div className="col-span-2 space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Name</label>
                <input 
                  value={newProduct.name}
                  onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent"
                  placeholder="EX: Raden Special..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Category</label>
                <select 
                  value={newProduct.category}
                  onChange={e => setNewProduct({...newProduct, category: e.target.value as any})}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent appearance-none"
                >
                  <option value="package">Package</option>
                  <option value="addon">Addon/Master</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Price (Rp)</label>
                <input 
                  type="number"
                  value={newProduct.price === 0 ? '' : newProduct.price}
                  onFocus={e => e.target.select()}
                  onChange={e => setNewProduct({...newProduct, price: parseNum(e.target.value)})}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Unit Cost (HPP)</label>
                <input 
                  type="number"
                  value={newProduct.hpp === 0 ? '' : newProduct.hpp}
                  onFocus={e => e.target.select()}
                  onChange={e => setNewProduct({...newProduct, hpp: parseNum(e.target.value)})}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Initial Stock</label>
                <input 
                  type="number"
                  value={newProduct.stockLevel === 0 ? '' : newProduct.stockLevel}
                  onFocus={e => e.target.select()}
                  onChange={e => setNewProduct({...newProduct, stockLevel: parseNum(e.target.value)})}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent"
                />
              </div>
              
              {/* Dependencies if Package */}
              {newProduct.category === 'package' && (
                <>
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sate Required</label>
                    <input 
                      type="number"
                      value={newProduct.sateCount === 0 ? '' : newProduct.sateCount}
                      onFocus={e => e.target.select()}
                      onChange={e => setNewProduct({...newProduct, sateCount: parseNum(e.target.value)})}
                      className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent border-brand-accent/30"
                    />
                  </div>
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Lontong Required</label>
                    <input 
                      type="number"
                      value={newProduct.lontongCount === 0 ? '' : newProduct.lontongCount}
                      onFocus={e => e.target.select()}
                      onChange={e => setNewProduct({...newProduct, lontongCount: parseNum(e.target.value)})}
                      className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent border-brand-accent/30"
                    />
                  </div>
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sambal Required (ml)</label>
                    <input 
                      type="number"
                      value={newProduct.sambalCount === 0 ? '' : newProduct.sambalCount}
                      onFocus={e => e.target.select()}
                      onChange={e => setNewProduct({...newProduct, sambalCount: parseNum(e.target.value)})}
                      className="w-full bg-brand-bg border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-brand-accent border-brand-accent/30"
                    />
                  </div>
                </>
              )}
           </div>
           <button 
            onClick={handleCreate}
            className="mt-8 bg-brand-accent text-black font-bold uppercase py-3 px-8 rounded-xl text-[10px] tracking-widest hover:bg-emerald-400 transition-all"
           >
             Initialize Asset
           </button>
        </div>
      )}

      {/* Master Supplies Control Area */}
      {canEdit && (
        <div className="bg-white/10 backdrop-blur-3xl border border-white/20 p-8 rounded-[2rem] shadow-[0_16px_40px_0_rgba(0,0,0,0.6)] relative">
          <div className="flex items-center gap-3 text-brand-accent mb-8">
            <TrendingUp className="w-6 h-6" />
            <h3 className="font-display text-2xl uppercase tracking-tighter font-bold">Master Supply Depots</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { label: 'Sate Sticks', unit: 'pcs', supply: sateSupply, lowStock: 50 },
              { label: 'Lontong', unit: 'items', supply: lontongSupply, lowStock: 10 },
              { label: 'Sambal', unit: 'ml', supply: sambalSupply, lowStock: 500 }
            ].map(depot => {
              const isLow = depot.supply && depot.supply.stockLevel < depot.lowStock;
              return (
                <div key={depot.label} className={`bg-brand-bg/50 border ${isLow ? 'border-red-500/50' : 'border-white/10'} p-6 rounded-3xl relative overflow-hidden`}>
                  {isLow && (
                    <div className="absolute top-0 right-0 bg-red-500 text-white text-[8px] font-bold uppercase tracking-widest px-3 py-1 rounded-bl-xl z-20">
                      Critically Low
                    </div>
                  )}
                  <h4 className="text-white font-bold uppercase tracking-widest text-sm mb-4">{depot.label}</h4>
                  
                  {depot.supply ? (
                    <div className="flex items-center gap-2">
                       <input 
                        type="number"
                        className={`w-full bg-black/50 border ${isLow ? 'border-red-500/30 focus:border-red-500' : 'border-white/5 focus:border-brand-accent'} rounded-2xl px-6 py-4 text-white font-mono text-2xl outline-none transition-all`}
                        value={depot.supply.stockLevel === 0 ? '' : depot.supply.stockLevel}
                        onFocus={e => e.target.select()}
                        onChange={async (e) => {
                          const val = parseNum(e.target.value);
                          if (val < 0) return; // Prevent negative
                          await updateProduct(depot.supply!.id, { stockLevel: val }, user.username);
                          fetchProducts();
                        }}
                      />
                      <span className="text-slate-500 font-mono text-xs uppercase tracking-widest shrink-0">{depot.unit}</span>
                    </div>
                  ) : (
                    <div className="text-red-400 text-xs py-4">Depot not found! Please ensure initial seeding.</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Package Components Matrix Display */}
      <div className="bg-white/10 backdrop-blur-3xl p-8 rounded-[2rem] border border-white/20 relative overflow-hidden group shadow-[0_16px_40px_0_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3 text-slate-300 mb-6">
          <Package className="w-5 h-5" />
          <span className="font-bold uppercase tracking-widest text-sm text-white">Effective Package Assemblies</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {products.filter(p => p.category === 'package').map(pkg => (
            <div key={pkg.id} className="bg-white/5 border border-white/5 p-6 rounded-3xl flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 text-center break-words w-full truncate" title={pkg.name}>{pkg.name.split(' (')[0]}</span>
              <span className="text-3xl font-display font-bold text-white mb-1">
                {getEffectiveStock(pkg)}
              </span>
              <span className="text-[8px] text-slate-600 font-mono tracking-widest uppercase">Available</span>
              
              <div className="mt-3 w-full border-t border-white/5 pt-3 space-y-1">
                 {pkg.sateCount ? <div className="text-[8px] text-slate-500 uppercase font-mono flex justify-between"><span>Sate</span> <span>{pkg.sateCount}</span></div> : null}
                 {pkg.lontongCount ? <div className="text-[8px] text-slate-500 uppercase font-mono flex justify-between"><span>Lontong</span> <span>{pkg.lontongCount}</span></div> : null}
                 {pkg.sambalCount ? <div className="text-[8px] text-slate-500 uppercase font-mono flex justify-between"><span>Sambal</span> <span>{pkg.sambalCount} ml</span></div> : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white/[0.05] backdrop-blur-xl rounded-3xl border border-white/10 overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]">
        <div className="overflow-x-auto custom-scrollbar overscroll-contain table-container">
          <style>{`
            .table-container td { padding-top: 1rem; padding-bottom: 1rem; }
          `}</style>
          <table className="w-full text-left font-sans min-w-[800px]">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Definition</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Tag</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Value (Rp)</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Unit Cost</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Requirements</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-brand-accent">Available</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map(p => {
                const isEditing = editingId === p.id;
                // If package, the stock is derived and should not be edited inline
                const isMasterDepot = p.name.includes('Master Supply') || p.name.includes('Stock');
                // Lock stock field if derived package, to force usage of Master Supply or ingredient edits
                const isDerivedStock = p.category === 'package' && (p.sateCount || p.lontongCount || p.sambalCount);

                return (
                  <tr key={p.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      {isEditing ? (
                        <input 
                          value={editValues.name}
                          onChange={e => setEditValues({ ...editValues, name: e.target.value })}
                          className="bg-brand-nav border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-brand-accent/50 w-full min-w-[150px]"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                           <span className="text-white font-medium uppercase tracking-tight text-xs">{p.name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-white/5 text-slate-500 rounded text-[9px] font-mono uppercase tracking-widest group-hover:text-brand-accent transition-colors">
                        {p.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">
                      {isEditing ? (
                        <input 
                          type="number"
                          value={editValues.price === 0 ? '' : editValues.price}
                          onFocus={e => e.target.select()}
                          onChange={e => setEditValues({ ...editValues, price: parseNum(e.target.value) })}
                          className="bg-brand-nav border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white w-24 font-mono outline-none focus:border-brand-accent/50"
                        />
                      ) : (
                        p.price.toLocaleString()
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">
                      {isEditing ? (
                        <input 
                          type="number"
                          value={editValues.hpp === 0 ? '' : editValues.hpp}
                          onFocus={e => e.target.select()}
                          onChange={e => setEditValues({ ...editValues, hpp: parseNum(e.target.value) })}
                          className="bg-brand-nav border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white w-24 font-mono outline-none focus:border-brand-accent/50"
                        />
                      ) : (
                        <span className="text-slate-500">{p.hpp.toLocaleString()}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-[9px] uppercase tracking-widest text-slate-400 space-y-1">
                      {isEditing && p.category === 'package' ? (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2"><span className="w-10">Sate:</span>
                            <input type="number" 
                               value={editValues.sateCount === 0 ? '' : editValues.sateCount} 
                               onFocus={e => e.target.select()}
                               onChange={e => setEditValues({ ...editValues, sateCount: parseNum(e.target.value) })}
                               className="bg-brand-nav border border-white/10 rounded px-1.5 py-0.5 text-[10px] w-12 outline-none"/>
                          </label>
                          <label className="flex items-center gap-2"><span className="w-10">Ltg:</span>
                            <input type="number" 
                               value={editValues.lontongCount === 0 ? '' : editValues.lontongCount} 
                               onFocus={e => e.target.select()}
                               onChange={e => setEditValues({ ...editValues, lontongCount: parseNum(e.target.value) })}
                               className="bg-brand-nav border border-white/10 rounded px-1.5 py-0.5 text-[10px] w-12 outline-none"/>
                          </label>
                          <label className="flex items-center gap-2"><span className="w-10">Sbl:</span>
                            <input type="number" 
                               value={editValues.sambalCount === 0 ? '' : editValues.sambalCount} 
                               onFocus={e => e.target.select()}
                               onChange={e => setEditValues({ ...editValues, sambalCount: parseNum(e.target.value) })}
                               className="bg-brand-nav border border-white/10 rounded px-1.5 py-0.5 text-[10px] w-12 outline-none"/>
                          </label>
                        </div>
                      ) : (
                        <>
                          {p.sateCount || p.lontongCount || p.sambalCount ? (
                            <>
                              {p.sateCount ? <div>Sate: {p.sateCount}</div> : null}
                              {p.lontongCount ? <div>Lontong: {p.lontongCount}</div> : null}
                              {p.sambalCount ? <div>Sambal: {p.sambalCount} ml</div> : null}
                            </>
                          ) : <span className="text-slate-600">STATIC UNIT</span>}
                        </>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-bold">
                      {isEditing && !isDerivedStock && !isMasterDepot ? (
                        <input 
                          type="number"
                          value={editValues.stockLevel === 0 ? '' : editValues.stockLevel}
                          onFocus={e => e.target.select()}
                          onChange={e => setEditValues({ ...editValues, stockLevel: parseNum(e.target.value) })}
                          className="bg-brand-nav border border-brand-accent/50 rounded-lg px-3 py-1.5 text-xs text-brand-accent w-20 font-mono outline-none focus:border-brand-accent shadow-lg shadow-brand-accent/10"
                        />
                      ) : (
                        <span className={isDerivedStock ? "text-slate-400" : "text-brand-accent"}>
                          {getEffectiveStock(p)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {isEditing ? (
                        <div className="flex gap-2">
                          <button onClick={() => handleSave(p.id)} className="bg-brand-accent hover:bg-emerald-400 text-black px-3 py-1.5 rounded-lg transition-colors font-bold uppercase tracking-widest text-[9px] flex items-center gap-1 shadow-lg shadow-brand-accent/20"><Save className="w-3 h-3" /> Save</button>
                          <button onClick={cancelEdit} className="bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-lg transition-colors font-bold uppercase tracking-widest text-[9px] flex items-center gap-1"><X className="w-3 h-3" /> Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {canEdit && (
                            <button onClick={() => startEdit(p)} className="bg-white/5 hover:bg-brand-accent/20 px-3 py-1.5 rounded-lg text-slate-400 hover:text-brand-accent transition-all font-bold uppercase tracking-widest text-[9px] flex items-center gap-1 border border-transparent hover:border-brand-accent/30">
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                          )}
                          {canDelete && (
                            <button onClick={() => handleDelete(p.id)} className="bg-white/5 hover:bg-red-500/20 px-3 py-1.5 rounded-lg text-slate-400 hover:text-red-400 transition-all font-bold uppercase tracking-widest text-[9px] flex items-center gap-1 border border-transparent hover:border-red-500/30 ml-2">
                              <Trash2 className="w-3 h-3" /> Del
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
