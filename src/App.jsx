import React, { useState, useEffect } from 'react';
import { 
  Scan, ShoppingCart, RefreshCw, Package, Trash2, 
  WifiOff, LayoutDashboard, Plus, CheckCircle2, X 
} from 'lucide-react';

// Import Konfigurasi Lokal
import { supabase } from './lib/supabase';
import { db } from './lib/db';
import Scanner from './components/Scanner';
import ProductManager from './components/ProductManager';

function App() {
  // --- STATE UTAMA ---
  const [view, setView] = useState('kasir'); // 'kasir' atau 'stok'
  const [cart, setCart] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const [manualBarcode, setManualBarcode] = useState(''); // Untuk input manual jika barcode rusak

  // --- MONITOR KONEKSI ---
  useEffect(() => {
    const updateStatus = () => setOnlineStatus(navigator.onLine);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  // --- LOGIKA SINKRONISASI (OFFLINE KE CLOUD) ---
  const syncData = async () => {
    if (!onlineStatus) return alert("Gagal: Perangkat Anda sedang offline.");
    setIsSyncing(true);
    
    try {
      const pending = await db.pendingTransactions.toArray();
      if (pending.length === 0) {
        alert("Semua data sudah tersinkronisasi.");
        return;
      }

      for (const trx of pending) {
        const { error } = await supabase.from('transactions').insert({
          id: trx.id,
          total_price: trx.total_price,
          created_at: trx.created_at
        });
        if (!error) await db.pendingTransactions.delete(trx.id);
      }
      alert("Berhasil mengunggah " + pending.length + " transaksi ke Supabase.");
    } catch (err) {
      console.error("Sync Error:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  // --- LOGIKA KASIR ---
  const processBarcode = async (barcode) => {
    const product = await db.products.where('barcode').equals(barcode).first();
    if (product) {
      setCart(prev => {
        const exist = prev.find(item => item.id === product.id);
        if (exist) {
          return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
        }
        return [...prev, { ...product, qty: 1 }];
      });
      setManualBarcode('');
      setIsScanning(false);
    } else {
      alert("Barang dengan kode " + barcode + " belum terdaftar di stok!");
    }
  };

  const removeFromCart = (id) => {
    setCart(cart.filter(item => item.id !== id));
  };

  const totalPrice = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const transactionId = crypto.randomUUID();
    const newTransaction = {
      id: transactionId,
      total_price: totalPrice,
      items: cart,
      created_at: new Date().toISOString(),
    };

    try {
      await db.pendingTransactions.add(newTransaction);
      setCart([]);
      alert("Transaksi Disimpan!");
      if (onlineStatus) syncData(); // Auto-sync jika online
    } catch (err) {
      alert("Error menyimpan transaksi.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-36 transition-colors duration-500">
      
      {/* HEADER */}
      <header className="p-6 flex justify-between items-center bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tighter italic">
            KELONTONG<span className="text-blue-600">PRO</span>
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2 h-2 rounded-full ${onlineStatus ? 'bg-green-500 animate-pulse' : 'bg-amber-500'}`}></div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">
              {onlineStatus ? 'System Online' : 'Offline Mode'}
            </span>
          </div>
        </div>
        <button 
          onClick={syncData}
          disabled={isSyncing}
          className={`p-3 rounded-2xl transition-all active:scale-90 ${isSyncing ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-slate-100 dark:bg-slate-800 shadow-sm'}`}
        >
          <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin text-blue-600' : 'opacity-70'}`} />
        </button>
      </header>

      <main className="p-4 max-w-xl mx-auto">
        {/* MODAL SCANNER */}
        {isScanning && (
          <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm p-6 flex flex-col justify-center animate-in fade-in zoom-in duration-300">
            <div className="flex justify-between items-center mb-6 text-white px-2">
              <h3 className="font-bold">Pemindai Barcode/QR</h3>
              <button onClick={() => setIsScanning(false)} className="p-2 bg-white/10 rounded-full"><X /></button>
            </div>
            
            <Scanner onResult={processBarcode} />
            
            <div className="mt-8 space-y-4">
              <p className="text-white/40 text-center text-xs uppercase tracking-widest font-bold">Atau Masukkan Manual</p>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="Ketik angka barcode..."
                  className="flex-1 p-4 bg-white/10 rounded-2xl border border-white/20 text-white outline-none focus:border-blue-500 transition-all"
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                />
                <button 
                  onClick={() => processBarcode(manualBarcode)}
                  className="bg-blue-600 text-white px-6 rounded-2xl font-bold active:scale-95"
                >
                  Cek
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAMPILAN KASIR */}
        {view === 'kasir' ? (
          <div className="animate-in slide-in-from-right-4 duration-500">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-3xl font-black">Keranjang</h2>
              <button onClick={() => setCart([])} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="py-24 flex flex-col items-center opacity-20 text-slate-500">
                <ShoppingCart className="w-24 h-24 mb-4 stroke-[1.5]" />
                <p className="font-bold text-lg">Mulai Scan Belanjaan</p>
              </div>
            ) : (
              <div className="space-y-3 pb-40">
                {cart.map(item => (
                  <div key={item.id} className="p-5 bg-white dark:bg-slate-900 rounded-[32px] flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800 transition-all active:scale-[0.98]">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg leading-tight mb-1">{item.name}</h3>
                      <p className="text-sm font-medium opacity-50">Rp {item.price.toLocaleString()} x {item.qty}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <p className="font-black text-xl text-blue-600 tracking-tighter">Rp {(item.price * item.qty).toLocaleString()}</p>
                      <button onClick={() => removeFromCart(item.id)} className="p-2 text-red-500 bg-red-50 dark:bg-red-900/20 rounded-xl">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* TAMPILAN MANAJEMEN STOK */
          <div className="animate-in slide-in-from-left-4 duration-500">
            <ProductManager />
          </div>
        )}
      </main>

      {/* FOOTER TOTAL & NAVIGATION */}
      <div className="fixed bottom-0 left-0 right-0 z-30">
        {/* Total Price Bar (Hanya di Kasir) */}
        {view === 'kasir' && cart.length > 0 && (
          <div className="px-6 pb-4">
            <div className="max-w-md mx-auto p-6 bg-blue-600 text-white rounded-[32px] shadow-2xl shadow-blue-500/40 flex justify-between items-center mb-4">
              <div>
                <p className="text-[10px] uppercase font-black tracking-widest opacity-70">Total Bayar</p>
                <h2 className="text-3xl font-black tracking-tighter">Rp {totalPrice.toLocaleString()}</h2>
              </div>
              <button 
                onClick={handleCheckout}
                className="bg-white text-blue-600 px-8 py-4 rounded-2xl font-black shadow-lg active:scale-90 transition-transform flex items-center gap-2"
              >
                Bayar <CheckCircle2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM NAV TAB */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border-t border-slate-200 dark:border-slate-800 p-4 pb-8 flex justify-around items-center">
          <button 
            onClick={() => setView('kasir')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'kasir' ? 'text-blue-600 scale-110' : 'text-slate-400 opacity-50'}`}
          >
            <LayoutDashboard className="w-6 h-6" />
            <span className="text-[10px] font-black uppercase">Kasir</span>
          </button>

          {/* Floating Action Button untuk Scan */}
          <button 
            onClick={() => setIsScanning(true)}
            className="bg-slate-900 dark:bg-blue-600 text-white p-5 rounded-full shadow-2xl -translate-y-10 border-[6px] border-slate-50 dark:border-slate-950 active:scale-90 transition-all group"
          >
            <Scan className="w-8 h-8 group-hover:rotate-90 transition-transform duration-500" />
          </button>

          <button 
            onClick={() => setView('stok')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'stok' ? 'text-blue-600 scale-110' : 'text-slate-400 opacity-50'}`}
          >
            <Package className="w-6 h-6" />
            <span className="text-[10px] font-black uppercase">Stok</span>
          </button>
        </div>
      </div>

    </div>
  );
}

export default App;