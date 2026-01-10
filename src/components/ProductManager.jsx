import React, { useState, useEffect } from 'react';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { 
  Trash2, Edit3, Plus, Save, X, Scan, Package, 
  TrendingUp, MousePointer2 
} from 'lucide-react';
import Scanner from './Scanner';

export default function ProductManager() {
  const [products, setProducts] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [formData, setFormData] = useState({ id: null, name: '', price: '', barcode: '', stock: 0 });

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    const data = await db.products.toArray();
    setProducts(data.sort((a, b) => b.id - a.id));
  };

  // --- FITUR: TAMBAH STOK INSTAN (+1) ---
  const quickAddStock = async (product) => {
    const newStock = product.stock + 1;
    
    try {
      // 1. Update ke Supabase
      const { error } = await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', product.id);

      if (error) throw error;

      // 2. Update ke Dexie (Lokal)
      await db.products.update(product.id, { stock: newStock });
      
      // 3. Getar kecil sebagai feedback
      if (navigator.vibrate) navigator.vibrate(50);
      
      loadProducts();
    } catch (err) {
      alert("Gagal update stok: " + err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    const payload = { 
      name: formData.name, 
      price: Number(formData.price), 
      barcode: formData.barcode, 
      stock: Number(formData.stock) 
    };

    if (formData.id) {
      payload.id = formData.id;
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .upsert(payload)
        .select();

      if (error) throw error;

      if (data && data[0]) {
        await db.products.put(data[0]);
        setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
        setIsEditing(false);
        loadProducts();
      }
    } catch (err) {
      console.error("Error Detail:", err);
      alert("Gagal Sinkron: " + err.message);
    }
  };

  const deleteProduct = async (id) => {
    if (confirm("Hapus produk ini dari semua perangkat?")) {
      try {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;
        await db.products.delete(id);
        loadProducts();
      } catch (err) {
        alert("Gagal menghapus: " + err.message);
      }
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center px-2">
        <div>
          <h2 className="text-2xl font-black italic">Stok Universal</h2>
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Cloud Sync Active</p>
          </div>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
            setIsEditing(true);
          }} 
          className="bg-blue-600 text-white p-2 px-5 rounded-2xl flex items-center gap-2 font-bold shadow-lg shadow-blue-500/30 active:scale-95 transition-all"
        >
          <Plus className="w-5 h-5" /> Produk
        </button>
      </div>

      {/* FORM EDIT / TAMBAH */}
      {isEditing && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-black text-lg">{formData.id ? 'Edit Produk' : 'Produk Baru'}</h3>
            <button onClick={() => setIsEditing(false)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-400"><X className="w-4 h-4"/></button>
          </div>

          {isScanning ? (
            <div className="rounded-3xl overflow-hidden bg-black relative border-4 border-blue-600/20">
              {/* SCANNER DENGAN FITUR AUTO-DETECT */}
              <Scanner onResult={async (res) => { 
                const existing = await db.products.where('barcode').equals(res).first();
                if (existing) {
                  setFormData(existing); // Auto-fill jika barang sudah ada
                  if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
                } else {
                  setFormData({...formData, barcode: res}); // Isi barcode saja jika barang baru
                  if (navigator.vibrate) navigator.vibrate(100);
                }
                setIsScanning(false); 
              }} />
              <button 
                onClick={() => setIsScanning(false)} 
                className="absolute bottom-4 left-4 right-4 py-3 bg-red-600 text-white font-black rounded-xl shadow-lg"
              >
                BATAL SCAN
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Barcode</label>
                <div className="flex gap-2">
                  <input required placeholder="Scan barcode barang..." className="flex-1 p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 font-mono text-sm" 
                    value={formData.barcode} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                  <button type="button" onClick={() => setIsScanning(true)} className="p-4 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-2xl active:bg-blue-600 active:text-white transition-all">
                    <Scan className="w-6 h-6" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Nama Barang</label>
                <input required placeholder="Masukkan nama barang..." className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 font-bold" 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Harga Jual</label>
                  <input required type="number" className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none font-bold text-blue-600" 
                    value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Total Stok</label>
                  <input required type="number" className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none font-bold text-green-600" 
                    value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
                </div>
              </div>
              
              <button type="submit" className="w-full py-5 bg-blue-600 text-white rounded-[24px] font-black shadow-xl shadow-blue-500/30 mt-4 flex items-center justify-center gap-2 active:scale-95 transition-all">
                <Save className="w-5 h-5" /> SIMPAN KE SISTEM
              </button>
            </form>
          )}
        </div>
      )}

      {/* LIST DAFTAR PRODUK */}
      <div className="grid gap-3 px-1">
        {products.length === 0 ? (
          <div className="text-center py-20 opacity-20 bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-slate-200 dark:border-slate-800">
            <Package className="w-16 h-16 mx-auto mb-2 stroke-1" />
            <p className="font-bold uppercase tracking-widest text-xs">Gudang Kosong</p>
          </div>
        ) : (
          products.map(p => (
            <div key={p.id} className="p-5 bg-white dark:bg-slate-900 rounded-[32px] flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-3">
              <div className="flex-1 pr-4">
                <h4 className="font-black text-lg leading-tight mb-1">{p.name}</h4>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[9px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-slate-400">{p.barcode}</span>
                  <div className="flex items-center gap-1 text-blue-600">
                    <TrendingUp className="w-3 h-3" />
                    <span className="text-[10px] font-black uppercase tracking-tighter">Stok: {p.stock}</span>
                  </div>
                </div>
                <p className="text-blue-600 font-black text-xl tracking-tighter leading-none">Rp {p.price.toLocaleString()}</p>
              </div>

              <div className="flex flex-col gap-2">
                {/* TOMBOL TAMBAH STOK CEPAT */}
                <button 
                  onClick={() => quickAddStock(p)}
                  className="p-3 bg-green-500 text-white rounded-xl shadow-lg shadow-green-500/20 active:scale-90 transition-all flex items-center justify-center font-bold text-xs"
                >
                  +1
                </button>
                <div className="flex gap-1">
                  <button onClick={() => { setFormData(p); setIsEditing(true); }} className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-400 hover:text-blue-600 active:scale-90 transition-all border border-slate-100 dark:border-slate-700">
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button onClick={() => deleteProduct(p.id)} className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-500 hover:bg-red-500 hover:text-white active:scale-90 transition-all border border-red-100 dark:border-red-900/20">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}