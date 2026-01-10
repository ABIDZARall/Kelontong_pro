import { useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';

export default function Scanner({ onResult }) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner('reader', {
      fps: 10,
      qrbox: { width: 300, height: 200 },
      rememberLastUsedCamera: true, // Mengingat kamera yang terakhir sukses
      aspectRatio: 1.0
    });

    scanner.render(
      (result) => {
        onResult(result);
        scanner.clear();
      },
      (error) => {
        // Ini sering dipicu saat mencari barcode, bisa diabaikan
      }
    );

    // Fungsi untuk menangani jika kamera ditolak
    const checkCamera = async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (err) {
        alert("Kamera tidak diizinkan atau tidak ditemukan. Pastikan Anda menggunakan HTTPS!");
      }
    };
    checkCamera();

    return () => {
      scanner.clear().catch(err => console.error("Gagal mematikan kamera", err));
    };
  }, [onResult]);

  return (
    <div className="w-full bg-black rounded-3xl overflow-hidden shadow-2xl">
      <div id="reader"></div>
      <style>{`
        #reader video { object-fit: cover !important; }
        #reader__dashboard_section_csr button {
          background-color: #2563eb !important;
          color: white !important;
          padding: 10px 20px !important;
          border-radius: 12px !important;
          margin-top: 10px !important;
        }
      `}</style>
    </div>
  );
}