import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

let activeScanner = null;

/**
 * Démarre le scanner caméra réel (EAN-13, EAN-8, UPC-A, UPC-E).
 * Compatible navigateur mobile (PWA) et WebView Capacitor (iOS & Android).
 */
export async function startCameraScanner(elementId, onDecoded, onError) {
  await stopCameraScanner();

  const formatsToSupport = [
    Html5QrcodeSupportedFormats.EAN_13,
    Html5QrcodeSupportedFormats.EAN_8,
    Html5QrcodeSupportedFormats.UPC_A,
    Html5QrcodeSupportedFormats.UPC_E,
  ];

  activeScanner = new Html5Qrcode(elementId, { formatsToSupport, verbose: false });

  try {
    await activeScanner.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: { width: 250, height: 140 },
        aspectRatio: 1.33,
      },
      (decodedText) => {
        if (navigator.vibrate) navigator.vibrate(40);
        onDecoded(decodedText);
      },
      () => {
        // Ignore les frames sans code-barres
      }
    );
  } catch (err) {
    activeScanner = null;
    if (onError) onError(err);
  }
}

export async function stopCameraScanner() {
  if (!activeScanner) return;
  try {
    if (activeScanner.isScanning) {
      await activeScanner.stop();
    }
    activeScanner.clear();
  } catch {
    // ignore cleanup errors
  } finally {
    activeScanner = null;
  }
}
