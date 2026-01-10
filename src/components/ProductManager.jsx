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

  // Load data awal
  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    const data = await db.products.toArray();
    // Urutkan berdasarkan ID terbaru agar barang baru muncul di atas
    setProducts(data.sort((a, b) => b.id - a.id));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    // 1. Siapkan payload tanpa ID untuk barang baru
    const payload = { 
      name: formData.name, 
      price: Number(formData.price), 
      barcode: formData.barcode, 
      stock: Number(formData.stock) 
    };

    // 2. Jika sedang MENGEDIT, masukkan ID yang sudah ada ke payload
    if (formData.id) {
      payload.id = formData.id;
    }

    try {
      // 3. Simpan ke Supabase (Cloud)
      // .select() digunakan agar Supabase mengembalikan data yang baru disimpan (termasuk ID otomatisnya)
      const { data, error } = await supabase
        .from('products')
        .upsert(payload)
        .select();

      if (error) throw error;

      if (data && data[0]) {
        // 4. Simpan hasil kembalian dari server ke Database Lokal (Dexie)
        // Ini memastikan ID di HP dan di Cloud sinkron
        await db.products.put(data[0]);
        
        // Reset form
        setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
        setIsEditing(false);
        loadProducts();
        alert(formData.id ? "Produk diperbarui!" : "Produk baru berhasil ditambah!");
      }
    } catch (err) {
      console.error("Error Detail:", err);
      alert("Gagal Sinkron: " + err.message);
    }
  };

  const deleteProduct = async (id) => {
    if (confirm("Hapus produk ini dari semua perangkat?")) {
      try {
        // Hapus di Cloud
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;

        // Hapus di Lokal
        await db.products.delete(id);
        loadProducts();
      } catch (err) {
        alert("Gagal menghapus: " + err.message);
      }
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      {/* Header Halaman */}
      <div className="flex justify-between items-center px-2">
        <div>
          <h2 className="text-2xl font-black italic">Stok Universal</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Sinkronisasi Cloud Aktif</p>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
            setIsEditing(true);
          }} 
          className="bg-blue-600 text-white p-2 px-5 rounded-2xl flex items-center gap-2 font-bold shadow-lg shadow-blue-500/30 active:scale-95 transition-all"
        >
          <Plus className="w-5 h-5" /> Tambah
        </button>
      </div>

      {/* Form Input / Scanner Modal */}
      {isEditing && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-black text-lg">{formData.id ? 'Edit Produk' : 'Produk Baru'}</h3>
            <button onClick={() => setIsEditing(false)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-400"><X className="w-4 h-4"/></button>
          </div>

          {isScanning ? (
            <div className="rounded-3xl overflow-hidden bg-black relative border-4 border-blue-600/20">
              <Scanner onResult={(res) => { 
                setFormData({...formData, barcode: res}); 
                setIsScanning(false); 
                if (navigator.vibrate) navigator.vibrate(100); 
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
                  <input 
                    required 
                    placeholder="Scan atau ketik kode..." 
                    className="flex-1 p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 transition-all font-mono" 
                    value={formData.barcode} 
                    onChange={e => setFormData({...formData, barcode: e.target.value})} 
                  />
                  <button 
                    type="button" 
                    onClick={() => setIsScanning(true)} 
                    className="p-4 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-2xl active:bg-blue-600 active:text-white transition-all"
                  >
                    <Scan className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Nama Produk</label>
                <input 
                  required 
                  placeholder="Contoh: Mie Instan Goreng" 
                  className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})} 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Harga Jual</label>
                  <input 
                    required 
                    type="number" 
                    placeholder="0" 
                    className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 font-bold text-blue-600" 
                    value={formData.price} 
                    onChange={e => setFormData({...formData, price: e.target.value})} 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Stok</label>
                  <input 
                    required 
                    type="number" 
                    placeholder="0" 
                    className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 font-bold" 
                    value={formData.stock} 
                    onChange={e => setFormData({...formData, stock: e.target.value})} 
                  />
                </div>
              </div>

              <button 
                type="submit" 
                className="w-full py-5 bg-blue-600 text-white rounded-[24px] font-black shadow-xl shadow-blue-500/40 mt-4 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Save className="w-5 h-5" /> SIMPAN DATA
              </button>
            </form>
          )}
        </div>
      )}

      {/* Daftar Produk */}
      <div className="grid gap-3">
        {products.length === 0 ? (
          <div className="text-center py-20 opacity-20">
            <Package className="w-16 h-16 mx-auto mb-2 stroke-1" />
            <p className="font-bold">Belum ada stok terdaftar</p>
          </div>
        ) : (
          products.map(p => (
            <div 
              key={p.id} 
              className="p-5 bg-white dark:bg-slate-900 rounded-[32px] flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2"
            >
              <div className="flex-1">
                <h4 className="font-black text-lg leading-none mb-1">{p.name}</h4>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[9px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-slate-500">{p.barcode}</span>
                  <span className="text-[10px] font-bold text-blue-600">Stok: {p.stock}</span>
                </div>
                <p className="text-blue-600 font-black text-xl tracking-tighter">Rp {p.price.toLocaleString()}</p>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={() => { setFormData(p); setIsEditing(true); }} 
                  className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl text-slate-400 hover:text-blue-600 transition-colors"
                >
                  <Edit3 className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => deleteProduct(p.id)} 
                  className="p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-500 hover:bg-red-500 hover:text-white transition-all"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}