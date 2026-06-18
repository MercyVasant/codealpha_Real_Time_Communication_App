import { useEffect, useRef, useCallback, useState } from 'react';

const COLORS = ['#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#7c3aed', '#ec4899', '#ffffff'];
const TOOLS = { PEN: 'pen', ERASER: 'eraser', LINE: 'line', RECT: 'rect', CIRCLE: 'circle' };

export const useWhiteboard = (canvasRef, socket, roomId) => {
  const [tool, setTool] = useState(TOOLS.PEN);
  const [color, setColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);
  const strokesRef = useRef([]); // Full history for undo
  const currentStrokeRef = useRef([]);
  const startPos = useRef({ x: 0, y: 0 });
  const snapshotRef = useRef(null); // For shape preview

  const getCtx = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  }, [canvasRef]);

  const getPos = useCallback((e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }, []);

  const drawStroke = useCallback((ctx, stroke) => {
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === TOOLS.PEN || stroke.tool === TOOLS.ERASER) {
      if (stroke.tool === TOOLS.ERASER) ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      stroke.points.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    } else if (stroke.tool === TOOLS.LINE && stroke.points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      ctx.lineTo(stroke.points[1].x, stroke.points[1].y);
      ctx.stroke();
    } else if (stroke.tool === TOOLS.RECT && stroke.points.length >= 2) {
      const [s, e] = stroke.points;
      ctx.strokeRect(s.x, s.y, e.x - s.x, e.y - s.y);
    } else if (stroke.tool === TOOLS.CIRCLE && stroke.points.length >= 2) {
      const [s, e] = stroke.points;
      const r = Math.sqrt(Math.pow(e.x - s.x, 2) + Math.pow(e.y - s.y, 2));
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, 2 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }, []);

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokesRef.current.forEach((s) => drawStroke(ctx, s));
  }, [getCtx, drawStroke, canvasRef]);

  // ── Canvas resize ──────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = width || 800;
      canvas.height = height || 600;
      redrawAll();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement);
    return () => ro.disconnect();
  }, [canvasRef, redrawAll]);

  // ── Drawing event handlers ─────────────────────────────────────────────────
  const onPointerDown = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getPos(e, canvas);
    setIsDrawing(true);
    startPos.current = pos;
    currentStrokeRef.current = [pos];

    if (tool === TOOLS.PEN || tool === TOOLS.ERASER) {
      const ctx = getCtx();
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }

    // Snapshot for shape preview
    if ([TOOLS.LINE, TOOLS.RECT, TOOLS.CIRCLE].includes(tool)) {
      const ctx = getCtx();
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
  }, [tool, getCtx, getPos, canvasRef]);

  const onPointerMove = useCallback((e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    const pos = getPos(e, canvas);

    if (tool === TOOLS.PEN || tool === TOOLS.ERASER) {
      currentStrokeRef.current.push(pos);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (tool === TOOLS.ERASER) ctx.globalCompositeOperation = 'destination-out';
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      ctx.restore();

      // Emit incremental draw data
      socket?.emit('whiteboard-draw', {
        roomId,
        drawData: { tool, color, lineWidth, points: [currentStrokeRef.current.at(-2) || pos, pos] },
      });
    } else {
      // Shape preview
      if (snapshotRef.current) ctx.putImageData(snapshotRef.current, 0, 0);
      const preview = { tool, color, lineWidth, points: [startPos.current, pos] };
      drawStroke(ctx, preview);
    }
  }, [isDrawing, tool, color, lineWidth, socket, roomId, getCtx, getPos, drawStroke, canvasRef]);

  const onPointerUp = useCallback((e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getPos(e, canvas);
    setIsDrawing(false);

    const stroke = {
      tool,
      color,
      lineWidth,
      points: [TOOLS.PEN, TOOLS.ERASER].includes(tool)
        ? currentStrokeRef.current
        : [startPos.current, pos],
    };

    strokesRef.current.push(stroke);

    if ([TOOLS.LINE, TOOLS.RECT, TOOLS.CIRCLE].includes(tool)) {
      // Emit final shape
      socket?.emit('whiteboard-draw', { roomId, drawData: stroke });
    }

    currentStrokeRef.current = [];
    snapshotRef.current = null;
  }, [isDrawing, tool, color, lineWidth, socket, roomId, getPos, canvasRef]);

  // ── Undo ───────────────────────────────────────────────────────────────────
  const undo = useCallback(() => {
    strokesRef.current.pop();
    redrawAll();
    socket?.emit('whiteboard-undo', { roomId, strokes: strokesRef.current });
  }, [redrawAll, socket, roomId]);

  // ── Clear ──────────────────────────────────────────────────────────────────
  const clear = useCallback(() => {
    strokesRef.current = [];
    redrawAll();
    socket?.emit('whiteboard-clear', { roomId });
  }, [redrawAll, socket, roomId]);

  // ── Receive remote draw events ─────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onDraw = ({ drawData }) => {
      const ctx = getCtx();
      if (!ctx) return;
      if (drawData.points.length < 2) return;

      if (drawData.tool === TOOLS.PEN || drawData.tool === TOOLS.ERASER) {
        ctx.save();
        ctx.strokeStyle = drawData.color;
        ctx.lineWidth = drawData.lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (drawData.tool === TOOLS.ERASER) ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(drawData.points[0].x, drawData.points[0].y);
        ctx.lineTo(drawData.points[1].x, drawData.points[1].y);
        ctx.stroke();
        ctx.restore();
        strokesRef.current.push(drawData);
      } else {
        strokesRef.current.push(drawData);
        redrawAll();
      }
    };

    const onClear = () => {
      strokesRef.current = [];
      redrawAll();
    };

    const onUndo = ({ strokes }) => {
      strokesRef.current = strokes;
      redrawAll();
    };

    socket.on('whiteboard-draw', onDraw);
    socket.on('whiteboard-clear', onClear);
    socket.on('whiteboard-undo', onUndo);

    return () => {
      socket.off('whiteboard-draw', onDraw);
      socket.off('whiteboard-clear', onClear);
      socket.off('whiteboard-undo', onUndo);
    };
  }, [socket, getCtx, redrawAll]);

  return {
    tool, setTool,
    color, setColor,
    lineWidth, setLineWidth,
    isDrawing,
    undo, clear,
    onPointerDown, onPointerMove, onPointerUp,
    TOOLS, COLORS,
  };
};
