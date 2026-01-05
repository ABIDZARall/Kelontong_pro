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

  useEffect(() => { loadProducts(); }, []);

  const loadProducts = async () => {
    const localData = await db.products.toArray();
    setProducts(localData);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const data = { ...formData, price: Number(formData.price), stock: Number(formData.stock) };
    
    if (data.id) {
      await db.products.update(data.id, data);
    } else {
      delete data.id;
      await db.products.add(data);
    }
    
    // Sync ke Supabase (opsional langsung atau via tombol sync)
    await supabase.from('products').upsert([data]);
    
    setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
    setIsEditing(false);
    loadProducts();
  };

  const deleteProduct = async (id) => {
    if (confirm('Hapus produk ini?')) {
      await db.products.delete(id);
      await supabase.from('products').delete().eq('id', id);
      loadProducts();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-black">Stok Barang</h2>
        <button onClick={() => setIsEditing(true)} className="bg-blue-600 text-white p-2 rounded-xl flex items-center gap-2 px-4">
          <Plus className="w-5 h-5" /> Tambah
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
                <input required placeholder="Barcode" className="flex-1 p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.barcode} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                <button type="button" onClick={() => setIsScanning(true)} className="p-4 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-2xl">
                  <Scan className="w-6 h-6" />
                </button>
              </div>
              <input required placeholder="Nama Barang" className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input required type="number" placeholder="Harga" className="p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                <input required type="number" placeholder="Stok" className="p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                  value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2">
                  <Save className="w-5 h-5" /> Simpan Produk
                </button>
                <button type="button" onClick={() => setIsEditing(false)} className="p-4 bg-slate-200 dark:bg-slate-700 rounded-2xl text-slate-600 dark:text-slate-300">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="grid gap-3">
        {products.map(p => (
          <div key={p.id} className="p-4 bg-white dark:bg-slate-900 rounded-3xl flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800">
            <div>
              <p className="font-bold">{p.name}</p>
              <p className="text-xs opacity-50 font-mono">{p.barcode} • Stok: {p.stock}</p>
              <p className="text-blue-600 font-bold mt-1">Rp {p.price.toLocaleString()}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setFormData(p); setIsEditing(true); }} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                <Edit3 className="w-5 h-5" />
              </button>
              <button onClick={() => deleteProduct(p.id)} className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-500">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}