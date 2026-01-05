import Dexie from 'dexie';

export const db = new Dexie('KelontongDB');
db.version(2).stores({
  products: '++id, barcode, name, price, stock', // ID otomatis, indeks di barcode
  pendingTransactions: '++id, created_at'
});