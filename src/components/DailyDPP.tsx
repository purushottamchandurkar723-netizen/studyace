/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Screen } from '../App';
import { 
  ArrowLeft, 
  Zap, 
  Sparkles, 
  CheckCircle, 
  XCircle, 
  Target, 
  Clock, 
  RefreshCw, 
  Trophy, 
  Brain,
  ArrowRight,
  Flame,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, isAnswerCorrect, loadItem, saveItem } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { getAIResponse } from '../services/geminiService';
import { autoCheckoffPlannerTask } from '../lib/plannerSync';
import { recordStudyActivity } from '../lib/streak';

interface DPPQuestion {
  id: string;
  subject: string;
  chapter: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  whyPersonalized: string;
  difficulty: 'Foundation' | 'Standard' | 'HOTS';
  answered?: boolean;
  selected?: string;
  isCorrect?: boolean;
}

interface DailyDPPProps {
  navigateTo: (s: Screen, subKey?: string | null, chIdx?: number | null) => void;
  showToast: (msg: string) => void;
}

export default function DailyDPP({ navigateTo, showToast }: DailyDPPProps) {
  const { user, profile, selectedClass } = useAuth();
  const [loading, setLoading] = useState<boolean>(true);
  const [questions, setQuestions] = useState<DPPQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [dppCompleted, setDppCompleted] = useState<boolean>(false);
  const [score, setScore] = useState({ correct: 0, total: 5 });

  const todayStr = new Date().toISOString().split('T')[0];
  const dppStorageKey = `vidypath_daily_dpp_${todayStr}`;

  useEffect(() => {
    loadOrGenerateTodayDPP();
  }, [todayStr]);

  const loadOrGenerateTodayDPP = async () => {
    setLoading(true);
    const cached = loadItem<any>(dppStorageKey, null);
    if (cached && Array.isArray(cached.questions) && cached.questions.length > 0) {
      setQuestions(cached.questions);
      setDppCompleted(cached.completed || false);
      setScore(cached.score || { correct: 0, total: cached.questions.length });
      setLoading(false);
      return;
    }

    // Generate fresh personalized 5-question DPP based on mistakes
    try {
      const mistakes = loadItem<any[]>('vidypath_mistakes_v1', []).slice(0, 5);
      const mistakeContext = mistakes.map(m => `${m.subject}: ${m.chapterName} (Missed: "${m.question?.substring(0, 50)}...")`).join('; ');

      const prompt = `You are a CBSE Board Chief Examiner. Create today's 5-Question Personalized "DPP" (Daily Practice Problem set) for a ${selectedClass || 'CBSE Class 10'} student.
Context of their recent mistakes & weak areas:
${mistakeContext || 'Mathematics Quadratic Equations, Science Light & Electricity, Social Science History'}

Generate exactly 5 high-yield Board Exam multiple-choice questions (1 for each core subject: 2 Science, 2 Maths, 1 SST).
Strict Rules:
- 1 question MUST be directly inspired by their logged mistake to test if they fixed the concept.
- 1 question MUST be a High Order Thinking Skill (HOTS) question.
- Each must have exactly 4 clean options (A, B, C, D).

Return STRICT JSON ARRAY ONLY:
[
  {
    "id": "dpp_1",
    "subject": "Mathematics",
    "chapter": "Quadratic Equations",
    "question": "If one root of 2x^2 + kx - 6 = 0 is 2, find the value of k.",
    "options": ["-1", "1", "-2", "2"],
    "answer": "-1",
    "explanation": "Substitute x=2: 2(4) + 2k - 6 = 0 => 8 + 2k - 6 = 0 => 2k = -2 => k = -1.",
    "whyPersonalized": "Targeted from your recent quadratic algebra error",
    "difficulty": "Standard"
  }
]`;

      const raw = await getAIResponse(prompt);
      const jt = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();
      const s = jt.indexOf('[');
      const e = jt.lastIndexOf(']');
      let parsed: DPPQuestion[] = [];
      if (s !== -1 && e !== -1) {
        parsed = JSON.parse(jt.slice(s, e + 1));
      }

      if (parsed.length === 0) {
        throw new Error('Fallback required');
      }

      setQuestions(parsed);
      saveItem(dppStorageKey, { questions: parsed, completed: false, score: { correct: 0, total: parsed.length } });
    } catch (err) {
      console.warn('DPP AI generation note, loading verified board set:', err);
      // Fallback verified 5-question set
      const fallbackSet: DPPQuestion[] = [
        {
          id: 'dpp_fb_1',
          subject: 'Science',
          chapter: 'Chemical Reactions',
          question: 'What is observed when barium chloride solution is added to sodium sulphate solution?',
          options: ['A white precipitate is formed', 'A yellow precipitate is formed', 'Colorless gas is evolved', 'No reaction takes place'],
          answer: 'A white precipitate is formed',
          explanation: 'BaCl2 + Na2SO4 -> BaSO4 (white ppt) + 2NaCl. This is a double displacement and precipitation reaction.',
          whyPersonalized: 'High-frequency 2026 Board Exam favorite',
          difficulty: 'Standard'
        },
        {
          id: 'dpp_fb_2',
          subject: 'Mathematics',
          chapter: 'Real Numbers',
          question: 'The HCF of 96 and 404 is:',
          options: ['4', '2', '8', '16'],
          answer: '4',
          explanation: '96 = 2^5 * 3, 404 = 2^2 * 101. HCF = 2^2 = 4.',
          whyPersonalized: 'Fundamental theorem of arithmetic drill',
          difficulty: 'Foundation'
        },
        {
          id: 'dpp_fb_3',
          subject: 'Science',
          chapter: 'Light Reflection and Refraction',
          question: 'The focal length of a spherical mirror of radius of curvature 30 cm is:',
          options: ['15 cm', '30 cm', '60 cm', '7.5 cm'],
          answer: '15 cm',
          explanation: 'f = R / 2 = 30 / 2 = 15 cm.',
          whyPersonalized: 'Standard optical formula precision check',
          difficulty: 'Standard'
        },
        {
          id: 'dpp_fb_4',
          subject: 'Social Science',
          chapter: 'Nationalism in India',
          question: 'The resolution of Purna Swaraj was adopted at which Congress session?',
          options: ['Lahore Congress (1929)', 'Calcutta Congress', 'Madras Congress', 'Nagpur Congress'],
          answer: 'Lahore Congress (1929)',
          explanation: 'In December 1929, under the presidency of Jawaharlal Nehru, the Lahore Congress formalized the demand of Purna Swaraj.',
          whyPersonalized: 'Critical modern Indian history benchmark',
          difficulty: 'Standard'
        },
        {
          id: 'dpp_fb_5',
          subject: 'Mathematics',
          chapter: 'Trigonometry',
          question: 'Evaluate: (sin 30° + tan 45°) - cosec 60° divided by (sec 30° + cos 60° + cot 45°):',
          options: ['(43 - 24√3) / 11', '(3√3 - 4) / (3√3 + 4)', '1', '√3 / 2'],
          answer: '(43 - 24√3) / 11',
          explanation: 'Substitute table values: sin 30=1/2, tan 45=1, cosec 60=2/√3 and rationalize the denominator.',
          whyPersonalized: 'HOTS board numerical with complex simplification',
          difficulty: 'HOTS'
        }
      ];
      setQuestions(fallbackSet);
      saveItem(dppStorageKey, { questions: fallbackSet, completed: false, score: { correct: 0, total: fallbackSet.length } });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (opt: string) => {
    if (questions[currentIdx]?.answered) return;

    const current = questions[currentIdx];
    const isCorrect = isAnswerCorrect(opt, current.answer);

    const updated = [...questions];
    updated[currentIdx] = {
      ...current,
      answered: true,
      selected: opt,
      isCorrect
    };

    const newCorrect = score.correct + (isCorrect ? 1 : 0);
    const newScore = { ...score, correct: newCorrect };

    setQuestions(updated);
    setScore(newScore);

    // Save state
    const allAnswered = updated.every(q => q.answered);
    if (allAnswered) {
      setDppCompleted(true);
      recordStudyActivity('quiz', showToast);
      // Auto check off in study planner!
      autoCheckoffPlannerTask({ taskType: 'practice' });
      showToast(`🏆 Today's DPP Completed! Score: ${newCorrect}/5`);
    }

    saveItem(dppStorageKey, {
      questions: updated,
      completed: allAnswered,
      score: newScore
    });
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 border-4 border-orange/20 border-t-orange rounded-full animate-spin mx-auto" />
        <h3 className="font-display font-bold text-lg text-ink">Personalizing Today's DPP...</h3>
        <p className="text-xs text-ink3">Selecting 5 questions targeting your mistake logs and high-yield board concepts.</p>
      </div>
    );
  }

  const q = questions[currentIdx];

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 pb-32 space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button 
          onClick={() => navigateTo('home')} 
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface text-ink text-xs font-bold hover:bg-surface2 transition-all cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1 bg-orange-lt text-orange border border-orange-mid/30 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
            <Zap className="w-3 h-3 text-orange" />
            <span>Daily DPP #{todayStr.replace(/-/g, '')}</span>
          </div>
          <span className="text-xs font-mono font-bold text-ink3">
            {currentIdx + 1} of {questions.length}
          </span>
        </div>
      </div>

      {/* Hero Badge Banner */}
      <div className="bg-gradient-to-r from-orange to-amber-500 rounded-3xl p-5 text-white shadow-md shadow-orange/15 flex items-center justify-between text-left">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚡</span>
            <h2 className="text-base font-bold font-display">Daily Personalized Practice (DPP)</h2>
          </div>
          <p className="text-xs text-white/90">5 high-yield questions every morning. Solve them to keep your streak burning!</p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-2xl font-black font-mono">{score.correct} / {questions.length}</span>
          <span className="block text-[10px] uppercase tracking-wider text-white/80 font-bold">Accuracy</span>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="flex items-center justify-center gap-2">
        {questions.map((item, idx) => (
          <button
            key={item.id}
            onClick={() => setCurrentIdx(idx)}
            className={cn(
              "w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center transition-all cursor-pointer border",
              currentIdx === idx ? "ring-2 ring-orange ring-offset-2" : "",
              item.answered
                ? item.isCorrect 
                  ? "bg-emerald-500 text-white border-emerald-500" 
                  : "bg-rose-500 text-white border-rose-500"
                : "bg-surface border-border text-ink3 hover:text-ink"
            )}
          >
            {idx + 1}
          </button>
        ))}
      </div>

      {/* Question Card */}
      {q && (
        <div className="bg-surface border border-border rounded-3xl p-6 shadow-xs text-left space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-surface2 text-ink">
                {q.subject}
              </span>
              <span className="text-xs font-bold text-ink2 truncate max-w-[200px]">
                {q.chapter}
              </span>
              <span className={cn(
                "text-[9px] font-black uppercase px-2 py-0.5 rounded-full border",
                q.difficulty === 'HOTS' 
                  ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                  : "bg-blue-500/10 text-blue-600 border-blue-500/20"
              )}>
                {q.difficulty}
              </span>
            </div>

            {q.whyPersonalized && (
              <span className="text-[10px] text-orange font-semibold flex items-center gap-1 shrink-0">
                <Sparkles className="w-3 h-3 text-orange" />
                <span>{q.whyPersonalized}</span>
              </span>
            )}
          </div>

          <h3 className="font-display font-bold text-base sm:text-lg text-ink leading-relaxed">
            {q.question}
          </h3>

          {/* Options */}
          <div className="space-y-2.5">
            {q.options.map((opt, i) => {
              const isSelected = q.selected === opt;
              const isCorrectAnswer = opt === q.answer;

              let btnStyle = "bg-surface2 hover:bg-surface3 border-border text-ink";
              if (q.answered) {
                if (isCorrectAnswer) {
                  btnStyle = "bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-300 font-bold";
                } else if (isSelected) {
                  btnStyle = "bg-rose-500/15 border-rose-500 text-rose-800 dark:text-rose-300";
                } else {
                  btnStyle = "bg-surface2 border-border/60 opacity-50";
                }
              }

              return (
                <button
                  key={`opt-${i}`}
                  disabled={q.answered}
                  onClick={() => handleSelectOption(opt)}
                  className={cn(
                    "w-full p-4 rounded-2xl border-2 text-left text-xs sm:text-sm font-medium flex items-center gap-3 transition-all cursor-pointer",
                    btnStyle
                  )}
                >
                  <span className="w-6 h-6 rounded-lg bg-surface border border-border flex items-center justify-center font-mono font-bold text-xs shrink-0">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Answer Explanation */}
          {q.answered && (
            <div className={cn(
              "p-4 rounded-2xl border space-y-1.5 animate-fadeIn",
              q.isCorrect 
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200" 
                : "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200"
            )}>
              <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                {q.isCorrect ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                <span>{q.isCorrect ? 'Correct Concept Applied!' : `Correct Answer: ${q.answer}`}</span>
              </div>
              <p className="text-xs leading-relaxed text-ink2">
                {q.explanation}
              </p>
            </div>
          )}

          {/* Pagination Navigation */}
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx(prev => prev - 1)}
              className="px-4 py-2 bg-surface2 hover:bg-surface3 disabled:opacity-40 text-ink rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Previous
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx(prev => prev + 1)}
                className="px-5 py-2 bg-orange hover:bg-orange-dark text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => navigateTo('planner')}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <span>Back to Planner</span>
                <CheckCircle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
