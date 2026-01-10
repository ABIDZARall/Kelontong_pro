import React, { useState, useEffect } from 'react';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { Trash2, Edit3, Plus, Save, X, Scan } from 'lucide-react';
import Scanner from './Scanner';

export default function ProductManager() {
  const [products, setProducts] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [formData, setFormData] = useState({ id: null, name: '', price: '', barcode: '', stock: 0 });

  useEffect(() => {
    loadProducts();
    // Refresh otomatis jika ada perubahan lokal (Dexie)
    const interval = setInterval(loadProducts, 2000);
    return () => clearInterval(interval);
  }, []);

  const loadProducts = async () => {
    const data = await db.products.toArray();
    setProducts(data);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = { 
      id: formData.id || crypto.randomUUID(), 
      name: formData.name, 
      price: Number(formData.price), 
      barcode: formData.barcode, 
      stock: Number(formData.stock) 
    };

    // 1. Simpan ke Supabase (Universal)
    const { error } = await supabase.from('products').upsert(payload);
    
    if (!error) {
      // 2. Simpan ke Lokal
      await db.products.put(payload);
      setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
      setIsEditing(false);
      loadProducts();
    } else {
      alert("Gagal Sinkron ke Cloud: " + error.message);
    }
  };

  const deleteProduct = async (id) => {
    if (confirm("Hapus produk ini dari semua perangkat?")) {
      await supabase.from('products').delete().eq('id', id);
      await db.products.delete(id);
      loadProducts();
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-black italic">Stok Universal</h2>
        <button onClick={() => setIsEditing(true)} className="bg-blue-600 text-white p-2 px-4 rounded-xl flex items-center gap-2 font-bold shadow-lg shadow-blue-500/30">
          <Plus className="w-5 h-5" /> Produk
        </button>
      </div>

      {isEditing && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          {isScanning ? (
            <div className="rounded-2xl overflow-hidden bg-black">
              <Scanner onResult={(res) => { setFormData({...formData, barcode: res}); setIsScanning(false); }} />
              <button onClick={() => setIsScanning(false)} className="w-full py-3 bg-red-600 text-white font-bold">Batal Scan</button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex gap-2">
                <input required placeholder="Barcode Produk" className="flex-1 p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.barcode} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                <button type="button" onClick={() => setIsScanning(true)} className="p-4 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-2xl"><Scan /></button>
              </div>
              <input required placeholder="Nama Barang" className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input required type="number" placeholder="Harga Jual" className="p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                <input required type="number" placeholder="Jumlah Stok" className="p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black shadow-lg">Simpan ke Sistem</button>
                <button type="button" onClick={() => setIsEditing(false)} className="p-4 bg-slate-200 dark:bg-slate-700 rounded-2xl"><X /></button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="grid gap-3">
        {products.length === 0 && <p className="text-center opacity-30 py-10">Belum ada stok terdaftar</p>}
        {products.map(p => (
          <div key={p.id} className="p-5 bg-white dark:bg-slate-900 rounded-3xl flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800">
            <div>
              <p className="font-bold text-lg leading-none mb-1">{p.name}</p>
              <p className="text-[10px] font-mono opacity-50 uppercase tracking-tighter">{p.barcode} • Stok: {p.stock}</p>
              <p className="text-blue-600 font-black mt-2">Rp {p.price.toLocaleString()}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setFormData(p); setIsEditing(true); }} className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-400"><Edit3 className="w-4 h-4" /></button>
              <button onClick={() => deleteProduct(p.id)} className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}