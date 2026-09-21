import React, { useEffect, useRef, useState, useCallback } from 'react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, writeBatch, getDocs, doc, onSnapshot as docSnapshot } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { Eraser, Pen, Trash2, X, Square, Circle, Minus, Triangle, Highlighter, MousePointer2, Grid, LayoutTemplate, Timer, Dices, Users, Image as ImageIcon, Settings2, Download, MousePointerClick, GripHorizontal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface WhiteboardProps {
  classId: string;
  isTeacher: boolean;
  onClose?: () => void;
  transparent?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  id?: string;
  color: string;
  size: number;
  points: Point[];
  type?: 'pen' | 'rect' | 'circle' | 'line' | 'triangle' | 'highlighter';
}

export default function Whiteboard({ classId, isTeacher, onClose, transparent }: WhiteboardProps) {
  const { profile } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [size, setSize] = useState(3);
  const [tool, setTool] = useState<'pen' | 'eraser' | 'rect' | 'circle' | 'line' | 'triangle' | 'highlighter' | 'laser'>('pen');
  const [bgType, setBgType] = useState<'transparent' | 'green' | 'white' | 'grid' | 'ruled' | 'music'>(transparent ? 'transparent' : 'white');
  
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showClassroomTools, setShowClassroomTools] = useState(false);
  const [laserPos, setLaserPos] = useState<Point | null>(null);

  // Sync state
  useEffect(() => {
    const q = query(
      collection(db, 'liveClasses', classId, 'whiteboardStrokes'),
      orderBy('timestamp', 'asc')
    );
    const unsubStrokes = onSnapshot(q, (snapshot) => {
      const loadedStrokes: Stroke[] = [];
      snapshot.forEach(doc => {
        loadedStrokes.push({ id: doc.id, ...(doc.data() as any) } as Stroke);
      });
      setStrokes(loadedStrokes);
    });

    const unsubClass = docSnapshot(doc(db, 'liveClasses', classId), (docSnap) => {
      if (docSnap.exists()) {
         const data = docSnap.data();
         if (data.whiteboardBgType) {
            setBgType(data.whiteboardBgType);
         }
      }
    });

    return () => {
      unsubStrokes();
      unsubClass();
    };
  }, [classId]);

  const redraw = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (s: Stroke) => {
      if (!s.points) return;
      const validPoints = s.points.filter(p => p != null && typeof p.x === 'number' && typeof p.y === 'number');
      if (validPoints.length === 0) return;
      const pts = validPoints; // alias for safe points
      s = { ...s, points: pts };

      ctx.beginPath();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      
      const type = s.type || 'pen';
      
      if (type === 'highlighter') {
        ctx.globalAlpha = 0.4;
      } else {
        ctx.globalAlpha = 1.0;
      }

      if (type === 'pen' || type === 'highlighter') {
        ctx.moveTo(s.points[0].x * canvas.width, s.points[0].y * canvas.height);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * canvas.width, s.points[i].y * canvas.height);
        }
        ctx.stroke();
      } else if (type === 'rect' && s.points.length >= 2) {
        const startX = s.points[0].x * canvas.width;
        const startY = s.points[0].y * canvas.height;
        const endX = s.points[s.points.length - 1].x * canvas.width;
        const endY = s.points[s.points.length - 1].y * canvas.height;
        ctx.strokeRect(startX, startY, endX - startX, endY - startY);
      } else if (type === 'circle' && s.points.length >= 2) {
        const startX = s.points[0].x * canvas.width;
        const startY = s.points[0].y * canvas.height;
        const endX = s.points[s.points.length - 1].x * canvas.width;
        const endY = s.points[s.points.length - 1].y * canvas.height;
        const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
        ctx.arc(startX, startY, radius, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (type === 'line' && s.points.length >= 2) {
        const startX = s.points[0].x * canvas.width;
        const startY = s.points[0].y * canvas.height;
        const endX = s.points[s.points.length - 1].x * canvas.width;
        const endY = s.points[s.points.length - 1].y * canvas.height;
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      } else if (type === 'triangle' && s.points.length >= 2) {
        const startX = s.points[0].x * canvas.width;
        const startY = s.points[0].y * canvas.height;
        const endX = s.points[s.points.length - 1].x * canvas.width;
        const endY = s.points[s.points.length - 1].y * canvas.height;
        ctx.moveTo(startX, endY);
        ctx.lineTo(startX + (endX - startX) / 2, startY);
        ctx.lineTo(endX, endY);
        ctx.closePath();
        ctx.stroke();
      }
    };

    strokes.forEach(drawStroke);

    if (currentPoints.length > 0 && tool !== 'laser') {
      drawStroke({
        color: tool === 'eraser' ? '#ffffff' : color,
        type: (tool === 'eraser' || tool === 'pen') ? 'pen' : tool as any,
        size: tool === 'eraser' ? size * 5 : size,
        points: currentPoints
      });
    }
    
    // Draw Laser
    if (laserPos) {
       ctx.beginPath();
       ctx.fillStyle = '#EF4444';
       ctx.globalAlpha = 0.8;
       ctx.arc(laserPos.x * canvas.width, laserPos.y * canvas.height, 6, 0, 2 * Math.PI);
       ctx.fill();
       ctx.beginPath();
       ctx.fillStyle = '#EF4444';
       ctx.globalAlpha = 0.3;
       ctx.arc(laserPos.x * canvas.width, laserPos.y * canvas.height, 12, 0, 2 * Math.PI);
       ctx.fill();
    }
    
    ctx.globalAlpha = 1.0;
  }, [strokes, currentPoints, color, size, tool, laserPos]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        canvasRef.current.width = clientWidth;
        canvasRef.current.height = clientHeight;
        redraw();
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize(); // Initial size

    return () => window.removeEventListener('resize', handleResize);
  }, [redraw]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    let clientX, clientY;
    
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height
    };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isTeacher) return;
    if (tool === 'laser') {
      setLaserPos(getPos(e));
      return;
    }
    setIsDrawing(true);
    setCurrentPoints([getPos(e)]);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isTeacher) return;
    if (tool === 'laser') {
      setLaserPos(getPos(e));
      return;
    }
    if (!isDrawing) return;

    if (tool === 'pen' || tool === 'eraser' || tool === 'highlighter') {
      setCurrentPoints(prev => [...prev, getPos(e)]);
    } else {
      setCurrentPoints(prev => prev.length > 0 ? [prev[0], getPos(e)] : [getPos(e)]);
    }
  };

  const handleEnd = async () => {
    if (!isTeacher) return;
    if (tool === 'laser') {
      setLaserPos(null);
      return;
    }
    if (!isDrawing) return;
    
    setIsDrawing(false);
    
    if (currentPoints.length > 0) {
      const finalColor = tool === 'eraser' ? '#ffffff' : color;
      const finalSize = tool === 'eraser' ? size * 5 : size;
      const finalType = (tool === 'eraser' || tool === 'pen') ? 'pen' : tool;

      try {
        await addDoc(collection(db, 'liveClasses', classId, 'whiteboardStrokes'), {
          color: finalColor,
          size: finalSize,
          points: currentPoints,
          type: finalType,
          timestamp: serverTimestamp()
        });
      } catch (err) {
        console.error("Failed to save stroke", err);
      }
    }
    setCurrentPoints([]);
  };

  const clearBoard = async () => {
    if (!isTeacher) return;
    try {
      const { collection, getDocs, writeBatch, doc } = await import('firebase/firestore');
      const strokesRef = collection(db, 'liveClasses', classId, 'whiteboardStrokes');
      const snapshot = await getDocs(strokesRef);
      
      // Batch delete all strokes
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();

      // Also clear local state
      setStrokes([]);
      
    } catch (e) {
      console.error("Failed to clear whiteboard", e);
    }
  };
  
  const changeBg = async (bg: string) => {
     setBgType(bg as any);
     setShowToolsMenu(false);
     if (!isTeacher) return;
     try {
      const { updateDoc, doc } = await import('firebase/firestore');
      await updateDoc(doc(db, 'liveClasses', classId), {
        whiteboardBgType: bg
      });
     } catch (e) {
       console.error("Failed to change bg", e);
     }
  };

  const colors = ['#000000', '#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#F97316'];
  
  const bgClasses = {
    green: 'bg-[#7AC142]',
    white: 'bg-white',
    grid: 'bg-white bg-[linear-gradient(to_right,#e5e7eb_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb_1px,transparent_1px)] bg-[size:24px_24px]',
    ruled: 'bg-white bg-[linear-gradient(transparent_31px,#cbd5e1_32px)] bg-[size:100%_32px]',
    music: 'bg-white bg-[linear-gradient(transparent_9px,#000_10px,transparent_11px,transparent_19px,#000_20px,transparent_21px,transparent_29px,#000_30px,transparent_31px,transparent_39px,#000_40px,transparent_41px,transparent_49px,#000_50px,transparent_51px)] bg-[size:100%_100px]'
  };

  return (
    <div className={`absolute inset-0 z-30 flex flex-col ${bgClasses[bgType]} transition-colors duration-300`} ref={containerRef}>
      <canvas
        ref={canvasRef}
        onPointerDown={handleStart as any}
        onPointerMove={handleMove as any}
        onPointerUp={handleEnd}
        onPointerCancel={handleEnd}
        onPointerOut={handleEnd}
        className={`flex-1 w-full h-full ${isTeacher ? (tool === 'laser' ? 'cursor-none' : 'cursor-crosshair') : 'cursor-default'}`}
        style={{ touchAction: 'none' }}
      />

      {isTeacher && (
        <motion.div 
          drag
          dragMomentum={false}
          dragConstraints={containerRef}
          initial={{ y: -100 }}
          animate={{ y: 0 }}
          className="absolute top-20 left-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-border p-3 flex flex-wrap justify-center items-center gap-2 z-40 max-w-[90%] md:max-w-max cursor-move pointer-events-auto"
          style={{ touchAction: 'none' }}
        >
          <div className="flex items-center gap-1 cursor-move mr-2 text-ink3 hover:text-ink"><GripHorizontal className="w-5 h-5" /></div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTool('pen')}
              className={`p-2 rounded-xl transition-colors ${tool === 'pen' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Pen"
            >
              <Pen className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('highlighter')}
              className={`p-2 rounded-xl transition-colors ${tool === 'highlighter' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Highlighter"
            >
              <Highlighter className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('laser')}
              className={`p-2 rounded-xl transition-colors ${tool === 'laser' ? 'bg-red-100 text-red-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Laser Pointer"
            >
              <MousePointer2 className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('eraser')}
              className={`p-2 rounded-xl transition-colors ${tool === 'eraser' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Eraser"
            >
              <Eraser className="w-5 h-5" />
            </button>
          </div>
          
          <div className="w-px h-8 bg-border mx-1"></div>
          
          <div className="flex items-center gap-1 hidden sm:flex">
            <button
              onClick={() => setTool('rect')}
              className={`p-2 rounded-xl transition-colors ${tool === 'rect' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Rectangle"
            >
              <Square className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('circle')}
              className={`p-2 rounded-xl transition-colors ${tool === 'circle' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Circle"
            >
              <Circle className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('triangle')}
              className={`p-2 rounded-xl transition-colors ${tool === 'triangle' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Triangle"
            >
              <Triangle className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTool('line')}
              className={`p-2 rounded-xl transition-colors ${tool === 'line' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-surface2 text-ink3'}`}
              title="Line"
            >
              <Minus className="w-5 h-5" />
            </button>
          </div>

          <div className="w-px h-8 bg-border mx-1 hidden sm:block"></div>

          {(tool === 'pen' || tool === 'highlighter' || tool === 'rect' || tool === 'circle' || tool === 'triangle' || tool === 'line') && (
            <div className="flex items-center gap-1">
              {colors.map(c => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c ? 'scale-125 border-white shadow-md' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}

          <div className="w-px h-8 bg-border mx-1"></div>

          <div className="flex items-center gap-2">
            <input 
              type="range" 
              min="1" 
              max="20" 
              value={size} 
              onChange={e => setSize(Number(e.target.value))}
              className="w-16 sm:w-24 accent-indigo-600"
            />
          </div>

          <div className="w-px h-8 bg-border mx-1"></div>
          
          <div className="flex items-center gap-1">
             <button
               onClick={() => setShowToolsMenu(!showToolsMenu)}
               className="p-2 hover:bg-surface2 rounded-xl transition-colors text-ink3"
               title="Templates & Backgrounds"
             >
               <LayoutTemplate className="w-5 h-5" />
             </button>
             <button
               onClick={() => setShowClassroomTools(!showClassroomTools)}
               className="p-2 hover:bg-surface2 rounded-xl transition-colors text-ink3 hidden sm:block"
               title="Classroom Tools"
             >
               <MousePointerClick className="w-5 h-5" />
             </button>
             <button
               onClick={clearBoard}
               className="p-2 hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors text-ink3"
               title="Clear Board"
             >
               <Trash2 className="w-5 h-5" />
             </button>
          </div>
          
          {onClose && (
            <>
              <div className="w-px h-8 bg-border mx-1"></div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-surface2 rounded-xl transition-colors text-ink3"
                title="Close Whiteboard"
              >
                <X className="w-5 h-5" />
              </button>
            </>
          )}
        </motion.div>
      )}

      {/* Floating Menus */}
      <AnimatePresence>
         {isTeacher && showToolsMenu && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute top-40 right-4 sm:right-auto sm:left-1/2 sm:translate-x-32 bg-white rounded-2xl shadow-xl border border-border p-4 z-50 w-48"
            >
               <h4 className="text-xs font-bold uppercase tracking-widest text-ink3 mb-3">Templates</h4>
               <div className="space-y-1">
                  <button onClick={() => changeBg('transparent')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='transparent'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Transparent Overlay</button>
                  <button onClick={() => changeBg('green')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='green'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Greenboard</button>
                  <button onClick={() => changeBg('white')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='white'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Blank White</button>
                  <button onClick={() => changeBg('grid')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='grid'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Grid Paper</button>
                  <button onClick={() => changeBg('ruled')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='ruled'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Ruled Lines</button>
                  <button onClick={() => changeBg('music')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${bgType==='music'?'bg-indigo-50 text-indigo-600':'hover:bg-surface2'}`}>Music Sheet</button>
               </div>
            </motion.div>
         )}
         
         {isTeacher && showClassroomTools && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute top-40 right-4 sm:right-auto sm:left-1/2 sm:translate-x-48 bg-white rounded-2xl shadow-xl border border-border p-4 z-50 w-56"
            >
               <h4 className="text-xs font-bold uppercase tracking-widest text-ink3 mb-3">Classroom Tools</h4>
               <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => alert("EasiNote: Spotlight feature active!")} className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-surface2 transition-colors">
                     <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600"><Settings2 className="w-5 h-5" /></div>
                     <span className="text-[10px] font-bold">Spotlight</span>
                  </button>
                  <button onClick={() => alert("EasiNote: Random Student Picker active!")} className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-surface2 transition-colors">
                     <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600"><Users className="w-5 h-5" /></div>
                     <span className="text-[10px] font-bold">Picker</span>
                  </button>
                  <button onClick={() => alert("EasiNote: Timer active!")} className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-surface2 transition-colors">
                     <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-600"><Timer className="w-5 h-5" /></div>
                     <span className="text-[10px] font-bold">Timer</span>
                  </button>
                  <button onClick={() => alert("EasiNote: Dice Toss active!")} className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-surface2 transition-colors">
                     <div className="w-10 h-10 rounded-full bg-pink-50 flex items-center justify-center text-pink-600"><Dices className="w-5 h-5" /></div>
                     <span className="text-[10px] font-bold">Dice</span>
                  </button>
               </div>
            </motion.div>
         )}
      </AnimatePresence>

      <div className="absolute top-20 left-4 bg-white/90 backdrop-blur-sm px-4 py-2 rounded-xl font-bold text-sm text-indigo-700 shadow-lg flex items-center gap-2 border border-indigo-200 z-40 hidden sm:flex">
        <Pen className="w-4 h-4" />
        EasiNote 3 Board
      </div>
      
      {!isTeacher && onClose && (
         <button onClick={onClose} className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm p-2 rounded-xl text-ink hover:bg-white shadow-lg transition-colors z-50">
           <X className="w-5 h-5" />
         </button>
      )}
    </div>
  );
}
