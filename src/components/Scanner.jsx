import { useEffect } from 'react';
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from 'html5-qrcode';

export default function Scanner({ onResult }) {
  useEffect(() => {
    const config = {
      fps: 20,
      qrbox: (viewfinderWidth, viewfinderHeight) => {
        // Area scan dibuat lebih lebar untuk barcode yang panjang
        return {
          width: viewfinderWidth * 0.85,
          height: viewfinderHeight * 0.4 
        };
      },
      // DAFTAR FORMAT YANG DIDUKUNG
      formatsToSupport: [
        Html5QrcodeSupportedFormats.QR_CODE,
        Html5QrcodeSupportedFormats.EAN_13, // Standar Barcode Rokok/Snack
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
      ],
      aspectRatio: 1.0
    };

    const scanner = new Html5QrcodeScanner('reader', config, false);

    scanner.render(
      (result) => {
        onResult(result);
        // Jangan langsung clear jika ingin scan berkali-kali, 
        // tapi untuk kasir biasanya kita clear/stop dulu setelah dapat 1 barang
        scanner.clear();
      },
      (error) => { /* Abaikan error pencarian */ }
    );

    return () => {
      scanner.clear().catch(err => console.error("Scanner stop error", err));
    };
  }, [onResult]);

  return (
    <div className="w-full max-w-md mx-auto overflow-hidden rounded-3xl bg-black border-4 border-white/10 relative">
      <style>{`
        #reader video { object-fit: cover !important; border-radius: 20px; }
        #reader__dashboard { display: none !important; } /* Sembunyikan tombol bawaan library */
        #reader__status_span { display: none !important; }
      `}</style>
      <div id="reader" className="w-full"></div>
      
      {/* Overlay Garis Bidik agar user tahu posisi barcode */}
      <div className="absolute inset-0 border-[2px] border-blue-500/30 m-auto w-[85%] h-[40%] pointer-events-none rounded-lg shadow-[0_0_20px_rgba(59,130,246,0.5)]">
        <div className="absolute top-1/2 left-0 w-full h-[2px] bg-red-500 animate-pulse shadow-[0_0_10px_red]"></div>
      </div>
    </div>
  );
}