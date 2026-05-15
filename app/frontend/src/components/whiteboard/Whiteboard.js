import React, { useState, useRef, useEffect, useCallback } from 'react';
import { getSocket } from '../../utils/socket';

function Whiteboard({ roomId, isHost }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(3);
  const [tool, setTool] = useState('pen');
  const ctxRef = useRef(null);
  const lastPosRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;

    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctxRef.current = ctx;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const socket = getSocket();
    if (socket) {
      socket.on('whiteboard-update', (data) => {
        drawFromData(data);
      });
      socket.on('whiteboard-clear', () => {
        clearCanvas();
      });
    }

    const handleResize = () => {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      tempCanvas.getContext('2d').drawImage(canvas, 0, 0);

      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(tempCanvas, 0, 0);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (socket) {
        socket.off('whiteboard-update');
        socket.off('whiteboard-clear');
      }
    };
  }, [roomId]);

  const drawFromData = (data) => {
    const ctx = ctxRef.current;
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(data.x1, data.y1);
    ctx.lineTo(data.x2, data.y2);
    ctx.strokeStyle = data.color;
    ctx.lineWidth = data.width;
    ctx.stroke();
  };

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX || e.touches[0].clientX) - rect.left,
      y: (e.clientY || e.touches[0].clientY) - rect.top,
    };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    setIsDrawing(true);
    const pos = getPos(e);
    lastPosRef.current = pos;
  };

  const draw = (e) => {
    e.preventDefault();
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!ctx || !lastPosRef.current) return;

    const pos = getPos(e);

    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.lineWidth = tool === 'eraser' ? lineWidth * 4 : lineWidth;
    ctx.stroke();

    const socket = getSocket();
    if (socket && isHost) {
      socket.emit('whiteboard-update', {
        roomId,
        x1: lastPosRef.current.x, y1: lastPosRef.current.y,
        x2: pos.x, y2: pos.y,
        color: tool === 'eraser' ? '#ffffff' : color,
        width: tool === 'eraser' ? lineWidth * 4 : lineWidth,
      });
    }

    lastPosRef.current = pos;
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    lastPosRef.current = null;
  };

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const socket = getSocket();
    if (socket && isHost) {
      socket.emit('whiteboard-clear', { roomId });
    }
  }, [roomId, isHost]);

  const saveAsImage = () => {
    const canvas = canvasRef.current;
    const link = document.createElement('a');
    link.download = `whiteboard-${roomId}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-2 bg-gray-700 border-b border-gray-600">
        <div className="flex gap-1">
          <button onClick={() => setTool('pen')}
            className={`p-2 rounded ${tool === 'pen' ? 'bg-blue-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}>
            <i className="fas fa-pen text-sm"></i>
          </button>
          <button onClick={() => setTool('eraser')}
            className={`p-2 rounded ${tool === 'eraser' ? 'bg-blue-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}>
            <i className="fas fa-eraser text-sm"></i>
          </button>
        </div>

        <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
          className="w-8 h-8 rounded cursor-pointer" />

        <input type="range" min="1" max="20" value={lineWidth} onChange={(e) => setLineWidth(e.target.value)}
          className="w-20" />

        {isHost && (
          <button onClick={clearCanvas} className="p-2 rounded text-gray-300 hover:bg-gray-600">
            <i className="fas fa-trash text-sm"></i>
          </button>
        )}

        <button onClick={saveAsImage} className="p-2 rounded text-gray-300 hover:bg-gray-600">
          <i className="fas fa-download text-sm"></i>
        </button>
      </div>

      <div className="flex-1 relative bg-white">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="absolute inset-0 cursor-crosshair"
        />
      </div>
    </div>
  );
}

export default Whiteboard;
