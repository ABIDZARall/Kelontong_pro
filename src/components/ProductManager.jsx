import React, { useState, useEffect } from 'react';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { 
  Trash2, Edit3, Plus, Save, X, Scan, Package, 
  TrendingUp, MousePointer2 
} from 'lucide-react';
import Scanner from './Scanner';

// Menerima props onNotify dari App.jsx untuk menampilkan pop-up elegan
export default function ProductManager({ onNotify }) {
  const [products, setProducts] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [formData, setFormData] = useState({ id: null, name: '', price: '', barcode: '', stock: 0 });

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    const data = await db.products.toArray();
    // Urutkan: yang baru ditambah atau baru diedit muncul paling atas
    setProducts(data.sort((a, b) => b.id - a.id));
  };

  // --- FITUR: TAMBAH STOK INSTAN (+1) ---
  const quickAddStock = async (product) => {
    const newStock = Number(product.stock) + 1;
    
    try {
      // 1. Update ke Supabase (Cloud)
      const { error } = await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', product.id);

      if (error) throw error;

      // 2. Update ke Dexie (Lokal HP)
      await db.products.update(product.id, { stock: newStock });
      
      // 3. Feedback: Getar + Pop up
      if (navigator.vibrate) navigator.vibrate(50);
      onNotify(`Stok ${product.name} bertambah jadi ${newStock}`);
      
      loadProducts();
    } catch (err) {
      onNotify("Gagal update stok: " + err.message, "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    // Validasi dasar
    if (!formData.barcode || !formData.name) {
      return onNotify("Lengkapi data barang!", "error");
    }

    const payload = { 
      name: formData.name, 
      price: Number(formData.price), 
      barcode: formData.barcode, 
      stock: Number(formData.stock) 
    };

    // Jika sedang Edit, sertakan ID aslinya
    if (formData.id) {
      payload.id = formData.id;
    }

    try {
      // 1. Simpan ke Supabase (Upsert: Tambah jika baru, Update jika ada ID)
      const { data, error } = await supabase
        .from('products')
        .upsert(payload)
        .select();

      if (error) throw error;

      if (data && data[0]) {
        // 2. Simpan ke database lokal agar sinkron
        await db.products.put(data[0]);
        
        onNotify(formData.id ? "Data diperbarui!" : "Barang baru berhasil terdaftar!");
        
        // Reset Form & Tutup Modal
        setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
        setIsEditing(false);
        loadProducts();
      }
    } catch (err) {
      onNotify("Gagal menyimpan: " + err.message, "error");
    }
  };

  const deleteProduct = async (id) => {
    if (confirm("Hapus produk ini dari sistem universal?")) {
      try {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;
        
        await db.products.delete(id);
        onNotify("Barang telah dihapus", "success");
        loadProducts();
      } catch (err) {
        onNotify("Gagal menghapus: " + err.message, "error");
      }
    }
  };

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-500">
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center px-2">
        <div>
          <h2 className="text-2xl font-black italic tracking-tight text-slate-900 dark:text-white">Stok Universal</h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_#22c55e]"></div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.15em]">Live Cloud Sync</p>
          </div>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: null, name: '', price: '', barcode: '', stock: 0 });
            setIsEditing(true);
          }} 
          className="bg-blue-600 hover:bg-blue-700 text-white p-2.5 px-6 rounded-2xl flex items-center gap-2 font-black shadow-xl shadow-blue-500/30 active:scale-95 transition-all"
        >
          <Plus className="w-5 h-5" /> TAMBAH
        </button>
      </div>

      {/* MODAL FORM EDIT / TAMBAH */}
      {isEditing && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[36px] border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
          <div className="flex justify-between items-center px-1">
            <h3 className="font-black text-xl italic text-blue-600">{formData.id ? 'Edit Barang' : 'Barang Baru'}</h3>
            <button onClick={() => setIsEditing(false)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-400"><X className="w-5 h-5"/></button>
          </div>

          {isScanning ? (
            <div className="rounded-[28px] overflow-hidden bg-black relative border-4 border-blue-600/20 shadow-inner">
              <Scanner onResult={async (res) => { 
                // FITUR PINTAR: Cek apakah barcode sudah ada di database
                const existing = await db.products.where('barcode').equals(res).first();
                if (existing) {
                  setFormData(existing); // Auto-fill form jika barang lama
                  onNotify("Barang ditemukan! Otomatis mengisi data.");
                  if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
                } else {
                  setFormData({...formData, barcode: res}); // Cuma isi barcode jika barang baru
                  onNotify("Barcode baru terdeteksi");
                  if (navigator.vibrate) navigator.vibrate(100);
                }
                setIsScanning(false); 
              }} />
              <button 
                onClick={() => setIsScanning(false)} 
                className="absolute bottom-6 left-6 right-6 py-4 bg-red-600/90 backdrop-blur-md text-white font-black rounded-2xl shadow-lg uppercase tracking-widest text-xs"
              >
                Batalkan Scan
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Kode Barcode</label>
                <div className="flex gap-2">
                  <input required placeholder="Scan atau ketik kode..." className="flex-1 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl outline-none focus:ring-4 ring-blue-500/10 font-mono font-bold" 
                    value={formData.barcode} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                  <button type="button" onClick={() => setIsScanning(true)} className="p-4 bg-blue-50 dark:bg-blue-900/30 text-blue-600 rounded-2xl active:bg-blue-600 active:text-white transition-all shadow-sm">
                    <Scan className="w-6 h-6" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Nama Barang</label>
                <input required placeholder="Masukkan nama barang..." className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl outline-none focus:ring-4 ring-blue-500/10 font-black" 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Harga Jual</label>
                  <input required type="number" placeholder="0" className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl outline-none font-black text-blue-600 text-lg" 
                    value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Total Stok</label>
                  <input required type="number" placeholder="0" className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl outline-none font-black text-green-600 text-lg" 
                    value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
                </div>
              </div>
              
              <button type="submit" className="w-full py-5 bg-slate-900 dark:bg-blue-600 text-white rounded-[24px] font-black shadow-2xl shadow-blue-500/20 mt-4 flex items-center justify-center gap-3 active:scale-[0.98] transition-all">
                <Save className="w-6 h-6" /> SIMPAN KE CLOUD
              </button>
            </form>
          )}
        </div>
      )}

      {/* LIST DAFTAR PRODUK */}
      <div className="grid gap-4 px-1">
        {products.length === 0 ? (
          <div className="text-center py-24 opacity-20 bg-white dark:bg-slate-900 rounded-[48px] border-4 border-dashed border-slate-100 dark:border-slate-800">
            <Package className="w-20 h-20 mx-auto mb-4 stroke-1" />
            <p className="font-black uppercase tracking-[0.3em] text-[10px]">Warehouse Empty</p>
          </div>
        ) : (
          products.map(p => (
            <div key={p.id} className="p-5 bg-white dark:bg-slate-900 rounded-[36px] flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="flex-1 pr-4">
                <h4 className="font-black text-xl leading-tight mb-1 tracking-tight text-slate-900 dark:text-white">{p.name}</h4>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[9px] font-mono font-bold bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-400 tracking-tighter">{p.barcode}</span>
                  <div className="flex items-center gap-1 text-green-600 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded-lg border border-green-100 dark:border-green-800/30">
                    <TrendingUp className="w-3 h-3" />
                    <span className="text-[10px] font-black uppercase tracking-tighter">Stok: {p.stock}</span>
                  </div>
                </div>
                <p className="text-blue-600 dark:text-blue-400 font-black text-2xl tracking-tighter leading-none">Rp {p.price.toLocaleString()}</p>
              </div>

              <div className="flex flex-col gap-2">
                {/* TOMBOL TAMBAH STOK CEPAT (+1) */}
                <button 
                  onClick={() => quickAddStock(p)}
                  className="p-4 bg-slate-900 dark:bg-blue-600 text-white rounded-2xl shadow-xl shadow-blue-500/10 active:scale-90 transition-all flex items-center justify-center font-black text-sm"
                >
                  +1
                </button>
                <div className="flex gap-1.5">
                  <button onClick={() => { setFormData(p); setIsEditing(true); }} className="p-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 active:scale-90 transition-all border border-slate-100 dark:border-slate-700">
                    <Edit3 className="w-5 h-5" />
                  </button>
                  <button onClick={() => deleteProduct(p.id)} className="p-3.5 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-500 hover:bg-red-500 hover:text-white active:scale-90 transition-all border border-red-100 dark:border-red-900/20">
                    <Trash2 className="w-5 h-5" />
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