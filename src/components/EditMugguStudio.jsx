import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Upload,
  Sparkles,
  PaintBucket,
  Paintbrush,
  Eraser,
  Undo2,
  Redo2,
  SlidersHorizontal,
  Send,
  Download,
  Eye,
  RotateCcw,
  Loader2,
  ChevronDown,
  Palette,
  Info,
  Camera,
  RefreshCw
} from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';
import { API_BASE } from '../config.js';
import { isNative, saveFile } from '../utils/platform.js';
import {
  TRACE_SIZE,
  VECTOR_CANVAS_SIZE,
  extractSquareGrayscale,
  buildBinaryMask,
  detectSymmetryOrder,
  traceVectorPaths,
  renderVectorPathsToCanvas,
  buildVectorSvgString,
  floodFillOnLayer,
  prepareImageForAiCleanup
} from '../utils/mugguVectorizer.js';
import { createLiveSmoother } from '../utils/strokeStabilizer.js';

const COLOR_SWATCHES = ['#ffd700', '#dc2626', '#22c55e', '#2563eb', '#f97316', '#ffffff'];
const FLOOR_OPTIONS = [
  { id: 'black', bg: '#09090b', line: '#ffffff' },
  { id: 'terracotta', bg: '#7f2619', line: '#fff7e6' },
  { id: 'green', bg: '#2b3f29', line: '#f8fafc' },
  { id: 'paper', bg: '#f4ede0', line: '#1f1712' }
];
const SYMMETRY_FOLDS = [0, 2, 4, 6, 8, 12];

export default function EditMugguStudio({ onBack, onPostEdited }) {
  const { t } = useLanguage();

  const [sourceImg, setSourceImg] = useState(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  // Vector extraction & geometry state
  const [symmetryFold, setSymmetryFold] = useState(8);
  const [detectedOrder, setDetectedOrder] = useState(8);
  const [wiggleSmooth, setWiggleSmooth] = useState(0.65);
  const [sensitivity, setSensitivity] = useState(0.02); // -0.25..0.25
  const [rotationDeg, setRotationDeg] = useState(0);
  const [centerX, setCenterX] = useState(0.5);
  const [centerY, setCenterY] = useState(0.5);
  const [polarity, setPolarity] = useState('light-on-dark'); // 'light-on-dark' | 'dark-on-light'
  const [lineWidth, setLineWidth] = useState(3.2);
  const [activeFloor, setActiveFloor] = useState(FLOOR_OPTIONS[0]);
  const [vectorPaths, setVectorPaths] = useState([]);

  // Coloring tools state
  const [colorTool, setColorTool] = useState('fill'); // 'fill' | 'brush' | 'eraser'
  const [activeColor, setActiveColor] = useState('#ffd700');
  const [brushSize, setBrushSize] = useState(14);
  const [adjustOpen, setAdjustOpen] = useState(false);

  // Undo/Redo snapshots for the raster fill/color layer
  const [fillHistoryLen, setFillHistoryLen] = useState(0);
  const [redoHistoryLen, setRedoHistoryLen] = useState(0);
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);

  // Optional AI Cleanup state
  const [isCleaningAi, setIsCleaningAi] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [aiError, setAiError] = useState('');
  const [prevParamsBackup, setPrevParamsBackup] = useState(null);

  // Live camera capture state (opens automatically by default)
  const [cameraStatus, setCameraStatus] = useState('starting'); // 'starting' | 'active' | 'error' | 'stopped'
  const [cameraError, setCameraError] = useState('');
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' | 'user'

  // Canvases: visible composite + offscreen fill layer + offscreen barrier vector mask
  const displayCanvasRef = useRef(null);
  const fillCanvasRef = useRef(null);
  const barrierCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const isPaintingRef = useRef(false);
  const lastBrushPtRef = useRef(null);
  const smootherRef = useRef(createLiveSmoother({ minCutoff: 0.25, speedBeta: 0.02 }));
  const traceSeqRef = useRef(0);

  const stopCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode = facingMode) => {
      stopCamera();
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('error');
        setCameraError(t('cameraUnavailable'));
        return;
      }
      setCameraStatus('starting');
      setCameraError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1080 },
            height: { ideal: 1080 }
          },
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');
      } catch (err) {
        setCameraStatus('error');
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setCameraError(t('cameraPermissionDenied'));
        } else {
          setCameraError(t('cameraUnavailable'));
        }
      }
    },
    [facingMode, stopCamera, t]
  );

  // Open camera automatically when entering Edit Your Muggu with no photo loaded yet
  useEffect(() => {
    if (!sourceImg) {
      startCamera(facingMode);
    } else {
      stopCamera();
      setCameraStatus('stopped');
    }
    return () => {
      stopCamera();
    };
  }, [sourceImg, facingMode, startCamera, stopCamera]);

  // Attach stream to video element if mounted after stream resolves
  useEffect(() => {
    if (cameraStatus === 'active' && videoRef.current && streamRef.current && !videoRef.current.srcObject) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStatus]);

  // Initialize offscreen canvases once
  useEffect(() => {
    const fillC = document.createElement('canvas');
    fillC.width = VECTOR_CANVAS_SIZE;
    fillC.height = VECTOR_CANVAS_SIZE;
    fillCanvasRef.current = fillC;

    const barrierC = document.createElement('canvas');
    barrierC.width = VECTOR_CANVAS_SIZE;
    barrierC.height = VECTOR_CANVAS_SIZE;
    barrierCanvasRef.current = barrierC;
  }, []);

  // Re-composite floor + color fills + crisp vector outlines onto display canvas
  const compositeCanvas = useCallback(
    (pathsToRender = vectorPaths) => {
      const display = displayCanvasRef.current;
      const fillC = fillCanvasRef.current;
      const barrierC = barrierCanvasRef.current;
      if (!display || !fillC || !barrierC) return;

      const bCtx = barrierC.getContext('2d', { willReadFrequently: true });
      if (bCtx) {
        bCtx.clearRect(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);
        renderVectorPathsToCanvas(bCtx, pathsToRender, {
          size: VECTOR_CANVAS_SIZE,
          symmetryFold,
          lineColor: activeFloor.line,
          lineWidth,
          mirrorWithinWedge: symmetryFold > 0
        });
      }

      const dCtx = display.getContext('2d');
      if (!dCtx) return;
      dCtx.fillStyle = activeFloor.bg;
      dCtx.fillRect(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);
      dCtx.drawImage(fillC, 0, 0);
      dCtx.drawImage(barrierC, 0, 0);
    },
    [vectorPaths, symmetryFold, activeFloor, lineWidth]
  );

  useEffect(() => {
    if (sourceImg) {
      compositeCanvas(vectorPaths);
    }
  }, [sourceImg, vectorPaths, symmetryFold, activeFloor, lineWidth, compositeCanvas]);

  // Core on-device vector trace pipeline
  const runLocalTrace = useCallback(
    (img, opts = {}, autoDetect = false) => {
      if (!img) return;
      const seq = ++traceSeqRef.current;
      setIsProcessing(true);

      requestAnimationFrame(() => {
        if (seq !== traceSeqRef.current) return;
        const cx = opts.centerX ?? centerX;
        const cy = opts.centerY ?? centerY;
        const rot = opts.rotationDeg ?? rotationDeg;
        const sens = opts.sensitivity ?? sensitivity;
        const smooth = opts.wiggleSmooth ?? wiggleSmooth;
        const pol = opts.polarity ?? polarity;

        const grayBundle = extractSquareGrayscale(img, {
          size: TRACE_SIZE,
          centerX: cx,
          centerY: cy,
          rotationDeg: rot
        });

        if (!grayBundle) {
          setIsProcessing(false);
          return;
        }

        const effectivePolarity = autoDetect ? grayBundle.autoPolarity : pol;
        if (autoDetect) {
          setPolarity(effectivePolarity);
        }

        const mask = buildBinaryMask(grayBundle.gray, TRACE_SIZE, {
          thresholdBias: sens,
          polarity: effectivePolarity
        });

        let foldToUse = opts.symmetryFold ?? symmetryFold;
        if (autoDetect) {
          const detected = detectSymmetryOrder(mask, TRACE_SIZE);
          setDetectedOrder(detected);
          setSymmetryFold(detected);
          foldToUse = detected;
        }

        const traced = traceVectorPaths(mask, TRACE_SIZE, {
          smoothing: smooth,
          symmetryFold: foldToUse,
          outputSize: VECTOR_CANVAS_SIZE
        });

        setVectorPaths(traced);
        setIsProcessing(false);
      });
    },
    [centerX, centerY, rotationDeg, sensitivity, wiggleSmooth, polarity, symmetryFold]
  );

  // Re-trace smoothly when geometry sliders change
  useEffect(() => {
    if (!sourceImg) return;
    const timer = setTimeout(() => {
      runLocalTrace(sourceImg, {}, false);
    }, 90);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symmetryFold, wiggleSmooth, sensitivity, rotationDeg, centerX, centerY, polarity]);

  const loadMugguDataUrl = useCallback(
    (dataUrl) => {
      if (!dataUrl) return;
      stopCamera();
      setAiError('');
      setAiNote('');
      setPrevParamsBackup(null);

      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        setSourcePreviewUrl(dataUrl);
        setCenterX(0.5);
        setCenterY(0.5);
        setRotationDeg(0);
        setSensitivity(0.02);
        setWiggleSmooth(0.65);
        setShowOriginal(false);
        undoStackRef.current = [];
        redoStackRef.current = [];
        setFillHistoryLen(0);
        setRedoHistoryLen(0);
        const fCtx = fillCanvasRef.current?.getContext('2d');
        if (fCtx) fCtx.clearRect(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);

        runLocalTrace(
          img,
          { centerX: 0.5, centerY: 0.5, rotationDeg: 0, sensitivity: 0.02, wiggleSmooth: 0.65 },
          true
        );
      };
      img.src = dataUrl;
    },
    [runLocalTrace, stopCamera]
  );

  const handleCaptureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;
    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = Math.min(1080, side);
    captureCanvas.height = Math.min(1080, side);
    const cCtx = captureCanvas.getContext('2d');
    if (!cCtx) return;

    if (facingMode === 'user') {
      cCtx.translate(captureCanvas.width, 0);
      cCtx.scale(-1, 1);
    }
    cCtx.drawImage(video, sx, sy, side, side, 0, 0, captureCanvas.width, captureCanvas.height);
    const dataUrl = captureCanvas.toDataURL('image/jpeg', 0.92);
    loadMugguDataUrl(dataUrl);
  };

  const handleToggleCameraFacing = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleRetakeWithCamera = () => {
    setSourceImg(null);
    setSourcePreviewUrl('');
    setVectorPaths([]);
    setShowOriginal(false);
    setAdjustOpen(false);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      loadMugguDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Save raster snapshot before modifying fill/brush layer
  const pushFillSnapshot = useCallback(() => {
    const fillC = fillCanvasRef.current;
    if (!fillC) return;
    const fCtx = fillC.getContext('2d');
    if (!fCtx) return;
    try {
      const snap = fCtx.getImageData(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);
      undoStackRef.current = [...undoStackRef.current.slice(-14), snap];
      redoStackRef.current = [];
      setFillHistoryLen(undoStackRef.current.length);
      setRedoHistoryLen(0);
    } catch {
      // ignore memory pressure errors
    }
  }, []);

  const handleUndoFill = () => {
    if (undoStackRef.current.length === 0) return;
    const fillC = fillCanvasRef.current;
    const fCtx = fillC?.getContext('2d');
    if (!fCtx) return;
    const current = fCtx.getImageData(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);
    const prev = undoStackRef.current.pop();
    redoStackRef.current.push(current);
    fCtx.putImageData(prev, 0, 0);
    setFillHistoryLen(undoStackRef.current.length);
    setRedoHistoryLen(redoStackRef.current.length);
    compositeCanvas(vectorPaths);
  };

  const handleRedoFill = () => {
    if (redoStackRef.current.length === 0) return;
    const fillC = fillCanvasRef.current;
    const fCtx = fillC?.getContext('2d');
    if (!fCtx) return;
    const current = fCtx.getImageData(0, 0, VECTOR_CANVAS_SIZE, VECTOR_CANVAS_SIZE);
    const next = redoStackRef.current.pop();
    undoStackRef.current.push(current);
    fCtx.putImageData(next, 0, 0);
    setFillHistoryLen(undoStackRef.current.length);
    setRedoHistoryLen(redoStackRef.current.length);
    compositeCanvas(vectorPaths);
  };

  const getCanvasPoint = (e) => {
    const display = displayCanvasRef.current;
    if (!display) return null;
    const rect = display.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * VECTOR_CANVAS_SIZE,
      y: ((clientY - rect.top) / rect.height) * VECTOR_CANVAS_SIZE
    };
  };

  const handleCanvasDown = (e) => {
    if (!sourceImg || showOriginal) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;

    if (colorTool === 'fill') {
      const fCtx = fillCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const bCtx = barrierCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!fCtx || !bCtx) return;
      pushFillSnapshot();
      const changed = floodFillOnLayer(fCtx, bCtx, pt.x, pt.y, activeColor, VECTOR_CANVAS_SIZE);
      if (changed) {
        compositeCanvas(vectorPaths);
      } else {
        // Revert unused snapshot
        undoStackRef.current.pop();
        setFillHistoryLen(undoStackRef.current.length);
      }
      return;
    }

    pushFillSnapshot();
    isPaintingRef.current = true;
    smootherRef.current.reset();
    const sm = smootherRef.current.push(pt.x, pt.y);
    lastBrushPtRef.current = sm;

    const fCtx = fillCanvasRef.current?.getContext('2d');
    if (fCtx) {
      fCtx.save();
      fCtx.lineCap = 'round';
      fCtx.lineJoin = 'round';
      fCtx.globalCompositeOperation = colorTool === 'eraser' ? 'destination-out' : 'source-over';
      fCtx.fillStyle = activeColor;
      fCtx.beginPath();
      fCtx.arc(sm.x, sm.y, brushSize / 2, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.restore();
      compositeCanvas(vectorPaths);
    }
  };

  const handleCanvasMove = (e) => {
    if (!isPaintingRef.current || colorTool === 'fill') return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const prev = lastBrushPtRef.current;
    const sm = smootherRef.current.push(pt.x, pt.y);
    if (!prev || Math.hypot(sm.x - prev.x, sm.y - prev.y) < 1.2) return;

    const fCtx = fillCanvasRef.current?.getContext('2d');
    if (fCtx) {
      fCtx.save();
      fCtx.lineCap = 'round';
      fCtx.lineJoin = 'round';
      fCtx.globalCompositeOperation = colorTool === 'eraser' ? 'destination-out' : 'source-over';
      fCtx.strokeStyle = activeColor;
      fCtx.lineWidth = brushSize;
      fCtx.beginPath();
      fCtx.moveTo(prev.x, prev.y);
      fCtx.quadraticCurveTo(prev.x, prev.y, (prev.x + sm.x) / 2, (prev.y + sm.y) / 2);
      fCtx.stroke();
      fCtx.restore();
      lastBrushPtRef.current = sm;
      compositeCanvas(vectorPaths);
    }
  };

  const handleCanvasUp = () => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    lastBrushPtRef.current = null;
    smootherRef.current.reset();
  };

  // Optional online AI Cleanup via secure server proxy route
  const handleAiCleanup = async () => {
    if (!sourceImg || isCleaningAi) return;
    setAiError('');
    setAiNote('');
    setIsCleaningAi(true);

    try {
      const prepared = prepareImageForAiCleanup(sourceImg, 960);
      if (!prepared) throw new Error('Could not prepare image.');

      const res = await fetch(`${API_BASE}/api/cleanup-muggu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: prepared.base64,
          mimeType: prepared.mimeType
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || t('aiCleanupError'));
      }

      setPrevParamsBackup({
        symmetryFold,
        centerX,
        centerY,
        rotationDeg,
        sensitivity,
        wiggleSmooth,
        polarity
      });

      setSymmetryFold(data.symmetryOrder);
      setDetectedOrder(data.symmetryOrder);
      setCenterX(data.centerX);
      setCenterY(data.centerY);
      setRotationDeg(data.rotationDeg);
      setSensitivity(data.thresholdBias);
      setWiggleSmooth(data.smoothing);
      setPolarity(data.polarity);
      setAiNote(data.note || t('aiCleanupDone'));
    } catch (err) {
      setAiError(err?.message || t('aiCleanupError'));
    } finally {
      setIsCleaningAi(false);
    }
  };

  const handleRevertAi = () => {
    if (!prevParamsBackup) return;
    setSymmetryFold(prevParamsBackup.symmetryFold);
    setCenterX(prevParamsBackup.centerX);
    setCenterY(prevParamsBackup.centerY);
    setRotationDeg(prevParamsBackup.rotationDeg);
    setSensitivity(prevParamsBackup.sensitivity);
    setWiggleSmooth(prevParamsBackup.wiggleSmooth);
    setPolarity(prevParamsBackup.polarity);
    setPrevParamsBackup(null);
    setAiNote('');
  };

  const handleDownloadSvg = () => {
    if (!vectorPaths.length) return;
    const svg = buildVectorSvgString(vectorPaths, {
      size: VECTOR_CANVAS_SIZE,
      symmetryFold,
      lineColor: activeFloor.line,
      lineWidth,
      bgColor: activeFloor.bg
    });
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    saveFile(`muggu-vector-${Date.now()}.svg`, blob).catch((err) => console.error('SVG save failed:', err));
  };

  const handlePost = () => {
    const display = displayCanvasRef.current;
    if (!display || !sourceImg) return;
    compositeCanvas(vectorPaths);
    const dataUrl = display.toDataURL('image/png');
    const label = symmetryFold > 0 ? `${symmetryFold}-way Vector` : 'Traced Vector';
    onPostEdited(dataUrl, label);
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Slim Transparent Top Bar */}
      <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onBack();
          }}
          className="min-h-[36px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1 transition shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('backBtn')}</span>
        </button>

        <div className="text-[11px] font-medium text-[#facc15]/90 truncate tabular-nums">
          {sourceImg
            ? `${symmetryFold > 0 ? `${symmetryFold}-way` : t('off')} · ${t('feedDailyOnlyShort')}`
            : t('drawModeEditTitle')}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {sourceImg && (
            <button
              type="button"
              onClick={handleRetakeWithCamera}
              aria-label={t('cameraRetakeBtn')}
              title={t('cameraRetakeBtn')}
              className="min-h-[36px] w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[#facc15] flex items-center justify-center transition shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1 transition shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{sourceImg ? t('replacePhoto') : t('uploadPhotoShort')}</span>
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Live Camera Viewfinder (Default) or Center-Staged Vector Canvas */}
      {!sourceImg ? (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 pb-1">
          {/* Square Live Camera Viewfinder */}
          <div
            className="flex-1 min-h-0 w-full flex items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <div
              className="relative"
              style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }}
            >
              <div className="relative w-full h-full rounded-3xl overflow-hidden bg-[#09090b] border border-[#f5c518]/35 shadow-[0_14px_40px_rgba(0,0,0,0.85)]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  } ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'} transition-opacity duration-200`}
                />

                {/* Subtle centering crosshair guide for aligning Muggu */}
                {cameraStatus === 'active' && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-[72%] h-[72%] rounded-full border border-dashed border-[#facc15]/40" />
                    <div className="absolute inset-x-0 top-1/2 h-px bg-[#facc15]/20" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-[#facc15]/20" />
                    <div className="absolute top-3 inset-x-4 text-center">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-[11px] font-medium text-zinc-100">
                        {t('cameraGuideHint')}
                      </span>
                    </div>
                  </div>
                )}

                {cameraStatus === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-6">
                    <Loader2 className="w-7 h-7 text-[#facc15] animate-spin" />
                    <p className="text-xs font-medium text-zinc-300">{t('cameraStarting')}</p>
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center p-6">
                    <div className="w-14 h-14 rounded-2xl bg-[#f5c518]/12 border border-[#f5c518]/30 flex items-center justify-center">
                      <Camera className="w-6 h-6 text-[#facc15]" />
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed max-w-[230px]">
                      {cameraError || t('cameraUnavailable')}
                    </p>
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="min-h-[38px] px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-zinc-100 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#facc15]" />
                      <span>{t('retryCamera')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Capture Controls: Flip Camera | Live Shutter | Upload Existing Photo */}
          <div className="shrink-0 space-y-2 px-1">
            <div className="flex items-center justify-center gap-5">
              {/* Flip front/rear camera */}
              <button
                type="button"
                onClick={handleToggleCameraFacing}
                aria-label={t('flipCameraBtn')}
                title={t('flipCameraBtn')}
                className="w-12 h-12 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-zinc-200 flex flex-col items-center justify-center gap-0.5 transition active:scale-95 shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="text-[9px] font-medium leading-none">{t('flipShort')}</span>
              </button>

              {/* Primary Shutter Button */}
              <button
                type="button"
                onClick={handleCaptureFromCamera}
                disabled={cameraStatus !== 'active'}
                aria-label={t('captureMugguBtn')}
                className="w-[68px] h-[68px] rounded-full border-4 border-[#facc15] p-1 flex items-center justify-center transition active:scale-92 disabled:opacity-35 shrink-0 shadow-lg shadow-[#f5c518]/20"
              >
                <span className="w-full h-full rounded-full bg-[#f5c518] hover:bg-[#fde047] flex items-center justify-center">
                  <Camera className="w-6 h-6 text-black" />
                </span>
              </button>

              {/* Upload Saved Muggu Photo Button displayed right beside shutter */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={t('uploadPhotoShort')}
                className="min-w-[78px] h-12 px-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-[#f5c518]/35 text-[#facc15] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">{t('uploadPhotoShort')}</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400 text-center leading-snug px-1">
              <Info className="w-3.5 h-3.5 text-[#facc15]/80 shrink-0" />
              <span>{t('editedNotContestNote')}</span>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Center Canvas Stage */}
          <div
            className="flex-1 min-h-0 w-full flex items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <div
              className="relative"
              style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }}
            >
              <div className="relative w-full h-full rounded-2xl overflow-hidden bg-black border border-[#f5c518]/30 shadow-[0_14px_40px_rgba(0,0,0,0.8)] touch-none">
                <canvas
                  ref={displayCanvasRef}
                  width={VECTOR_CANVAS_SIZE}
                  height={VECTOR_CANVAS_SIZE}
                  onMouseDown={handleCanvasDown}
                  onMouseMove={handleCanvasMove}
                  onMouseUp={handleCanvasUp}
                  onMouseLeave={handleCanvasUp}
                  onTouchStart={handleCanvasDown}
                  onTouchMove={handleCanvasMove}
                  onTouchEnd={handleCanvasUp}
                  onTouchCancel={handleCanvasUp}
                  className={`w-full h-full block touch-none select-none ${
                    colorTool === 'fill' ? 'cursor-pointer' : 'cursor-crosshair'
                  }`}
                />

                {showOriginal && sourcePreviewUrl && (
                  <img
                    src={sourcePreviewUrl}
                    alt="Original uploaded muggu"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                )}

                {isProcessing && (
                  <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
                    <Loader2 className="w-6 h-6 text-[#facc15] animate-spin" />
                  </div>
                )}

                {/* Original Preview Peek Button (top-left) */}
                <button
                  type="button"
                  onClick={() => setShowOriginal((p) => !p)}
                  aria-pressed={showOriginal}
                  title={t('compareOriginal')}
                  className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-full border backdrop-blur-md flex items-center justify-center transition ${
                    showOriginal
                      ? 'bg-[#f5c518]/25 border-[#facc15] text-[#facc15]'
                      : 'bg-black/45 border-white/20 text-zinc-200 hover:text-white'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                </button>

                {/* Optional AI Cleanup Button (top-right). Needs server.ts, which the Android app has no copy of. */}
                {(!isNative || API_BASE) && <button
                  type="button"
                  onClick={handleAiCleanup}
                  disabled={isCleaningAi}
                  className="absolute top-2.5 right-2.5 min-h-[32px] px-2.5 rounded-full bg-black/55 hover:bg-black/75 border border-[#f5c518]/40 text-[#facc15] text-[11px] font-bold backdrop-blur-md flex items-center gap-1.5 transition disabled:opacity-60"
                >
                  {isCleaningAi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isCleaningAi ? t('aiCleaning') : t('aiCleanupBtn')}</span>
                </button>}
              </div>
            </div>
          </div>

          {/* Inline AI status / fallback feedback */}
          {(aiNote || aiError) && (
            <div
              className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] flex items-center justify-between gap-2 ${
                aiError
                  ? 'bg-amber-500/15 border border-amber-400/30 text-amber-200'
                  : 'bg-[#f5c518]/12 border border-[#f5c518]/30 text-[#facc15]'
              }`}
            >
              <span className="truncate">{aiError || aiNote}</span>
              {prevParamsBackup && !aiError && (
                <button
                  type="button"
                  onClick={handleRevertAi}
                  className="underline font-bold shrink-0 text-zinc-100"
                >
                  {t('undoAi')}
                </button>
              )}
            </div>
          )}

          {/* Compact Coloring Toolbar (Tap-to-Fill + Smooth Brush + Swatches + Undo/Redo) */}
          <div className="shrink-0 space-y-1.5 px-0.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setColorTool('fill')}
                  aria-pressed={colorTool === 'fill'}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition ${
                    colorTool === 'fill'
                      ? 'bg-[#f5c518] text-black border-[#f5c518]'
                      : 'bg-white/[0.05] text-zinc-200 border-white/10'
                  }`}
                >
                  <PaintBucket className="w-3.5 h-3.5" />
                  <span>{t('fillTool')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setColorTool('brush')}
                  aria-pressed={colorTool === 'brush'}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition ${
                    colorTool === 'brush'
                      ? 'bg-[#f5c518] text-black border-[#f5c518]'
                      : 'bg-white/[0.05] text-zinc-200 border-white/10'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>{t('brushTool')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setColorTool('eraser')}
                  aria-pressed={colorTool === 'eraser'}
                  aria-label="Eraser"
                  className={`min-h-[36px] w-9 rounded-xl border flex items-center justify-center transition ${
                    colorTool === 'eraser'
                      ? 'bg-[#f5c518] text-black border-[#f5c518]'
                      : 'bg-white/[0.05] text-zinc-300 border-white/10'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndoFill}
                  disabled={fillHistoryLen === 0}
                  aria-label="Undo color"
                  className="min-h-[36px] w-8 rounded-xl bg-white/[0.04] border border-white/10 text-zinc-200 disabled:opacity-25 flex items-center justify-center"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedoFill}
                  disabled={redoHistoryLen === 0}
                  aria-label="Redo color"
                  className="min-h-[36px] w-8 rounded-xl bg-white/[0.04] border border-white/10 text-zinc-200 disabled:opacity-25 flex items-center justify-center"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustOpen((p) => !p)}
                  aria-expanded={adjustOpen}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition ${
                    adjustOpen
                      ? 'bg-[#f5c518]/20 border-[#f5c518]/45 text-[#facc15]'
                      : 'bg-white/[0.05] border-white/10 text-zinc-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t('adjustBtn')}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${adjustOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>

            {/* Color Swatches Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setActiveColor(hex);
                      if (colorTool === 'eraser') setColorTool('fill');
                    }}
                    aria-label={`Select color ${hex}`}
                    className={`w-6 h-6 rounded-full border transition-transform ${
                      activeColor.toLowerCase() === hex.toLowerCase() && colorTool !== 'eraser'
                        ? 'border-[#facc15] ring-2 ring-[#f5c518]/40 scale-110'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <label className="w-6 h-6 rounded-full border border-white/30 bg-white/[0.08] flex items-center justify-center cursor-pointer">
                  <Palette className="w-3.5 h-3.5 text-[#facc15]" />
                  <input
                    type="color"
                    value={activeColor}
                    onChange={(e) => {
                      setActiveColor(e.target.value);
                      if (colorTool === 'eraser') setColorTool('fill');
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {colorTool !== 'fill' && (
                <div className="flex items-center gap-1.5 text-[10px] text-zinc-300 tabular-nums">
                  <input
                    type="range"
                    min={4}
                    max={40}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-20 accent-[#f5c518]"
                    aria-label="Color brush size"
                  />
                  <span>{brushSize}px</span>
                </div>
              )}
            </div>

            {/* Collapsible Vector Geometry Adjustments */}
            {adjustOpen && (
              <div className="bg-black/65 backdrop-blur-xl border border-white/15 rounded-2xl p-3 space-y-2.5 max-h-[34vh] overflow-y-auto">
                {/* Symmetry Fold Selector */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-200 tabular-nums">
                    <span>{t('symmetryFoldLabel')}</span>
                    <span className="text-[#facc15]">
                      {symmetryFold === 0 ? t('off') : `${symmetryFold}-way`}
                      {detectedOrder === symmetryFold ? ` · ${t('autoLabel')}` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {SYMMETRY_FOLDS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSymmetryFold(f)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border transition tabular-nums ${
                          symmetryFold === f
                            ? 'bg-[#f5c518] text-black border-[#f5c518]'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10'
                        }`}
                      >
                        {f === 0 ? t('off') : f}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Wiggle Smoothing */}
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-300 tabular-nums">
                    <span>{t('wiggleSmoothLabel')}</span>
                    <span className="text-[#facc15] font-bold">{Math.round(wiggleSmooth * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={wiggleSmooth}
                    onChange={(e) => setWiggleSmooth(Number(e.target.value))}
                    className="w-full accent-[#f5c518]"
                  />
                </label>

                {/* Line Sensitivity / Threshold */}
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-300 tabular-nums">
                    <span>{t('lineSensitivityLabel')}</span>
                    <span className="text-[#facc15] font-bold">{Math.round((sensitivity + 0.25) * 200)}%</span>
                  </div>
                  <input
                    type="range"
                    min={-0.25}
                    max={0.25}
                    step={0.01}
                    value={sensitivity}
                    onChange={(e) => setSensitivity(Number(e.target.value))}
                    className="w-full accent-[#f5c518]"
                  />
                </label>

                {/* Tilt / Rotation & Line Thickness */}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-zinc-300 tabular-nums">
                      <span>{t('tiltLabel')}</span>
                      <span className="text-[#facc15] font-bold">{rotationDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={rotationDeg}
                      onChange={(e) => setRotationDeg(Number(e.target.value))}
                      className="w-full accent-[#f5c518]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-zinc-300 tabular-nums">
                      <span>{t('outlineWidthLabel')}</span>
                      <span className="text-[#facc15] font-bold">{lineWidth.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={1.5}
                      max={6}
                      step={0.1}
                      value={lineWidth}
                      onChange={(e) => setLineWidth(Number(e.target.value))}
                      className="w-full accent-[#f5c518]"
                    />
                  </label>
                </div>

                {/* Center X/Y Alignment */}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[10px] text-zinc-400 tabular-nums">
                      <span>{t('centerXLabel')}</span>
                      <span>{Math.round(centerX * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={0.75}
                      step={0.01}
                      value={centerX}
                      onChange={(e) => setCenterX(Number(e.target.value))}
                      className="w-full accent-[#f5c518]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[10px] text-zinc-400 tabular-nums">
                      <span>{t('centerYLabel')}</span>
                      <span>{Math.round(centerY * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={0.75}
                      step={0.01}
                      value={centerY}
                      onChange={(e) => setCenterY(Number(e.target.value))}
                      className="w-full accent-[#f5c518]"
                    />
                  </label>
                </div>

                {/* Floor, Polarity, Reset & SVG Export */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <div className="flex items-center gap-1.5">
                    {FLOOR_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setActiveFloor(f)}
                        className={`w-5 h-5 rounded-full border ${
                          activeFloor.id === f.id ? 'border-[#facc15] ring-2 ring-[#f5c518]/40' : 'border-white/25'
                        }`}
                        style={{ backgroundColor: f.bg }}
                        aria-label={`Floor ${f.id}`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPolarity((p) => (p === 'light-on-dark' ? 'dark-on-light' : 'light-on-dark'))}
                      className="px-2 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-zinc-200"
                    >
                      {polarity === 'light-on-dark' ? t('invertLines') : t('normalLines')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCenterX(0.5);
                        setCenterY(0.5);
                        setRotationDeg(0);
                        setSensitivity(0.02);
                        setWiggleSmooth(0.65);
                      }}
                      className="p-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-zinc-300"
                      title={t('resetAlign')}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSvg}
                      className="p-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-[#facc15]"
                      title="SVG"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Post to Feed & Daily Streak Only CTA */}
            <button
              type="button"
              onClick={handlePost}
              disabled={!sourceImg || isProcessing}
              className="w-full min-h-[42px] bg-[#f5c518] hover:bg-[#fde047] disabled:opacity-40 text-black text-xs font-bold px-4 py-2 rounded-xl flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('postFeedOrDailyBtn')}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
