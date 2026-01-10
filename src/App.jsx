import React, { useState, useEffect } from 'react';
import { 
  Scan, ShoppingCart, RefreshCw, Package, Trash2, 
  WifiOff, LayoutDashboard, CheckCircle2, X 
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

  // 1. Inisialisasi: Ambil data dari Cloud & Aktifkan Realtime
  useEffect(() => {
    const initData = async () => {
      // Ambil data awal dari Supabase
      const { data } = await supabase.from('products').select('*');
      if (data) await db.products.bulkPut(data);
    };

    if (onlineStatus) initData();

    // Langganan Perubahan Realtime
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

  // 2. Logika Scan Kasir
  const handleCashierScan = async (barcode) => {
    const product = await db.products.where('barcode').equals(barcode).first();
    if (product) {
      setCart(prev => {
        const exist = prev.find(item => item.id === product.id);
        if (exist) return prev.map(i => i.id === product.id ? {...i, qty: i.qty + 1} : i);
        return [...prev, { ...product, qty: 1 }];
      });
      setIsScanning(false);
    } else {
      alert("Produk tidak ditemukan!");
    }
  };

  const totalPrice = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  const handleCheckout = async () => {
    const transaction = {
      id: crypto.randomUUID(),
      total_price: totalPrice,
      created_at: new Date().toISOString(),
    };
    await db.pendingTransactions.add(transaction);
    setCart([]);
    alert("Transaksi Lokal Berhasil!");
    if (onlineStatus) {
      setIsSyncing(true);
      await supabase.from('transactions').insert(transaction);
      await db.pendingTransactions.delete(transaction.id);
      setIsSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-32">
      <header className="p-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-black">KELONTONG<span className="text-blue-600">PRO</span></h1>
          <span className="text-[10px] font-bold opacity-50 uppercase tracking-widest flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${onlineStatus ? 'bg-green-500' : 'bg-amber-500'}`}></div>
            {onlineStatus ? 'Universal Sync Active' : 'Offline Mode'}
          </span>
        </div>
        <button onClick={() => window.location.reload()} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-2xl">
          <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : 'opacity-50'}`} />
        </button>
      </header>

      <main className="p-4 max-w-md mx-auto">
        {isScanning && (
          <div className="fixed inset-0 z-50 bg-black p-6 flex flex-col justify-center">
            <Scanner onResult={handleCashierScan} />
            <button onClick={() => setIsScanning(false)} className="mt-6 py-4 bg-white/10 text-white rounded-2xl font-bold">Batal</button>
          </div>
        )}

        {view === 'kasir' ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic">Keranjang</h2>
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-red-500 text-sm font-bold">Reset</button>}
            </div>
            {cart.length === 0 ? (
              <div className="py-20 text-center opacity-20"><ShoppingCart className="w-16 h-16 mx-auto mb-2"/><p>Belum ada belanjaan</p></div>
            ) : (
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.id} className="p-4 bg-white dark:bg-slate-900 rounded-3xl flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <div><p className="font-bold">{item.name}</p><p className="text-xs opacity-50">Rp {item.price.toLocaleString()} x {item.qty}</p></div>
                    <p className="font-black text-blue-600">Rp {(item.price * item.qty).toLocaleString()}</p>
                  </div>
                ))}
                <div className="p-6 bg-blue-600 text-white rounded-[32px] shadow-xl">
                  <p className="text-[10px] uppercase font-bold opacity-70">Total Bayar</p>
                  <h2 className="text-3xl font-black mb-4">Rp {totalPrice.toLocaleString()}</h2>
                  <button onClick={handleCheckout} className="w-full py-4 bg-white text-blue-600 rounded-2xl font-black">Bayar Sekarang</button>
                </div>
              </div>
            )}
          </div>
        ) : <ProductManager />}
      </main>

      <nav className="fixed bottom-8 left-0 right-0 px-8 flex justify-center z-10">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full p-2 shadow-2xl flex items-center gap-2">
          <button onClick={() => setView('kasir')} className={`p-4 rounded-full ${view === 'kasir' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}><LayoutDashboard/></button>
          <button onClick={() => setIsScanning(true)} className="bg-slate-950 dark:bg-white text-white dark:text-black p-5 rounded-full shadow-lg"><Scan/></button>
          <button onClick={() => setView('stok')} className={`p-4 rounded-full ${view === 'stok' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}><Package/></button>
        </div>
      </nav>
    </div>
  );
}

export default App;