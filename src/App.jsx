import React, { useState, useEffect } from 'react';
import { 
  Scan, ShoppingCart, RefreshCw, Package, Trash2, 
  WifiOff, LayoutDashboard, CheckCircle2, X, Plus, Minus, Search 
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { db } from './lib/db';
import Scanner from './components/Scanner';
import ProductManager from './components/ProductManager';

function App() {
  const [view, setView] = useState('kasir');
  const [cart, setCart] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [manualInput, setManualInput] = useState(''); // State untuk input barcode manual

  useEffect(() => {
    const initData = async () => {
      const { data } = await supabase.from('products').select('*');
      if (data) await db.products.bulkPut(data);
    };
    if (onlineStatus) initData();

    const channel = supabase
      .channel('universal-stock')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, async (payload) => {
        if (payload.eventType === 'DELETE') {
          await db.products.delete(payload.old.id);
        } else {
          await db.products.put(payload.new);
        }
      })
      .subscribe();

    const handleStatus = () => setOnlineStatus(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, [onlineStatus]);

  // Fungsi Inti Pencarian Produk (Digunakan oleh Scanner & Input Manual)
  const findAndAddProduct = async (barcode) => {
    const product = await db.products.where('barcode').equals(barcode).first();
    
    if (product) {
      if (product.stock <= 0) return alert("Stok barang ini habis!");

      setCart(prev => {
        const exist = prev.find(item => item.id === product.id);
        if (exist) {
          if (exist.qty < product.stock) {
            return prev.map(i => i.id === product.id ? {...i, qty: i.qty + 1} : i);
          } else {
            alert("Stok maksimal tercapai di keranjang");
            return prev;
          }
        }
        return [...prev, { ...product, qty: 1 }];
      });
      setManualInput(''); // Reset input setelah berhasil
      setIsScanning(false);
    } else {
      alert(`Produk dengan kode ${barcode} tidak terdaftar!`);
    }
  };

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.qty + delta;
        if (newQty >= 1 && newQty <= item.stock) return { ...item, qty: newQty };
        if (newQty > item.stock) alert(`Stok terbatas! Maksimal: ${item.stock}`);
      }
      return item;
    }));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setIsSyncing(true);
    
    try {
      // Kurangi stok di database
      for (const item of cart) {
        const newStock = item.stock - item.qty;
        await supabase.from('products').update({ stock: newStock }).eq('id', item.id);
        await db.products.update(item.id, { stock: newStock });
      }

      const transaction = {
        id: crypto.randomUUID(),
        total_price: totalPrice,
        created_at: new Date().toISOString(),
      };
      
      await db.pendingTransactions.add(transaction);
      if (onlineStatus) await supabase.from('transactions').insert(transaction);

      setCart([]);
      alert("Checkout Berhasil!");
    } catch (err) {
      alert("Gagal memproses pembayaran");
    } finally {
      setIsSyncing(false);
    }
  };

  const totalPrice = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-32">
      <header className="p-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-black italic tracking-tighter">KELONTONG<span className="text-blue-600">PRO</span></h1>
          <span className="text-[10px] font-bold opacity-50 uppercase tracking-widest flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${onlineStatus ? 'bg-green-500' : 'bg-amber-500'}`}></div>
            {onlineStatus ? 'Cloud Sync' : 'Offline'}
          </span>
        </div>
        <button onClick={() => window.location.reload()} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-2xl active:scale-90 transition-transform">
          <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin text-blue-600' : 'opacity-50'}`} />
        </button>
      </header>

      <main className="p-4 max-w-md mx-auto">
        {isScanning && (
          <div className="fixed inset-0 z-50 bg-black p-6 flex flex-col justify-center animate-in fade-in duration-300">
            <Scanner onResult={findAndAddProduct} />
            <button onClick={() => setIsScanning(false)} className="mt-6 py-4 bg-white/10 text-white rounded-2xl font-black uppercase tracking-widest">Tutup Kamera</button>
          </div>
        )}

        {view === 'kasir' ? (
          <div className="space-y-6">
            {/* FITUR BARU: INPUT BARCODE MANUAL */}
            <div className="flex gap-2 animate-in slide-in-from-top-4 duration-500">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Ketik barcode manual..."
                  className="w-full pl-11 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 ring-blue-500/20 font-medium"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && findAndAddProduct(manualInput)}
                />
              </div>
              <button 
                onClick={() => findAndAddProduct(manualInput)}
                className="bg-blue-600 text-white px-6 rounded-2xl font-bold shadow-lg shadow-blue-500/20 active:scale-95 transition-transform"
              >
                Cari
              </button>
            </div>

            <div className="flex justify-between items-center px-1">
              <h2 className="text-2xl font-black italic">Keranjang</h2>
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-red-500 text-xs font-black uppercase tracking-widest opacity-60">Hapus Semua</button>}
            </div>

            {cart.length === 0 ? (
              <div className="py-24 text-center opacity-20 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-[40px]">
                <ShoppingCart className="w-20 h-20 mx-auto mb-4 stroke-1"/>
                <p className="font-bold uppercase tracking-widest text-sm">Scan atau Input Barang</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.id} className="p-5 bg-white dark:bg-slate-900 rounded-[32px] shadow-sm border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1 pr-4">
                        <h3 className="font-black text-lg leading-tight">{item.name}</h3>
                        <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest">Sisa Stok: {item.stock}</p>
                      </div>
                      <button onClick={() => setCart(cart.filter(i => i.id !== item.id))} className="text-slate-300 hover:text-red-500 transition-colors"><X className="w-5 h-5"/></button>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-2xl p-1 border border-slate-100 dark:border-slate-700">
                        <button onClick={() => updateQty(item.id, -1)} className="p-2 bg-white dark:bg-slate-700 rounded-xl shadow-sm text-blue-600 active:scale-90 transition-all"><Minus className="w-4 h-4"/></button>
                        <span className="px-5 font-black text-lg min-w-[3rem] text-center">{item.qty}</span>
                        <button onClick={() => updateQty(item.id, 1)} className="p-2 bg-white dark:bg-slate-700 rounded-xl shadow-sm text-blue-600 active:scale-90 transition-all"><Plus className="w-4 h-4"/></button>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-xl tracking-tighter text-blue-600 leading-none">Rp {(item.price * item.qty).toLocaleString()}</p>
                        <p className="text-[10px] opacity-40 mt-1 italic">@ Rp {item.price.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="mt-8 p-8 bg-blue-600 text-white rounded-[40px] shadow-2xl shadow-blue-500/40 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16 blur-3xl"></div>
                  <p className="text-[10px] uppercase font-black tracking-widest opacity-60">Total Pesanan</p>
                  <h2 className="text-4xl font-black mt-1 mb-6 tracking-tighter">Rp {totalPrice.toLocaleString()}</h2>
                  <button 
                    onClick={handleCheckout} 
                    disabled={isSyncing}
                    className="w-full py-5 bg-white text-blue-600 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {isSyncing ? <RefreshCw className="animate-spin" /> : "KONFIRMASI BAYAR"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : <ProductManager />}
      </main>

      <nav className="fixed bottom-8 left-0 right-0 px-8 flex justify-center z-40">
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-full p-2 shadow-2xl flex items-center gap-2">
          <button onClick={() => setView('kasir')} className={`p-4 rounded-full transition-all ${view === 'kasir' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-400'}`}><LayoutDashboard className="w-6 h-6"/></button>
          <button onClick={() => setIsScanning(true)} className="bg-slate-950 dark:bg-white text-white dark:text-black p-5 rounded-full shadow-2xl active:scale-90 transition-all border-4 border-slate-50 dark:border-slate-950 group"><Scan className="w-8 h-8 group-hover:rotate-90 transition-transform duration-500"/></button>
          <button onClick={() => setView('stok')} className={`p-4 rounded-full transition-all ${view === 'stok' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-400'}`}><Package className="w-6 h-6"/></button>
        </div>
      </nav>
    </div>
  );
}

export default App;