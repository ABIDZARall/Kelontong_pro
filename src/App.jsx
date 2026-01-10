import React, { useState, useEffect } from 'react';
import { 
  Scan, ShoppingCart, RefreshCw, Package, Trash2, 
  WifiOff, LayoutDashboard, CheckCircle2, X, Plus, Minus, Search,
  AlertCircle, CheckCircle, Clock
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { db } from './lib/db';
import Scanner from './components/Scanner';
import ProductManager from './components/ProductManager';
import HistoryManager from './components/HistoryManager'; // Import Komponen Baru

function App() {
  const [view, setView] = useState('kasir'); // 'kasir', 'stok', 'riwayat'
  const [cart, setCart] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [manualInput, setManualInput] = useState('');
  
  // STATE UNTUK NOTIFIKASI (TOAST)
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // FUNGSI UNTUK MEMUNCULKAN NOTIFIKASI
  const showNotify = (message, type = 'success') => {
    setToast({ show: true, message, type });
    
    // Suara feedback (Opsional)
    if (type === 'success') {
      new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3').play().catch(() => {});
    }

    // Hilangkan notifikasi setelah 3 detik
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3000);
  };

  useEffect(() => {
    const initData = async () => {
      const { data, error } = await supabase.from('products').select('*');
      if (data) {
        await db.products.bulkPut(data);
      }
      if (error) showNotify("Gagal sinkron data cloud", "error");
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

  const findAndAddProduct = async (barcode) => {
    if (!barcode) return;
    const product = await db.products.where('barcode').equals(barcode).first();
    
    if (product) {
      if (product.stock <= 0) return showNotify("Stok barang habis!", "error");

      setCart(prev => {
        const exist = prev.find(item => item.id === product.id);
        if (exist) {
          if (exist.qty < product.stock) {
            showNotify(`Ditambah: ${product.name}`);
            return prev.map(i => i.id === product.id ? {...i, qty: i.qty + 1} : i);
          } else {
            showNotify("Batas stok tercapai", "error");
            return prev;
          }
        }
        showNotify(`Masuk keranjang: ${product.name}`);
        return [...prev, { ...product, qty: 1 }];
      });
      setManualInput('');
      setIsScanning(false);
      if (navigator.vibrate) navigator.vibrate(50);
    } else {
      showNotify(`Kode ${barcode} tidak terdaftar`, "error");
    }
  };

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.qty + delta;
        if (newQty >= 1 && newQty <= item.stock) return { ...item, qty: newQty };
        if (newQty > item.stock) showNotify("Stok tidak mencukupi", "error");
      }
      return item;
    }));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setIsSyncing(true);
    
    try {
      // 1. Potong stok terlebih dahulu
      for (const item of cart) {
        const newStock = item.stock - item.qty;
        await supabase.from('products').update({ stock: newStock }).eq('id', item.id);
        await db.products.update(item.id, { stock: newStock });
      }

      // 2. Buat data transaksi (simpan daftar item ke jsonb)
      const transaction = {
        id: crypto.randomUUID(),
        total_price: totalPrice,
        items: cart.map(i => ({ name: i.name, qty: i.qty, price: i.price })),
        created_at: new Date().toISOString(),
      };
      
      await db.pendingTransactions.add(transaction);
      if (onlineStatus) await supabase.from('transactions').insert(transaction);

      setCart([]);
      showNotify("Transaksi Berhasil & Stok Terupdate!");
    } catch (err) {
      showNotify("Gagal memproses transaksi", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  const totalPrice = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-36 transition-colors duration-500">
      
      {/* UI TOAST NOTIFICATION */}
      {toast.show && (
        <div className="fixed top-10 left-0 right-0 z-[100] flex justify-center px-6 pointer-events-none animate-in fade-in slide-in-from-top-10 duration-500">
          <div className={`
            flex items-center gap-3 px-6 py-4 rounded-[28px] shadow-2xl backdrop-blur-xl border
            ${toast.type === 'success' 
              ? 'bg-green-600/90 border-green-400 text-white' 
              : 'bg-red-600/90 border-red-400 text-white'}
          `}>
            {toast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <p className="font-black text-sm uppercase tracking-wider">{toast.message}</p>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="p-6 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-black italic tracking-tighter text-slate-900 dark:text-white">
            KELONTONG<span className="text-blue-600">PRO</span>
          </h1>
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${onlineStatus ? 'bg-green-500 animate-pulse' : 'bg-amber-500'}`}></div>
            <span className="text-[10px] font-bold opacity-50 uppercase tracking-widest">
              {onlineStatus ? 'Cloud Synchronized' : 'Offline Mode'}
            </span>
          </div>
        </div>
        <button onClick={() => window.location.reload()} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-2xl active:scale-90 transition-all shadow-sm">
          <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin text-blue-600' : 'opacity-40'}`} />
        </button>
      </header>

      <main className="p-4 max-w-md mx-auto">
        {/* MODAL SCANNER */}
        {isScanning && (
          <div className="fixed inset-0 z-50 bg-black p-6 flex flex-col justify-center animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-8 text-white px-2">
              <h3 className="font-bold tracking-widest uppercase text-xs opacity-60 italic">Scanner Ready</h3>
              <button onClick={() => setIsScanning(false)} className="p-2 bg-white/10 rounded-full"><X/></button>
            </div>
            <Scanner onResult={findAndAddProduct} />
            <button onClick={() => setIsScanning(false)} className="mt-8 py-4 bg-white/10 text-white rounded-2xl font-black uppercase tracking-[0.2em] text-xs">Close Camera</button>
          </div>
        )}

        {/* ROUTING TAMPILAN */}
        {view === 'kasir' && (
          <div className="space-y-6">
            <div className="flex gap-2 group">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Input barcode manual..."
                  className="w-full pl-11 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[20px] outline-none focus:ring-4 ring-blue-500/10 font-medium transition-all"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && findAndAddProduct(manualInput)}
                />
              </div>
              <button onClick={() => findAndAddProduct(manualInput)} className="bg-slate-900 dark:bg-blue-600 text-white px-6 rounded-[20px] font-bold shadow-lg active:scale-95 transition-all">Find</button>
            </div>

            <div className="flex justify-between items-center px-1">
              <h2 className="text-2xl font-black italic">Keranjang</h2>
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-red-500 p-2"><Trash2 className="w-5 h-5 opacity-60" /></button>}
            </div>

            {cart.length === 0 ? (
              <div className="py-24 text-center opacity-20 border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-[40px]">
                <ShoppingCart className="w-20 h-20 mx-auto mb-4 stroke-1"/>
                <p className="font-black uppercase tracking-[0.2em] text-xs text-slate-500">Waiting for Scan...</p>
              </div>
            ) : (
              <div className="space-y-3 pb-24">
                {cart.map(item => (
                  <div key={item.id} className="p-5 bg-white dark:bg-slate-900 rounded-[32px] shadow-sm border border-slate-100 dark:border-slate-800 animate-in slide-in-from-bottom-4 duration-300">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1 pr-4">
                        <h3 className="font-black text-lg leading-tight">{item.name}</h3>
                        <p className="text-[10px] text-blue-600 font-black uppercase tracking-widest mt-1">Available: {item.stock}</p>
                      </div>
                      <button onClick={() => setCart(cart.filter(i => i.id !== item.id))} className="text-slate-300"><X className="w-5 h-5"/></button>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-[20px] p-1 border border-slate-100 dark:border-slate-700">
                        <button onClick={() => updateQty(item.id, -1)} className="p-2.5 bg-white dark:bg-slate-700 rounded-[14px] shadow-sm text-blue-600"><Minus className="w-4 h-4"/></button>
                        <span className="px-5 font-black text-xl min-w-[3.5rem] text-center">{item.qty}</span>
                        <button onClick={() => updateQty(item.id, 1)} className="p-2.5 bg-white dark:bg-slate-700 rounded-[14px] shadow-sm text-blue-600"><Plus className="w-4 h-4"/></button>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-2xl tracking-tighter text-blue-600 leading-none">Rp {(item.price * item.qty).toLocaleString()}</p>
                        <p className="text-[10px] font-bold opacity-30 mt-1">@{item.price.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))}
                
                <div className="mt-8 p-8 bg-slate-900 dark:bg-blue-600 text-white rounded-[44px] shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -translate-y-20 translate-x-20 blur-3xl"></div>
                  <p className="text-[10px] uppercase font-black tracking-[0.3em] opacity-50 mb-1">Grand Total</p>
                  <h2 className="text-4xl font-black mb-8 tracking-tighter">Rp {totalPrice.toLocaleString()}</h2>
                  <button onClick={handleCheckout} disabled={isSyncing} className="w-full py-5 bg-white text-slate-900 dark:text-blue-600 rounded-[24px] font-black text-lg shadow-xl active:scale-[0.97] transition-all flex items-center justify-center gap-2">
                    {isSyncing ? <RefreshCw className="animate-spin w-6 h-6" /> : "PROCESS ORDER"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'stok' && <ProductManager onNotify={showNotify} />}
        
        {view === 'riwayat' && <HistoryManager />}
      </main>

      {/* NAVIGATION BAR - 4 MENU UTAMA */}
      <nav className="fixed bottom-8 left-0 right-0 px-6 flex justify-center z-40">
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 rounded-[40px] p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.15)] flex items-center gap-1.5">
          
          <button onClick={() => setView('kasir')} className={`p-4 rounded-full transition-all duration-300 ${view === 'kasir' ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-lg' : 'text-slate-400'}`}>
            <LayoutDashboard className="w-6 h-6"/>
          </button>
          
          <button onClick={() => setView('stok')} className={`p-4 rounded-full transition-all duration-300 ${view === 'stok' ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-lg' : 'text-slate-400'}`}>
            <Package className="w-6 h-6"/>
          </button>

          <button onClick={() => setIsScanning(true)} className="bg-blue-600 dark:bg-white text-white dark:text-slate-900 p-5 rounded-full shadow-2xl active:scale-90 transition-all border-[6px] border-slate-50 dark:border-slate-950 group">
            <Scan className="w-8 h-8 group-hover:rotate-90 transition-transform duration-500"/>
          </button>
          
          <button onClick={() => setView('riwayat')} className={`p-4 rounded-full transition-all duration-300 ${view === 'riwayat' ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-lg' : 'text-slate-400'}`}>
            <Clock className="w-6 h-6"/>
          </button>
          
        </div>
      </nav>
    </div>
  );
}

export default App;