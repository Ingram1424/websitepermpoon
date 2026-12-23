'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Pen,
  MoveUpRight,
  Square,
  Circle,
  Minus,
  Type,
  Undo2,
  Redo2,
  Trash2,
  RotateCcw,
  Save,
} from 'lucide-react';
import { compressImageIfNeeded } from '@/lib/imageCompress';

type ToolType = 'pen' | 'arrow' | 'rect' | 'circle' | 'line' | 'text';
type TextSizeTier = 'sm' | 'md' | 'lg';

interface Point {
  x: number;
  y: number;
}

type Shape =
  | { id: string; type: 'pen'; color: string; size: number; points: Point[] }
  | { id: string; type: 'line'; color: string; size: number; start: Point; end: Point }
  | { id: string; type: 'arrow'; color: string; size: number; start: Point; end: Point }
  | { id: string; type: 'rect'; color: string; size: number; start: Point; end: Point }
  | { id: string; type: 'circle'; color: string; size: number; start: Point; end: Point }
  | { id: string; type: 'text'; color: string; sizeTier: TextSizeTier; pos: Point; text: string };

type TextShape = Extract<Shape, { type: 'text' }>;

const COLOR_SWATCHES = ['#EF4444', '#FACC15', '#2563EB', '#16A34A', '#FFFFFF', '#000000'];
const STROKE_SIZES = [2, 4, 8, 14];
const TEXT_SIZE_OPTIONS: { id: TextSizeTier; label: string }[] = [
  { id: 'sm', label: 'เล็ก' },
  { id: 'md', label: 'กลาง' },
  { id: 'lg', label: 'ใหญ่' },
];
const MAX_CANVAS_SIDE = 1600;

interface PhotoAnnotatorModalProps {
  isOpen: boolean;
  imageUrl: string;
  originalUrl?: string;
  onClose: () => void;
  onSave: (newUploadedUrl: string) => void;
}

function makeShapeId(): string {
  return `sh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getTextFontSize(canvasWidth: number, tier: TextSizeTier): number {
  const w = Math.max(400, canvasWidth || 800);
  if (tier === 'sm') return Math.max(20, Math.round(w * 0.022));
  if (tier === 'lg') return Math.max(46, Math.round(w * 0.052));
  return Math.max(30, Math.round(w * 0.034));
}

function getTextBoxBounds(
  ctx: CanvasRenderingContext2D,
  shape: TextShape,
  canvasWidth: number
): { x: number; y: number; width: number; height: number; fontSize: number; lineHeight: number } {
  const fontSize = getTextFontSize(canvasWidth, shape.sizeTier);
  const lineHeight = fontSize * 1.25;
  ctx.save();
  ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
  const lines = shape.text.split('\n');
  let maxW = 24;
  for (const line of lines) {
    maxW = Math.max(maxW, ctx.measureText(line || ' ').width);
  }
  ctx.restore();
  const padX = Math.max(8, Math.round(fontSize * 0.25));
  const padY = Math.max(5, Math.round(fontSize * 0.16));
  const textH = lines.length * lineHeight;
  return {
    x: shape.pos.x - padX,
    y: shape.pos.y - padY,
    width: maxW + padX * 2,
    height: textH + padY * 2,
    fontSize,
    lineHeight,
  };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  canvasWidth: number,
  isSelected = false
) {
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.fillStyle = shape.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (shape.type === 'pen') {
    ctx.lineWidth = shape.size;
    if (shape.points.length === 0) {
      ctx.restore();
      return;
    }
    ctx.beginPath();
    if (shape.points.length === 1) {
      ctx.arc(shape.points[0].x, shape.points[0].y, shape.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(shape.points[0].x, shape.points[0].y);
      for (let i = 1; i < shape.points.length; i++) {
        ctx.lineTo(shape.points[i].x, shape.points[i].y);
      }
      ctx.stroke();
    }
  } else if (shape.type === 'line') {
    ctx.lineWidth = shape.size;
    ctx.beginPath();
    ctx.moveTo(shape.start.x, shape.start.y);
    ctx.lineTo(shape.end.x, shape.end.y);
    ctx.stroke();
  } else if (shape.type === 'arrow') {
    ctx.lineWidth = shape.size;
    const dx = shape.end.x - shape.start.x;
    const dy = shape.end.y - shape.start.y;
    const angle = Math.atan2(dy, dx);
    const headLength = Math.max(14, shape.size * 4.2);

    ctx.beginPath();
    ctx.moveTo(shape.start.x, shape.start.y);
    ctx.lineTo(shape.end.x, shape.end.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(shape.end.x, shape.end.y);
    ctx.lineTo(
      shape.end.x - headLength * Math.cos(angle - Math.PI / 6),
      shape.end.y - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      shape.end.x - headLength * Math.cos(angle + Math.PI / 6),
      shape.end.y - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  } else if (shape.type === 'rect') {
    ctx.lineWidth = shape.size;
    const x = Math.min(shape.start.x, shape.end.x);
    const y = Math.min(shape.start.y, shape.end.y);
    const w = Math.abs(shape.end.x - shape.start.x);
    const h = Math.abs(shape.end.y - shape.start.y);
    ctx.strokeRect(x, y, w, h);
  } else if (shape.type === 'circle') {
    ctx.lineWidth = shape.size;
    const cx = (shape.start.x + shape.end.x) / 2;
    const cy = (shape.start.y + shape.end.y) / 2;
    const rx = Math.abs(shape.end.x - shape.start.x) / 2;
    const ry = Math.abs(shape.end.y - shape.start.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape.type === 'text') {
    const bounds = getTextBoxBounds(ctx, shape, canvasWidth);
    const fontSize = bounds.fontSize;
    ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
    ctx.textBaseline = 'top';
    const lines = shape.text.split('\n');
    lines.forEach((line, idx) => {
      const ly = shape.pos.y + idx * bounds.lineHeight;
      ctx.lineWidth = Math.max(3, fontSize * 0.14);
      ctx.strokeStyle = shape.color.toUpperCase() === '#FFFFFF' ? '#000000' : 'rgba(255,255,255,0.94)';
      ctx.strokeText(line, shape.pos.x, ly);
      ctx.fillStyle = shape.color;
      ctx.fillText(line, shape.pos.x, ly);
    });

    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = Math.max(2, Math.round(canvasWidth * 0.0025));
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
      ctx.setLineDash([]);

      // Subtle corner handles (editor overlay only — never baked on save)
      const hs = Math.max(6, Math.round(canvasWidth * 0.007));
      ctx.fillStyle = '#FFFFFF';
      const corners = [
        [bounds.x, bounds.y],
        [bounds.x + bounds.width, bounds.y],
        [bounds.x, bounds.y + bounds.height],
        [bounds.x + bounds.width, bounds.y + bounds.height],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
        ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

export function PhotoAnnotatorModal({
  isOpen,
  imageUrl,
  originalUrl,
  onClose,
  onSave,
}: PhotoAnnotatorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [activeSourceUrl, setActiveSourceUrl] = useState(imageUrl);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState('#EF4444');
  const [size, setSize] = useState(4);
  const [textSizeTier, setTextSizeTier] = useState<TextSizeTier>('md');
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [history, setHistory] = useState<Shape[][]>([]);
  const [redoHistory, setRedoHistory] = useState<Shape[][]>([]);
  const [draftShape, setDraftShape] = useState<Shape | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Selectable / draggable text box state
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [draggingText, setDraggingText] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
    snapshotBeforeDrag: Shape[];
    moved: boolean;
  } | null>(null);

  // Inline text editor overlay state (new text or editing existing text)
  const [textDraft, setTextDraft] = useState<{
    editingTextId?: string;
    canvasPos: Point;
    cssPos: { leftPct: number; topPct: number };
    value: string;
  } | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTextShape = shapes.find(
    (s): s is TextShape => s.type === 'text' && s.id === selectedTextId
  ) || null;

  const commitShapes = useCallback((nextShapes: Shape[], prevSnapshot?: Shape[]) => {
    setHistory((h) => [...h.slice(-39), prevSnapshot ?? shapes]);
    setRedoHistory([]);
    setShapes(nextShapes);
  }, [shapes]);

  useEffect(() => {
    if (isOpen) {
      setActiveSourceUrl(imageUrl);
      setShapes([]);
      setHistory([]);
      setRedoHistory([]);
      setDraftShape(null);
      setTextDraft(null);
      setSelectedTextId(null);
      setDraggingText(null);
      setLoadError(null);
      setTool('pen');
    }
  }, [isOpen, imageUrl]);

  useEffect(() => {
    if (!isOpen || !activeSourceUrl) return;
    setImgLoaded(false);
    setLoadError(null);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      if (canvas) {
        const natW = img.naturalWidth || 800;
        const natH = img.naturalHeight || 600;
        const scale = Math.min(1, MAX_CANVAS_SIDE / Math.max(natW, natH));
        canvas.width = Math.max(1, Math.round(natW * scale));
        canvas.height = Math.max(1, Math.round(natH * scale));
      }
      setImgLoaded(true);
    };
    img.onerror = () => {
      setLoadError('ไม่สามารถโหลดรูปภาพนี้ได้');
    };
    img.src = activeSourceUrl;
  }, [isOpen, activeSourceUrl]);

  const redrawCanvas = useCallback(
    (includeSelection = true) => {
      const canvas = canvasRef.current;
      const img = imageRef.current;
      if (!canvas || !img || !imgLoaded) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      for (const s of shapes) {
        if (textDraft?.editingTextId && s.id === textDraft.editingTextId) {
          continue; // hide original while inline editor is open
        }
        drawShape(ctx, s, canvas.width, includeSelection && s.type === 'text' && s.id === selectedTextId);
      }
      if (draftShape) {
        drawShape(ctx, draftShape, canvas.width, false);
      }
    },
    [imgLoaded, shapes, draftShape, selectedTextId, textDraft]
  );

  useEffect(() => {
    redrawCanvas(true);
  }, [redrawCanvas]);

  useEffect(() => {
    if (textDraft) {
      requestAnimationFrame(() => textInputRef.current?.focus());
    }
  }, [textDraft]);

  // Delete / Backspace removes currently selected text box (when not typing inside an input)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isTyping || textDraft) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedTextId) {
        e.preventDefault();
        setHistory((h) => [...h.slice(-39), shapes]);
        setRedoHistory([]);
        setShapes((prev) => prev.filter((s) => s.id !== selectedTextId));
        setSelectedTextId(null);
      } else if (e.key === 'Escape' && selectedTextId) {
        setSelectedTextId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedTextId, shapes, textDraft]);

  if (!isOpen) return null;

  const getCanvasPointFromClient = (
    clientX: number,
    clientY: number
  ): { canvasPt: Point; leftPct: number; topPct: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
    return {
      canvasPt: {
        x: (relX / rect.width) * canvas.width,
        y: (relY / rect.height) * canvas.height,
      },
      leftPct: (relX / rect.width) * 100,
      topPct: (relY / rect.height) * 100,
    };
  };

  const hitTestTextBox = (pt: Point): TextShape | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i];
      if (s.type !== 'text') continue;
      const b = getTextBoxBounds(ctx, s, canvas.width);
      if (pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height) {
        return s;
      }
    }
    return null;
  };

  const commitTextDraft = () => {
    if (!textDraft) return;
    const val = textDraft.value.trim();
    if (textDraft.editingTextId) {
      const editId = textDraft.editingTextId;
      if (val) {
        const next = shapes.map((s) =>
          s.id === editId && s.type === 'text' ? { ...s, text: val } : s
        );
        commitShapes(next);
        setSelectedTextId(editId);
      } else {
        commitShapes(shapes.filter((s) => s.id !== editId));
        setSelectedTextId(null);
      }
    } else if (val) {
      const newId = makeShapeId();
      const next: Shape[] = [
        ...shapes,
        {
          id: newId,
          type: 'text',
          color,
          sizeTier: textSizeTier,
          pos: textDraft.canvasPos,
          text: val,
        },
      ];
      commitShapes(next);
      setSelectedTextId(newId);
    }
    setTextDraft(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imgLoaded || saving) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (textDraft) {
      commitTextDraft();
    }

    const { canvasPt, leftPct, topPct } = getCanvasPointFromClient(e.clientX, e.clientY);

    // Check if clicking an existing text box first when text tool is active or clicking directly on a selected text box
    const hitText = hitTestTextBox(canvasPt);
    if (hitText && (tool === 'text' || hitText.id === selectedTextId)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedTextId(hitText.id);
      setColor(hitText.color);
      setTextSizeTier(hitText.sizeTier);
      setDraggingText({
        id: hitText.id,
        offsetX: canvasPt.x - hitText.pos.x,
        offsetY: canvasPt.y - hitText.pos.y,
        snapshotBeforeDrag: shapes,
        moved: false,
      });
      return;
    }

    if (tool === 'text') {
      // Clicking empty area in text mode creates a new text box (or deselects first if one was selected? Keep fast: open new input)
      setSelectedTextId(null);
      setTextDraft({
        canvasPos: canvasPt,
        cssPos: { leftPct: Math.min(78, leftPct), topPct: Math.min(86, topPct) },
        value: '',
      });
      return;
    }

    // Switching to draw another shape clears text selection
    setSelectedTextId(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);

    if (tool === 'pen') {
      setDraftShape({ id: makeShapeId(), type: 'pen', color, size, points: [canvasPt] });
    } else {
      setDraftShape({ id: makeShapeId(), type: tool, color, size, start: canvasPt, end: canvasPt });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { canvasPt } = getCanvasPointFromClient(e.clientX, e.clientY);

    if (draggingText) {
      const nextX = Math.max(4, Math.min(canvas.width - 20, canvasPt.x - draggingText.offsetX));
      const nextY = Math.max(4, Math.min(canvas.height - 20, canvasPt.y - draggingText.offsetY));
      setShapes((prev) =>
        prev.map((s) =>
          s.id === draggingText.id && s.type === 'text'
            ? { ...s, pos: { x: nextX, y: nextY } }
            : s
        )
      );
      if (!draggingText.moved) {
        setDraggingText({ ...draggingText, moved: true });
      }
      return;
    }

    if (!isDrawing || !draftShape) return;

    if (draftShape.type === 'pen') {
      setDraftShape({
        ...draftShape,
        points: [...draftShape.points, canvasPt],
      });
    } else if (draftShape.type !== 'text') {
      setDraftShape({
        ...draftShape,
        end: canvasPt,
      });
    }
  };

  const handlePointerUp = () => {
    if (draggingText) {
      if (draggingText.moved) {
        setHistory((h) => [...h.slice(-39), draggingText.snapshotBeforeDrag]);
        setRedoHistory([]);
      }
      setDraggingText(null);
      return;
    }
    if (!isDrawing || !draftShape) return;
    setIsDrawing(false);
    commitShapes([...shapes, draftShape]);
    setDraftShape(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!imgLoaded || saving) return;
    const { canvasPt } = getCanvasPointFromClient(e.clientX, e.clientY);
    const hitText = hitTestTextBox(canvasPt);
    if (!hitText) return;
    const canvas = canvasRef.current!;
    const leftPct = Math.min(78, (hitText.pos.x / canvas.width) * 100);
    const topPct = Math.min(86, (hitText.pos.y / canvas.height) * 100);
    setSelectedTextId(hitText.id);
    setColor(hitText.color);
    setTextSizeTier(hitText.sizeTier);
    setTextDraft({
      editingTextId: hitText.id,
      canvasPos: hitText.pos,
      cssPos: { leftPct, topPct },
      value: hitText.text,
    });
  };

  const handleColorPick = (hex: string) => {
    setColor(hex);
    if (selectedTextId) {
      const next = shapes.map((s) =>
        s.id === selectedTextId && s.type === 'text' ? { ...s, color: hex } : s
      );
      commitShapes(next);
    }
  };

  const handleTextSizeChange = (tier: TextSizeTier) => {
    setTextSizeTier(tier);
    if (selectedTextId) {
      const next = shapes.map((s) =>
        s.id === selectedTextId && s.type === 'text' ? { ...s, sizeTier: tier } : s
      );
      commitShapes(next);
    }
  };

  const handleDeleteSelectedText = () => {
    if (!selectedTextId) return;
    commitShapes(shapes.filter((s) => s.id !== selectedTextId));
    setSelectedTextId(null);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoHistory((r) => [...r.slice(-39), shapes]);
    setShapes(prev);
    if (selectedTextId && !prev.some((s) => s.id === selectedTextId)) {
      setSelectedTextId(null);
    }
  };

  const handleRedo = () => {
    if (redoHistory.length === 0) return;
    const next = redoHistory[redoHistory.length - 1];
    setRedoHistory((r) => r.slice(0, -1));
    setHistory((h) => [...h.slice(-39), shapes]);
    setShapes(next);
  };

  const handleClear = () => {
    if (shapes.length === 0) return;
    if (!confirm('ล้างเส้นที่วาดทั้งหมดบนรูปนี้ใช่หรือไม่?')) return;
    commitShapes([]);
    setDraftShape(null);
    setTextDraft(null);
    setSelectedTextId(null);
  };

  const handleUseOriginal = () => {
    if (!originalUrl) return;
    setActiveSourceUrl(originalUrl);
    setShapes([]);
    setHistory([]);
    setRedoHistory([]);
    setDraftShape(null);
    setTextDraft(null);
    setSelectedTextId(null);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !imgLoaded) return;

    let finalShapes = shapes;
    if (textDraft) {
      const val = textDraft.value.trim();
      if (textDraft.editingTextId) {
        finalShapes = val
          ? shapes.map((s) =>
              s.id === textDraft.editingTextId && s.type === 'text' ? { ...s, text: val } : s
            )
          : shapes.filter((s) => s.id !== textDraft.editingTextId);
      } else if (val) {
        finalShapes = [
          ...shapes,
          {
            id: makeShapeId(),
            type: 'text',
            color,
            sizeTier: textSizeTier,
            pos: textDraft.canvasPos,
            text: val,
          },
        ];
      }
    }

    setSaving(true);
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Bake cleanly WITHOUT dashed selection border
        for (const s of finalShapes) {
          drawShape(ctx, s, canvas.width, false);
        }
      }

      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
      );
      if (!blob) {
        alert('ไม่สามารถสร้างไฟล์รูปภาพได้');
        return;
      }

      const rawFile = new File([blob], `annotated-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const { file } = await compressImageIfNeeded(rawFile);

      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        onSave(data.url);
        onClose();
      } else {
        alert(data.error || 'อัปโหลดรูปภาพที่วาดไม่สำเร็จ');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการบันทึกรูปภาพ');
    } finally {
      setSaving(false);
    }
  };

  const tools: { id: ToolType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'pen', label: 'ปากกา', icon: Pen },
    { id: 'arrow', label: 'ลูกศร', icon: MoveUpRight },
    { id: 'rect', label: 'สี่เหลี่ยม', icon: Square },
    { id: 'circle', label: 'วงกลม', icon: Circle },
    { id: 'line', label: 'เส้นตรง', icon: Minus },
    { id: 'text', label: 'ข้อความ', icon: Type },
  ];

  const showTextControls = tool === 'text' || Boolean(selectedTextShape);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">วาด / วงจุด / เขียนข้อความลงบนรูปภาพ</h3>
            <p className="text-[11px] text-slate-500">
              หลังวางข้อความแล้ว จับลากย้ายตำแหน่ง เปลี่ยนสี/ขนาด หรือดับเบิลคลิกเพื่อแก้ไขได้ทันที (กรอบเส้นประจะหายไปตอนบันทึก)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center gap-2.5 text-xs">
          {/* Shape Tools */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            {tools.map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (textDraft) commitTextDraft();
                    setTool(t.id);
                    if (t.id !== 'text') setSelectedTextId(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Color Swatches */}
          <div className="flex items-center gap-1.5">
            {COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => handleColorPick(hex)}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-full border-2 transition ${
                  color.toUpperCase() === hex
                    ? 'border-blue-600 scale-110 ring-2 ring-blue-200'
                    : 'border-slate-300 hover:scale-105'
                }`}
                title={`สี ${hex}`}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => handleColorPick(e.target.value)}
              title="เลือกสีเอง"
              className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer bg-white"
            />
          </div>

          {/* Stroke Sizes or Text Size Tiers */}
          {showTextControls ? (
            <div className="flex items-center gap-1 bg-blue-50 p-1 rounded-lg border border-blue-200">
              <span className="text-[11px] font-semibold text-blue-800 px-1">ขนาด:</span>
              {TEXT_SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleTextSizeChange(opt.id)}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                    (selectedTextShape?.sizeTier ?? textSizeTier) === opt.id
                      ? 'bg-blue-600 text-white'
                      : 'text-blue-900 hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {STROKE_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  title={`ความหนา ${s}px`}
                  className={`w-7 h-7 rounded-md border flex items-center justify-center transition ${
                    size === s
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="rounded-full block"
                    style={{
                      width: Math.min(18, Math.max(4, s + 2)),
                      height: Math.min(18, Math.max(4, s + 2)),
                      backgroundColor: color === '#FFFFFF' ? '#475569' : color,
                    }}
                  />
                </button>
              ))}
            </div>
          )}

          {/* Delete selected text box button */}
          {selectedTextShape && (
            <button
              type="button"
              onClick={handleDeleteSelectedText}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-semibold transition"
              title="ลบข้อความที่เลือก (หรือกด Delete / Backspace)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ลบข้อความที่เลือก
            </button>
          )}

          {/* History & Reset */}
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold"
              title="ย้อนกลับ"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoHistory.length === 0}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold"
              title="ทำซ้ำ"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={shapes.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ล้างเส้น
            </button>
            {originalUrl && originalUrl !== activeSourceUrl && (
              <button
                type="button"
                onClick={handleUseOriginal}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ใช้รูปต้นฉบับ
              </button>
            )}
          </div>
        </div>

        {/* Canvas Workspace */}
        <div className="flex-1 overflow-auto bg-slate-800 p-4 flex items-center justify-center min-h-[320px]">
          {loadError ? (
            <div className="text-rose-300 text-sm font-semibold">{loadError}</div>
          ) : (
            <div className="relative inline-block max-w-full">
              {!imgLoaded && (
                <div className="text-slate-300 text-xs py-16 px-20">กำลังโหลดรูปภาพ...</div>
              )}
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onDoubleClick={handleDoubleClick}
                className={`max-w-full max-h-[60vh] w-auto h-auto rounded shadow-2xl bg-white touch-none ${
                  imgLoaded ? 'block' : 'hidden'
                } ${
                  draggingText
                    ? 'cursor-grabbing'
                    : tool === 'text'
                    ? 'cursor-text'
                    : 'cursor-crosshair'
                }`}
              />
              {textDraft && (
                <div
                  style={{
                    left: `${textDraft.cssPos.leftPct}%`,
                    top: `${textDraft.cssPos.topPct}%`,
                  }}
                  className="absolute z-20 flex items-center gap-1 bg-white/95 p-1 rounded-lg shadow-xl border-2 border-blue-600"
                >
                  <input
                    ref={textInputRef}
                    type="text"
                    value={textDraft.value}
                    onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitTextDraft();
                      } else if (e.key === 'Escape') {
                        setTextDraft(null);
                      }
                    }}
                    placeholder="พิมพ์ข้อความแล้วกด Enter"
                    className="px-2 py-1 text-xs font-bold text-slate-900 bg-transparent focus:outline-none min-w-[170px]"
                  />
                  <button
                    type="button"
                    onClick={commitTextDraft}
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-bold"
                  >
                    {textDraft.editingTextId ? 'ตกลง' : 'วาง'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            * เลือก &quot;ข้อความ&quot; → คลิกบนรูปเพื่อพิมพ์ → จับลากย้าย / ดับเบิลคลิกแก้ไข / กด Delete ลบข้อความที่เลือกได้
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !imgLoaded}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึกรูป...' : 'บันทึกรูปที่วาด'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
