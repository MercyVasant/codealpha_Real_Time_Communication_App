import { useRef } from 'react';
import { useWhiteboard } from '../hooks/useWhiteboard';

const Whiteboard = ({ socket, roomId }) => {
  const canvasRef = useRef(null);
  const {
    tool, setTool,
    color, setColor,
    lineWidth, setLineWidth,
    undo, clear,
    onPointerDown, onPointerMove, onPointerUp,
    TOOLS, COLORS,
  } = useWhiteboard(canvasRef, socket, roomId);

  return (
    <div className="whiteboard-container">
      <div className="whiteboard-toolbar">
        {/* Tools */}
        {Object.entries(TOOLS).map(([key, val]) => (
          <button
            key={val}
            id={`wb-tool-${val}`}
            className={`tool-btn ${tool === val ? 'active' : ''}`}
            onClick={() => setTool(val)}
            title={key.charAt(0) + key.slice(1).toLowerCase()}
          >
            {{ pen: '✏️', eraser: '⬜', line: '📏', rect: '▭', circle: '⭕' }[val]}
          </button>
        ))}

        <div style={{ width: 1, height: 24, background: 'var(--border)', margin: '0 4px' }} />

        {/* Colors */}
        {COLORS.map((c) => (
          <button
            key={c}
            className={`color-swatch ${color === c ? 'active' : ''}`}
            style={{ background: c, border: c === '#ffffff' ? '2px solid var(--border)' : undefined }}
            onClick={() => setColor(c)}
            title={c}
            id={`wb-color-${c.replace('#', '')}`}
          />
        ))}

        <div style={{ width: 1, height: 24, background: 'var(--border)', margin: '0 4px' }} />

        {/* Stroke width */}
        <input
          type="range"
          id="wb-size"
          min={1}
          max={24}
          value={lineWidth}
          onChange={(e) => setLineWidth(Number(e.target.value))}
          style={{ width: 64, accentColor: 'var(--primary)' }}
          title={`Stroke size: ${lineWidth}px`}
        />
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', minWidth: 24 }}>{lineWidth}px</span>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          <button id="wb-undo" className="tool-btn" onClick={undo} title="Undo">↩️</button>
          <button id="wb-clear" className="tool-btn" onClick={clear} title="Clear all">🗑️</button>
        </div>
      </div>

      <div className="whiteboard-canvas-wrapper"
        style={{ cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}
      >
        <canvas
          ref={canvasRef}
          id="whiteboard-canvas"
          onMouseDown={onPointerDown}
          onMouseMove={onPointerMove}
          onMouseUp={onPointerUp}
          onMouseLeave={onPointerUp}
          onTouchStart={(e) => { e.preventDefault(); onPointerDown(e); }}
          onTouchMove={(e) => { e.preventDefault(); onPointerMove(e); }}
          onTouchEnd={onPointerUp}
        />
      </div>
    </div>
  );
};

export default Whiteboard;
