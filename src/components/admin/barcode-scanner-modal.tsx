'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Camera,
  X,
  RefreshCw,
  Zap,
  Volume2,
  VolumeX,
  Barcode,
  Check,
  Search,
  Upload,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface BarcodeScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (barcodeValue: string) => void;
  title?: string;
  description?: string;
  placeholder?: string;
}

// Crisp scanner beep using Web Audio API
function playScanBeep() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime); // C6 tone
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 200);
  } catch {
    // Ignore audio permission restrictions
  }
}

export function BarcodeScannerModal({
  open,
  onOpenChange,
  onScan,
  title = 'Barcode & SKU Scanner',
  description = 'Scan items via camera or hardware scanner.',
  placeholder = 'Enter barcode or SKU...',
}: BarcodeScannerModalProps) {
  const [cameraActive, setCameraActive] = React.useState(false);
  const [isStartingCamera, setIsStartingCamera] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [manualCode, setManualCode] = React.useState('');
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [torchOn, setTorchOn] = React.useState(false);
  const [torchSupported, setTorchSupported] = React.useState(false);
  const [facingMode, setFacingMode] = React.useState<'environment' | 'user'>('environment');
  const [lastScanned, setLastScanned] = React.useState<string | null>(null);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const scanIntervalRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastScanTimestampRef = React.useRef<number>(0);
  const lastScannedCodeRef = React.useRef<string>('');

  // Handle scanned code with throttling and debounce
  const handleScannedCode = React.useCallback(
    (code: string) => {
      const cleanCode = code.trim();
      if (!cleanCode) return;

      const now = Date.now();
      // Ignore duplicate detection within 1.5s
      if (cleanCode === lastScannedCodeRef.current && now - lastScanTimestampRef.current < 1500) {
        return;
      }

      lastScannedCodeRef.current = cleanCode;
      lastScanTimestampRef.current = now;

      if (soundEnabled) {
        playScanBeep();
      }
      setLastScanned(cleanCode);
      onScan(cleanCode);
      toast.success(`Scanned: ${cleanCode}`);

      // Haptic feedback on supported mobile devices
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(50);
        } catch {}
      }
    },
    [onScan, soundEnabled]
  );

  // Stop Camera
  const stopCamera = React.useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsStartingCamera(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  // Barcode Detection loop
  const startBarcodeDetection = React.useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }

    if (typeof window === 'undefined' || !(window as any).BarcodeDetector) {
      return;
    }

    try {
      const barcodeDetector = new (window as any).BarcodeDetector({
        formats: ['code_128', 'code_39', 'code_93', 'ean_13', 'ean_8', 'qr_code', 'upc_a', 'upc_e', 'itf'],
      });

      let isProcessing = false;
      scanIntervalRef.current = setInterval(async () => {
        if (!videoRef.current || isProcessing) return;
        if (videoRef.current.readyState < 2) return;

        isProcessing = true;
        try {
          const barcodes = await barcodeDetector.detect(videoRef.current);
          if (barcodes && barcodes.length > 0) {
            const firstBarcode = barcodes[0].rawValue;
            if (firstBarcode) {
              handleScannedCode(firstBarcode);
            }
          }
        } catch {
          // Frame dropped / ignored
        } finally {
          isProcessing = false;
        }
      }, 180);
    } catch {
      // BarcodeDetector not supported in this browser
    }
  }, [handleScannedCode]);

  // Start Camera with resilient constraint fallback
  const startCamera = React.useCallback(async () => {
    setCameraError(null);
    setIsStartingCamera(true);

    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported by this browser.');
      }

      // Stop any prior active tracks
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      let stream: MediaStream | null = null;
      try {
        // Try ideal constraints first
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback to basic constraint if ideal width/facingMode fails
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (!stream) {
        throw new Error('Could not access camera stream.');
      }

      streamRef.current = stream;

      // Check torch capability
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities: any = typeof videoTrack.getCapabilities === 'function' ? videoTrack.getCapabilities() : {};
        setTorchSupported(Boolean(capabilities?.torch));
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // Autoplay handled
        }
      }

      setCameraActive(true);
      startBarcodeDetection();
    } catch (err: any) {
      console.warn('Camera start error:', err);
      let msg = err?.message || 'Unable to open camera.';
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Allow camera access in your browser or enter the code manually.';
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        msg = 'No camera device found on this system.';
      } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        msg = 'Camera is already in use by another tab or app.';
      }
      setCameraError(msg);
      setCameraActive(false);
    } finally {
      setIsStartingCamera(false);
    }
  }, [facingMode, startBarcodeDetection]);

  // Clean open/close modal reactions
  React.useEffect(() => {
    if (open) {
      setCameraError(null);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    } else {
      stopCamera();
      setManualCode('');
      setLastScanned(null);
    }
  }, [open, stopCamera]);

  // Hardware barcode scanner wedge listener (detects fast keystrokes ending in Enter)
  React.useEffect(() => {
    if (!open) return;

    let buffer = '';
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow normal typing if focus is inside manual input
      if (e.target instanceof HTMLInputElement && e.target === inputRef.current) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > 75) {
        buffer = ''; // Reset if keystrokes are human speed (> 75ms)
      }
      lastKeyTime = now;

      if (e.key === 'Enter') {
        if (buffer.length >= 3) {
          e.preventDefault();
          handleScannedCode(buffer.trim());
          buffer = '';
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, handleScannedCode]);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track) {
      try {
        const nextState = !torchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setTorchOn(nextState);
      } catch {
        toast.info('Flashlight is not supported on this device.');
      }
    }
  };

  const switchCamera = () => {
    stopCamera();
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
    setTimeout(() => {
      startCamera();
    }, 250);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleScannedCode(manualCode.trim());
      setManualCode('');
      inputRef.current?.focus();
    }
  };

  // Image Upload Barcode Detection Fallback
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (typeof window !== 'undefined' && (window as any).BarcodeDetector) {
      try {
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await new Promise((resolve) => (img.onload = resolve));
        const detector = new (window as any).BarcodeDetector({
          formats: ['code_128', 'code_39', 'code_93', 'ean_13', 'ean_8', 'qr_code', 'upc_a', 'upc_e', 'itf'],
        });
        const barcodes = await detector.detect(img);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          handleScannedCode(barcodes[0].rawValue);
        } else {
          toast.error('No readable barcode found in uploaded image.');
        }
      } catch {
        toast.error('Unable to decode barcode from image.');
      }
    } else {
      toast.info('Barcode image detection requires Chrome or Edge browser.');
    }
    // Clear input
    e.target.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md max-h-[92dvh] flex flex-col p-0 overflow-hidden bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 bg-slate-50/80 shrink-0 pr-12">
          <DialogTitle className="text-sm font-extrabold text-slate-950 uppercase tracking-tight flex items-center gap-2 font-heading">
            <Barcode className="w-4 h-4 text-slate-900" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 font-sans mt-0.5">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="p-4 flex flex-col gap-3.5 overflow-y-auto flex-1 min-h-0">
          {/* Camera Viewport Container */}
          <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-lg overflow-hidden flex flex-col items-center justify-center border border-slate-800 shadow-inner">
            {/* Continuously Mounted Video Element to guarantee stream binding */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />

            {cameraActive ? (
              <>
                {/* Laser scanline animation */}
                <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-emerald-400 shadow-[0_0_12px_#34d399] animate-pulse pointer-events-none z-10" />

                {/* Minimalist Targeting Reticle */}
                <div className="absolute inset-8 pointer-events-none border border-white/20 rounded z-10">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-400" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-400" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-400" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-400" />
                </div>

                {/* Top overlay controls */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-20">
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={toggleTorch}
                      className="p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition cursor-pointer"
                      title="Toggle Flashlight"
                    >
                      <Zap className={`w-3.5 h-3.5 ${torchOn ? 'text-amber-400' : 'text-white'}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={switchCamera}
                    className="p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition cursor-pointer"
                    title="Switch Camera (Front/Back)"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-white" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((prev) => !prev)}
                    className="p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition cursor-pointer"
                    title="Toggle Audio Beep"
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>
                </div>

                {/* Bottom Scanning Guidance Pill */}
                <div className="absolute bottom-2.5 inset-x-0 text-center z-20">
                  <span className="bg-black/75 text-white text-[10px] font-mono font-medium px-3 py-1 rounded-full uppercase tracking-wider backdrop-blur-xs border border-white/10">
                    Align Barcode or QR in Box
                  </span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2.5 p-5 text-center z-10">
                <div className="w-11 h-11 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
                  <Camera className="w-5 h-5" />
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Camera Scanner
                  </span>
                  <span className="text-[11px] text-slate-400 max-w-xs">
                    Tap below to open device camera or scan anytime with a handheld laser gun.
                  </span>
                </div>

                {cameraError && (
                  <div className="p-2 text-[11px] text-rose-300 bg-rose-950/70 border border-rose-800/80 rounded max-w-xs text-left flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{cameraError}</span>
                  </div>
                )}

                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={isStartingCamera}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isStartingCamera ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Opening...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5" />
                        <span>Open Camera</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider rounded transition flex items-center gap-1.5 cursor-pointer"
                    title="Upload an image containing a barcode"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Last Scanned Status Indicator */}
          {lastScanned && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs animate-in fade-in-50">
              <div className="flex items-center gap-2 text-emerald-900 min-w-0">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">
                  Last Scanned: <strong className="font-mono text-emerald-950">{lastScanned}</strong>
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shrink-0">
                Verified
              </span>
            </div>
          )}

          {/* Minimal Manual Barcode / SKU Input Row */}
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={placeholder}
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-950 focus:bg-white transition uppercase"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-3.5 py-2 bg-slate-950 hover:bg-slate-850 text-white rounded text-xs font-bold uppercase tracking-wider transition disabled:opacity-40 cursor-pointer shrink-0"
            >
              Verify
            </button>
          </form>

          {/* Footer Controls */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100">
            <span>Laser gun: auto-detects keystrokes</span>
            {cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="text-slate-600 hover:text-slate-950 font-bold underline cursor-pointer"
              >
                Turn Camera Off
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default BarcodeScannerModal;