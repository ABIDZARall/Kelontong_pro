import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Receipt, Calendar, TrendingUp, ChevronRight, 
  X, Hash, Package, Clock as ClockIcon, Info 
} from 'lucide-react';

export default function HistoryManager() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalIncome: 0, totalTrx: 0 });
  
  // STATE UNTUK DETAIL NOTA
  const [selectedTrx, setSelectedTrx] = useState(null);

  useEffect(() => {
    fetchHistory();

    const channel = supabase
      .channel('history-sync')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'transactions' }, () => {
        fetchHistory();
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  const fetchHistory = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      setHistory(data);
      const today = new Date().toLocaleDateString();
      const todayTrx = data.filter(t => new Date(t.created_at).toLocaleDateString() === today);
      const income = todayTrx.reduce((acc, curr) => acc + Number(curr.total_price), 0);
      setStats({ totalIncome: income, totalTrx: todayTrx.length });
    }
    setLoading(false);
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' • ' + 
           date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="space-y-6 pb-32 animate-in fade-in duration-500">
      
      {/* STATS CARD */}
      <div className="bg-slate-900 dark:bg-blue-600 p-8 rounded-[44px] text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-16 translate-x-16 blur-3xl"></div>
        <div className="relative z-10">
          <p className="text-[10px] uppercase font-black tracking-[0.2em] opacity-60 mb-1">Earnings Today</p>
          <h2 className="text-4xl font-black tracking-tighter mb-6">Rp {stats.totalIncome.toLocaleString()}</h2>
          <div className="flex gap-3">
            <div className="bg-white/10 backdrop-blur-md p-3 px-5 rounded-2xl flex items-center gap-2 border border-white/10">
              <Receipt className="w-4 h-4 text-blue-200" />
              <span className="text-xs font-black uppercase tracking-widest">{stats.totalTrx} Sales</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center px-2">
        <h2 className="text-2xl font-black italic tracking-tight">Recent Sales</h2>
        <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-400">
          <Calendar className="w-5 h-5" />
        </div>
      </div>

      {/* MODAL DETAIL NOTA */}
      {selectedTrx && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 sm:p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-10 duration-500">
            {/* Header Modal */}
            <div className="p-8 pb-4 flex justify-between items-start">
              <div>
                <h3 className="text-2xl font-black italic mb-1">Detail Nota</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                  <Hash className="w-3 h-3"/> {selectedTrx.id.slice(0, 8)} • {formatDate(selectedTrx.created_at)}
                </p>
              </div>
              <button onClick={() => setSelectedTrx(null)} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-500 active:scale-90 transition-all">
                <X className="w-5 h-5"/>
              </button>
            </div>

            {/* List Barang dalam Nota */}
            <div className="p-8 pt-4 space-y-4 max-h-[50vh] overflow-y-auto">
              {selectedTrx.items && selectedTrx.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-800/50">
                  <div className="flex-1">
                    <p className="font-black text-slate-800 dark:text-slate-100">{item.name}</p>
                    <p className="text-xs font-bold text-slate-400">@{item.price.toLocaleString()} x {item.qty}</p>
                  </div>
                  <p className="font-black text-blue-600">Rp {(item.price * item.qty).toLocaleString()}</p>
                </div>
              ))}
            </div>

            {/* Footer Modal (Total) */}
            <div className="p-8 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex justify-between items-center mb-6">
                <p className="font-bold text-slate-400 uppercase tracking-widest text-xs">Total Pembayaran</p>
                <p className="text-3xl font-black tracking-tighter text-blue-600">Rp {selectedTrx.total_price.toLocaleString()}</p>
              </div>
              <button 
                onClick={() => setSelectedTrx(null)}
                className="w-full py-5 bg-slate-900 dark:bg-blue-600 text-white rounded-2xl font-black shadow-xl active:scale-95 transition-all"
              >
                TUTUP DETAIL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAFTAR RIWAYAT UTAMA */}
      <div className="grid gap-3">
        {loading ? (
          <div className="py-20 text-center animate-pulse text-slate-400 font-black uppercase tracking-[0.2em] text-xs">Fetching Data...</div>
        ) : history.length === 0 ? (
          <div className="py-24 text-center opacity-20 border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-[44px]">
            <Receipt className="w-20 h-20 mx-auto mb-4 stroke-1" />
            <p className="font-black uppercase tracking-[0.2em] text-xs">No Transactions Yet</p>
          </div>
        ) : (
          history.map((trx) => (
            <div 
              key={trx.id} 
              onClick={() => setSelectedTrx(trx)}
              className="p-5 bg-white dark:bg-slate-900 rounded-[36px] flex justify-between items-center shadow-sm border border-slate-100 dark:border-slate-800 active:scale-[0.97] transition-all group cursor-pointer"
            >
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/20 rounded-[22px] flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
                  <TrendingUp className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="font-black text-xl tracking-tighter text-slate-900 dark:text-white leading-none mb-1.5">Rp {trx.total_price.toLocaleString()}</h4>
                  <div className="flex items-center gap-2">
                    <ClockIcon className="w-3 h-3 text-slate-400" />
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{formatDate(trx.created_at)}</p>
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl text-slate-300 group-hover:text-blue-600 transition-colors">
                <ChevronRight className="w-5 h-5" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}