/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Palette, 
  Eraser, 
  Trash2, 
  Play, 
  Users, 
  Trophy, 
  RotateCcw, 
  CheckCircle2, 
  Timer,
  ChevronRight,
  Eye,
  Brush,
  User,
  Volume2,
  VolumeX
} from 'lucide-react';

// --- Constants & Types ---

const WORD_BANK = [
  "Elephant", "Pizza", "Dancing", "Toothbrush", "Sunflower", "Rollerblading", "Penguin", "Burger", 
  "Sleeping", "Umbrella", "Jellyfish", "Taco", "Running", "Telescope", "Giraffe", "Cupcake", 
  "Swimming", "Lighthouse", "Kangaroo", "Donut", "Jumping", "Camera", "Octopus", "Sushi", 
  "Climbing", "Guitar", "Panda", "Watermelon", "Flying", "Toaster", "Parrot", "Popcorn", 
  "Biking", "Robot", "Zebra", "Ice cream", "Sneezing", "Campfire", "Butterfly", "Singing", 
  "Clock", "Koala", "Hot dog", "Painting", "Key", "Turtle", "Chocolate", "Laughing", "Mirror",
  "Airplane", "Banana", "Cactus", "Dragon", "Earth", "Fire", "Ghost", "Hammer", "Island", "Joker",
  "Moon", "Rainbow", "Spaceship", "Treasure", "Wizard", "Yoga", "Zip line", "Anchor", "Balloon"
];

const COLORS = [
  { name: 'Black', hex: '#000000' },
  { name: 'Electric Blue', hex: '#2563eb' },
  { name: 'Neon Pink', hex: '#db2777' },
  { name: 'Sunshine Yellow', hex: '#eab308' },
  { name: 'Lime Green', hex: '#65a30d' },
  { name: 'Bright Orange', hex: '#ea580c' },
  { name: 'Purple', hex: '#9333ea' },
  { name: 'Red', hex: '#dc2626' },
];

const BRUSH_SIZES = [
  { label: 'S', size: 3 },
  { label: 'M', size: 8 },
  { label: 'L', size: 16 },
];

/**
 * Robust Synthesized Sound Engine
 */
const playSound = (type: 'start' | 'success' | 'clutch' | 'timeout' | 'win' | 'click', isMuted: boolean) => {
  if (isMuted || typeof window === 'undefined') return;
  
  const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
  if (!AudioContextClass) return;
  
  const ctx = new AudioContextClass();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  const now = ctx.currentTime;
  
  switch(type) {
    case 'start':
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
      break;
    case 'success':
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
      break;
    case 'clutch':
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(880.00, now + 0.05);
      osc.frequency.setValueAtTime(1046.50, now + 0.1);
      osc.frequency.setValueAtTime(1318.51, now + 0.15);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
      break;
    case 'timeout':
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(55, now + 0.6);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.6);
      break;
    case 'win':
      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(261.63, now); // C4
      osc2.connect(gain);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 1.2);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 1.2);
      osc2.stop(now + 1.2);
      break;
    case 'click':
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
      break;
  }
};

type GameState = 'SETUP' | 'LOBBY' | 'SHOW_WORD' | 'DRAWING' | 'GAME_OVER';

interface Player {
  id: number;
  name: string;
  score: number;
}

// --- Components ---

export default function App() {
  // Game State
  const [gameState, setGameState] = useState<GameState>('SETUP');
  const [players, setPlayers] = useState<Player[]>([
    { id: 1, name: 'Player 1', score: 0 },
    { id: 2, name: 'Player 2', score: 0 },
  ]);
  const [numRounds, setNumRounds] = useState(3);
  const [currentRound, setCurrentRound] = useState(1);
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [currentWord, setCurrentWord] = useState('');
  const [timer, setTimer] = useState(60);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Drawing State
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [brushColor, setBrushColor] = useState(COLORS[0].hex);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].size);
  const [isEraser, setIsEraser] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  // --- Logic ---

  const startGame = () => {
    playSound('start', isMuted);
    setCurrentRound(1);
    setCurrentPlayerIdx(0);
    setPlayers(players.map(p => ({ ...p, score: 0 })));
    prepareTurn();
  };

  const prepareTurn = () => {
    const randomWord = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
    setCurrentWord(randomWord);
    setGameState('LOBBY');
    setTimer(60);
    setIsTimerActive(false);
  };

  const startShowingWord = () => {
    playSound('click', isMuted);
    setGameState('SHOW_WORD');
  };

  const startDrawing = () => {
    playSound('start', isMuted);
    setGameState('DRAWING');
    setIsTimerActive(true);
  };

  const handleCorrectGuess = () => {
    if (timer < 10) playSound('clutch', isMuted);
    else playSound('success', isMuted);
    
    const updatedPlayers = [...players];
    updatedPlayers[currentPlayerIdx].score += 10;
    setPlayers(updatedPlayers);
    nextTurn();
  };

  const nextTurn = () => {
    setIsTimerActive(false);
    if (currentPlayerIdx < players.length - 1) {
      setCurrentPlayerIdx(currentPlayerIdx + 1);
      prepareTurn();
    } else if (currentRound < numRounds) {
      setCurrentRound(currentRound + 1);
      setCurrentPlayerIdx(0);
      prepareTurn();
    } else {
      playSound('win', isMuted);
      setGameState('GAME_OVER');
    }
  };

  // Timer Effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerActive && timer > 0) {
      interval = setInterval(() => {
        setTimer(t => t - 1);
      }, 1000);
    } else if (timer === 0 && isTimerActive) {
      setIsTimerActive(false);
      playSound('timeout', isMuted);
      // Timeout - no points
      setTimeout(() => nextTurn(), 2000);
    }
    return () => clearInterval(interval);
  }, [isTimerActive, timer, isMuted]);

  // Canvas Drawing Logic
  const startDrawingOnCanvas = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const drawOnCanvas = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.strokeStyle = isEraser ? '#ffffff' : brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawingOnCanvas = () => {
    setIsDrawing(false);
  };

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const clearCanvas = () => {
    playSound('click', isMuted);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Resize canvas handler
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || gameState !== 'DRAWING') return;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        // We need to save the drawing data before resizing as resizing clears the canvas
        const tempCtx = canvas.getContext('2d');
        const tempImage = tempCtx ? canvas.toDataURL() : null;
        
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        
        if (tempImage) {
          const img = new Image();
          img.src = tempImage;
          img.onload = () => {
            canvas.getContext('2d')?.drawImage(img, 0, 0);
          };
        }
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [gameState]);

  // --- Render Helpers ---

  const renderSetup = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md w-full bg-white rounded-3xl border-4 border-black neo-shadow-lg p-8 relative"
    >
      <button 
        onClick={() => setIsMuted(!isMuted)}
        className="absolute top-6 right-6 p-2 rounded-xl border-4 border-black neo-shadow active-neo text-indigo-900 bg-white"
        title={isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>

      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 bg-pink-500 rounded-full border-4 border-black flex items-center justify-center neo-shadow text-3xl">
          ✏️
        </div>
        <h1 className="text-4xl font-black text-indigo-900 tracking-tighter uppercase italic">Doodle Dash!</h1>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-xs font-black text-indigo-900/50 mb-2 uppercase tracking-widest italic">
            Entry List
          </label>
          <div className="space-y-3">
            {players.map((player, idx) => (
              <div key={player.id} className="relative group">
                <input
                  type="text"
                  value={player.name}
                  onChange={(e) => {
                    const newPlayers = [...players];
                    newPlayers[idx].name = e.target.value;
                    setPlayers(newPlayers);
                  }}
                  className="w-full bg-white border-4 border-black rounded-xl px-4 py-3 pl-11 font-bold text-indigo-900 focus:outline-none transition-all focus:translate-x-1 focus:translate-y-1 focus:shadow-none neo-shadow"
                  placeholder={`Player ${idx + 1} Name`}
                />
                <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-900" />
              </div>
            ))}
            {players.length < 4 && (
              <button 
                onClick={() => setPlayers([...players, { id: Date.now(), name: `Player ${players.length + 1}`, score: 0 }])}
                className="text-sm font-black text-pink-600 hover:text-pink-700 transition-colors flex items-center gap-1 uppercase italic"
              >
                + Add Member
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-black text-indigo-900/50 mb-2 uppercase tracking-widest italic">
            Round Count
          </label>
          <div className="flex gap-4">
            {[3, 5, 10].map(n => (
              <button
                key={n}
                onClick={() => setNumRounds(n)}
                className={`flex-1 py-2 rounded-xl border-4 border-black font-black transition-all active-neo ${
                  numRounds === n 
                  ? 'bg-yellow-400 text-black neo-shadow' 
                  : 'bg-white text-indigo-900/40 hover:bg-slate-50'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={startGame}
          className="w-full bg-indigo-600 text-white font-black py-5 rounded-2xl border-4 border-black neo-shadow-lg active-neo transition-all flex items-center justify-center gap-2 text-2xl uppercase italic tracking-tight"
        >
          <Play size={24} fill="currentColor" /> Let's Go!
        </button>
      </div>
    </motion.div>
  );

  const renderLobby = () => (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-lg w-full text-center"
    >
      <div className="bg-white rounded-[40px] border-4 border-black neo-shadow-lg p-10 mb-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-4 bg-indigo-600" />
        <h2 className="text-sm font-black text-indigo-900/40 mb-6 uppercase tracking-[0.2em] italic">Round {currentRound} of {numRounds}</h2>
        
        <div className="w-24 h-24 bg-pink-500 text-white rounded-full border-4 border-black neo-shadow flex items-center justify-center mx-auto mb-8 text-4xl">
          🎨
        </div>
        
        <h1 className="text-5xl font-black text-indigo-900 mb-6 tracking-tighter leading-tight italic uppercase">
          {players[currentPlayerIdx].name}<br/>is Up!
        </h1>
        
        <div className="bg-blue-50 border-4 border-black p-4 rounded-2xl mb-10 italic neo-shadow text-indigo-800">
          "Everyone else, look away! {players[currentPlayerIdx].name} needs to see the secret word."
        </div>
        
        <button
          onClick={startShowingWord}
          className="w-full bg-indigo-900 text-white font-black py-5 rounded-2xl border-4 border-black neo-shadow-lg active-neo transition-all flex items-center justify-center gap-3 text-2xl uppercase tracking-tight"
        >
          <Eye size={24} /> Reveal Word
        </button>
      </div>
    </motion.div>
  );

  const renderShowWord = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-lg w-full text-center"
    >
      <div className="bg-yellow-300 rounded-[40px] border-4 border-black neo-shadow-lg p-12 text-indigo-900 relative">
        <div className="absolute -top-6 -right-6 w-20 h-20 bg-pink-500 rounded-full border-4 border-black neo-shadow flex items-center justify-center text-3xl animate-bounce">
          🤫
        </div>
        <h2 className="text-xl font-black opacity-60 mb-6 uppercase tracking-widest italic">Secret Word:</h2>
        <h1 className="text-7xl font-black mb-12 tracking-tighter uppercase italic">{currentWord}</h1>
        
        <button
          onClick={startDrawing}
          className="w-full bg-white text-indigo-900 border-4 border-black font-black py-6 rounded-2xl neo-shadow-lg active-neo transition-all text-2xl flex items-center justify-center gap-3 uppercase tracking-tight"
        >
          I'm Ready! <ChevronRight size={28} />
        </button>
      </div>
    </motion.div>
  );

  const renderDrawing = () => {
    const isRed = timer <= 10;
    
    return (
      <div className="flex flex-col flex-1 w-full max-w-5xl mx-auto p-4 gap-6 overflow-hidden">
        {/* Header HUD - Artistic Flair Style */}
        <header className="flex justify-between items-center bg-white border-4 border-black p-4 px-8 rounded-3xl neo-shadow-lg">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className="w-10 h-10 bg-slate-50 border-2 border-black rounded-xl flex items-center justify-center neo-shadow active-neo"
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <div>
              <h1 className="text-xs font-black text-gray-500 uppercase italic tracking-tighter">Artist</h1>
              <p className="text-2xl font-black text-indigo-900 uppercase italic">{players[currentPlayerIdx].name}</p>
            </div>
          </div>

          <div className="flex gap-6">
            <div className="bg-white border-4 border-black p-2 px-6 rounded-2xl neo-shadow flex flex-col items-center">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Round</span>
              <span className="text-xl font-black text-indigo-600 font-fredoka">{currentRound.toString().padStart(2, '0')} / {numRounds.toString().padStart(2, '0')}</span>
            </div>
            <div className={`border-4 border-black p-2 px-6 rounded-2xl flex flex-col items-center neo-shadow-pink transition-all ${isRed ? 'bg-red-50' : 'bg-white'}`}>
              <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Time Left</span>
              <span className={`text-xl font-black font-mono ${isRed ? 'text-red-500 animate-pulse' : 'text-pink-600'}`}>
                0:{timer.toString().padStart(2, '0')}
              </span>
            </div>
          </div>
        </header>

        {/* Main Game Grid */}
        <main className="flex-1 grid grid-cols-12 gap-6 min-h-0">
          {/* Left Sidebar: Leaderboard */}
          <aside className="col-span-3 flex flex-col gap-4">
            <div className="bg-white border-4 border-black p-5 rounded-[32px] neo-shadow-blue flex-1 overflow-hidden flex flex-col">
              <h2 className="text-lg font-black mb-4 border-b-4 border-black pb-2 uppercase tracking-wide italic text-indigo-900">Leaderboard</h2>
              <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar">
                {players.sort((a,b) => b.score - a.score).map((p, idx) => (
                  <div 
                    key={p.id} 
                    className={`flex items-center justify-between p-3 rounded-xl border-2 transition-all ${
                      idx === 0 ? 'bg-blue-50 border-blue-400' : 'border-transparent opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-full border-2 border-black flex items-center justify-center font-black text-sm ${
                        idx === 0 ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'
                      }`}>
                        {idx + 1}
                      </span>
                      <span className="font-bold text-indigo-900 text-sm truncate max-w-[80px]">{p.name}</span>
                    </div>
                    <span className="font-black text-lg">{p.score}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-indigo-900 text-white border-4 border-black p-4 rounded-3xl neo-shadow text-center">
              <p className="text-[10px] uppercase font-black text-indigo-300 mb-1 tracking-widest">Currently At Work</p>
              <p className="text-lg font-black truncate italic">{players[currentPlayerIdx].name}</p>
            </div>
          </aside>

          {/* Center: Canvas Area */}
          <section className="col-span-6 flex flex-col gap-4 min-h-0">
            <div className="relative bg-white border-4 border-black rounded-[40px] neo-shadow-xl flex-1 overflow-hidden cursor-crosshair canvas-grid">
              <canvas
                ref={canvasRef}
                onMouseDown={startDrawingOnCanvas}
                onMouseMove={drawOnCanvas}
                onMouseUp={stopDrawingOnCanvas}
                onMouseLeave={stopDrawingOnCanvas}
                onTouchStart={startDrawingOnCanvas}
                onTouchMove={drawOnCanvas}
                onTouchEnd={stopDrawingOnCanvas}
                className="absolute inset-0 w-full h-full touch-none"
              />
              <div className="absolute top-6 left-6 bg-yellow-300 border-4 border-black px-4 py-2 rounded-xl -rotate-2 font-black text-xl neo-shadow whitespace-nowrap z-10 select-none">
                SECRET: {currentWord.toUpperCase()}
              </div>
              
              {timer <= 0 && (
                <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center z-20 animate-in zoom-in duration-300">
                  <Timer size={80} className="text-red-500 mb-4" />
                  <h2 className="text-5xl font-black text-indigo-900 uppercase italic">TIME'S UP!</h2>
                  <p className="text-xl font-bold mt-4 bg-yellow-300 px-6 py-2 border-4 border-black neo-shadow -rotate-1 italic uppercase">
                    Word: {currentWord}
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <button 
                onClick={handleCorrectGuess}
                disabled={timer <= 0}
                className="flex-1 bg-art-green hover:bg-green-500 text-indigo-900 border-4 border-black py-4 rounded-2xl font-black text-3xl neo-shadow active-neo uppercase tracking-tighter italic disabled:opacity-50 disabled:grayscale transition-all"
              >
                Guess Right! ✅
              </button>
              <button 
                onClick={nextTurn}
                className="bg-white border-4 border-black px-10 py-4 rounded-2xl font-black text-2xl neo-shadow active-neo text-gray-500 uppercase tracking-tighter"
              >
                Skip ⏭️
              </button>
            </div>
          </section>

          {/* Right Sidebar: Tools */}
          <aside className="col-span-3 flex flex-col gap-4">
            <div className="bg-white border-4 border-black p-5 rounded-[32px] neo-shadow-green flex-1 flex flex-col">
              <h3 className="text-[10px] font-black uppercase text-gray-400 mb-4 tracking-[0.2em] italic">Art Tools</h3>
              
              <div className="grid grid-cols-4 gap-2 mb-8">
                {COLORS.map(c => (
                  <button
                    key={c.hex}
                    onClick={() => {
                      playSound('click', isMuted);
                      setBrushColor(c.hex);
                      setIsEraser(false);
                    }}
                    className={`w-10 h-10 rounded-full border-2 border-black transition-all hover:scale-110 active:scale-95 ${
                      brushColor === c.hex && !isEraser ? 'ring-4 ring-yellow-200 ring-offset-2' : ''
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}
                <button
                  onClick={() => setIsEraser(true)}
                  className={`w-10 h-10 rounded-full border-2 border-black flex items-center justify-center text-[10px] font-black bg-white transition-all ${
                    isEraser ? 'ring-4 ring-yellow-200 ring-offset-2' : ''
                  }`}
                  title="Eraser"
                >
                  ERA
                </button>
              </div>

              <h3 className="text-[10px] font-black uppercase text-gray-400 mb-4 tracking-[0.2em] italic">Brush Gauge</h3>
              <div className="flex items-end justify-around mb-10 h-12">
                {BRUSH_SIZES.map(s => (
                  <button
                    key={s.size}
                    onClick={() => {
                      playSound('click', isMuted);
                      setBrushSize(s.size);
                    }}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <div 
                      className={`bg-black rounded-full transition-all group-hover:scale-110 ${
                        brushSize === s.size ? 'ring-4 ring-yellow-200' : ''
                      }`}
                      style={{ width: s.size + 4, height: s.size + 4 }}
                    />
                    <span className="text-[10px] font-black">{s.label}</span>
                  </button>
                ))}
              </div>

              <div className="mt-auto space-y-3">
                <button 
                  onClick={clearCanvas}
                  className="w-full bg-art-red text-indigo-900 border-4 border-black py-4 rounded-2xl font-black uppercase text-xs neo-shadow active-neo tracking-widest italic"
                >
                  Wipe Clean! 🧼
                </button>
                <div className="bg-orange-100 border-2 border-black p-4 rounded-2xl italic text-[10px] text-orange-900 font-bold">
                  <strong>TIP:</strong> The pink neon draws the eyes in! Stay bold!
                </div>
              </div>
            </div>
          </aside>
        </main>
      </div>
    );
  };

  const renderGameOver = () => {
    const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
    const winner = sortedPlayers[0];

    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-lg w-full"
      >
        <div className="bg-white rounded-[40px] border-4 border-black neo-shadow-lg p-10 text-center overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-4 bg-yellow-400" />
          
          <div className="w-24 h-24 bg-yellow-400 rounded-full border-4 border-black neo-shadow flex items-center justify-center mx-auto mb-6 text-5xl animate-bounce">
            🏆
          </div>
          
          <h1 className="text-5xl font-black text-art-indigo mb-2 uppercase italic tracking-tighter">The Results!</h1>
          <p className="text-sm font-black text-indigo-900/40 mb-10 uppercase tracking-[0.3em] italic">Who dashed the fastest?</p>

          <div className="space-y-4 mb-12">
            {sortedPlayers.map((player, idx) => (
              <div 
                key={player.id} 
                className={`flex items-center justify-between p-5 rounded-2xl border-4 border-black transition-all ${
                  idx === 0 ? 'bg-pink-100 neo-shadow-pink scale-105' : 'bg-slate-50 neo-shadow'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full border-4 border-black flex items-center justify-center font-black text-xl ${
                    idx === 0 ? 'bg-art-pink text-white' : 'bg-gray-200 text-art-indigo'
                  }`}>
                    {idx + 1}
                  </div>
                  <span className="font-black text-xl text-art-indigo uppercase italic tracking-tight">{player.name}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-3xl font-black text-art-indigo leading-none">{player.score}</span>
                  <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest">Points</span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-art-indigo text-white border-4 border-black p-8 rounded-3xl neo-shadow mb-10 rotate-1">
            <p className="text-xs font-black opacity-60 uppercase mb-2 tracking-[0.2em]">ULTIMATE CHAMPION</p>
            <h2 className="text-4xl font-black uppercase italic tracking-tighter">{winner.name}</h2>
          </div>

          <button
            onClick={() => setGameState('SETUP')}
            className="w-full bg-white text-art-indigo border-4 border-black font-black py-5 rounded-2xl neo-shadow-lg active-neo transition-all flex items-center justify-center gap-3 text-2xl uppercase tracking-tighter italic"
          >
            <RotateCcw size={24} /> New Party
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-art-yellow font-fredoka">
      {/* Decorative Frame */}
      <div className="w-full max-w-[1024px] h-[768px] bg-white flex flex-col relative overflow-hidden border-[12px] border-art-indigo rounded-[40px] neo-shadow-xl">
        <div className="flex-1 flex flex-col relative z-20 overflow-hidden">
          <AnimatePresence mode="wait">
            <div className="flex-1 flex items-center justify-center overflow-hidden">
              {gameState === 'SETUP' && renderSetup()}
              {gameState === 'LOBBY' && renderLobby()}
              {gameState === 'SHOW_WORD' && renderShowWord()}
              {gameState === 'DRAWING' && renderDrawing()}
              {gameState === 'GAME_OVER' && renderGameOver()}
            </div>
          </AnimatePresence>
        </div>

        {/* Sticky Background Grid Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_2px,transparent_2px)] [background-size:32px_32px] opacity-30 pointer-events-none z-10" />
      </div>
    </div>
  );
}
