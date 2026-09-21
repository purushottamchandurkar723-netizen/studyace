import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart2, CheckCircle2, Clock } from 'lucide-react';

interface PollComponentProps {
  activePoll: any;
  pollResults: any;
  myVote: number | null;
  hasVoted: boolean;
  onVote: (index: number) => void;
}

export default function PollComponent({ activePoll, pollResults, myVote, hasVoted, onVote }: PollComponentProps) {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!activePoll || !activePoll.duration || !activePoll.startTime || activePoll.isFinished) {
      setTimeLeft(null);
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - activePoll.startTime) / 1000);
      const remaining = activePoll.duration - elapsed;
      if (remaining <= 0) {
        setTimeLeft(0);
        clearInterval(interval);
      } else {
        setTimeLeft(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activePoll]);

  if (!activePoll) return null;

  const isFinished = activePoll.isFinished || (timeLeft !== null && timeLeft <= 0);

  return (
    <motion.div 
      initial={{ y: -50, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -50, opacity: 0, scale: 0.9 }}
      className="absolute top-20 left-1/2 -translate-x-1/2 w-[500px] max-w-[95%] bg-white/95 backdrop-blur-xl rounded-3xl p-6 shadow-2xl z-50 pointer-events-auto border border-border"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {!isFinished ? (
            <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          )}
          <h4 className="font-bold text-ink text-lg">
            {isFinished ? 'Poll Results' : 'Live Poll'}
          </h4>
        </div>
        {!isFinished && timeLeft !== null && (
          <div className="flex items-center gap-1 text-red-500 font-bold bg-red-50 px-2 py-1 rounded-lg">
            <Clock className="w-4 h-4" />
            <span>00:{timeLeft.toString().padStart(2, '0')}</span>
          </div>
        )}
      </div>

      <h3 className="font-black text-xl mb-4 text-ink">{activePoll.question || "Poll"}</h3>

      <div className="space-y-3">
        {activePoll.options.map((opt: string, i: number) => {
          const count = pollResults?.counts?.[i] || 0;
          const percent = pollResults?.total ? Math.round((count / pollResults.total) * 100) : 0;
          const isSelected = myVote === i;
          const isCorrect = activePoll.correctOptionIndex === i;
          const showCorrectness = isFinished && activePoll.correctOptionIndex !== undefined && activePoll.correctOptionIndex !== null && activePoll.correctOptionIndex !== -1;

          let borderClass = 'border-border';
          let bgClass = 'bg-white hover:border-indigo-300';
          
          if (isSelected) {
            borderClass = 'border-indigo-500';
            bgClass = 'bg-indigo-50/50';
          }
          if (hasVoted || isFinished) {
            bgClass = 'bg-surface2 opacity-80';
            if (showCorrectness) {
              if (isCorrect) {
                borderClass = 'border-emerald-500 border-2';
                bgClass = 'bg-emerald-50/50 opacity-100';
              } else if (isSelected) {
                borderClass = 'border-red-500 border-2';
                bgClass = 'bg-red-50/50 opacity-100';
              }
            }
          }

          return (
            <button
              key={i}
              disabled={hasVoted || isFinished}
              onClick={(e) => { e.stopPropagation(); onVote(i); }}
              className={`w-full relative overflow-hidden rounded-2xl border transition-all text-left p-4 ${borderClass} ${bgClass}`}
            >
              {(hasVoted || isFinished) && (
                <div className={`absolute inset-y-0 left-0 transition-all duration-1000 ${showCorrectness && isCorrect ? 'bg-emerald-100' : showCorrectness && isSelected ? 'bg-red-100' : 'bg-indigo-100'}`} style={{ width: `${percent}%` }} />
              )}
              <div className="relative z-10 flex justify-between items-center text-ink font-bold">
                <span className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${showCorrectness && isCorrect ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white border-border'}`}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  {opt}
                </span>
                {(hasVoted || isFinished) && <span className="font-black">{percent}%</span>}
              </div>
            </button>
          );
        })}
      </div>
      
      {isFinished && activePoll.leaderboard && (
        <div className="mt-6 border-t border-border pt-4">
          <h4 className="font-bold text-ink mb-3 flex items-center gap-2">🏆 Leaderboard</h4>
          <div className="space-y-2">
            {activePoll.leaderboard.map((user: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between bg-surface2 p-2 rounded-xl text-sm font-bold">
                <div className="flex items-center gap-2">
                  <span className="text-ink3">#{idx + 1}</span>
                  <span className="text-ink">{user.userName}</span>
                </div>
                <span className="text-emerald-600">{user.timeTaken}s</span>
              </div>
            ))}
            {activePoll.leaderboard.length === 0 && (
              <div className="text-center text-ink3 text-sm">No correct answers.</div>
            )}
          </div>
        </div>
      )}
      
      {(!isFinished && hasVoted) && (
        <div className="mt-4 text-xs text-ink3 text-center font-bold">
          Waiting for poll to end...
        </div>
      )}
    </motion.div>
  );
}
