import React, { useState, useEffect } from 'react';
import { 
  X, 
  Check, 
  Eye, 
  PenLine, 
  Sparkles, 
  BookOpen, 
  AlertCircle, 
  Edit3, 
  Trash2, 
  ClipboardPaste, 
  Zap, 
  Code2, 
  HelpCircle,
  ShieldAlert,
  GraduationCap
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useMCQ } from '../context/MCQContext';
import { ExamStream, DifficultyLevel, MCQPost } from '../types';

interface CreateMCQModalProps {
  isOpen: boolean;
  onClose: () => void;
  editPost?: MCQPost | null;
  initialQuestionText?: string;
}

// 1-Tap Quick Exam Presets for Fast Categorization
const EXAM_PRESETS = [
  { id: 'upsc', label: 'UPSC CSE', icon: '🏛️', stream: 'govt' as ExamStream, target: 'UPSC CSE Prelims', topic: 'Indian Polity & Constitution' },
  { id: 'gate', label: 'GATE CS', icon: '💻', stream: 'tech' as ExamStream, target: 'GATE CS 2026', topic: 'Data Structures & Algorithms' },
  { id: 'neet', label: 'NEET PG', icon: '🩺', stream: 'medical' as ExamStream, target: 'NEET PG 2025', topic: 'Clinical Pharmacology' },
  { id: 'jee', label: 'JEE Adv', icon: '📐', stream: 'engineering' as ExamStream, target: 'JEE Advanced', topic: 'Rotational Mechanics' },
  { id: 'cat', label: 'CAT Quant', icon: '📊', stream: 'business' as ExamStream, target: 'CAT Quant Aptitude', topic: 'Number Systems & Arithmetic' },
  { id: 'psc', label: 'State PSC', icon: '⚖️', stream: 'govt' as ExamStream, target: 'State PSC Paper 1', topic: 'Modern Indian History' },
];

export const CreateMCQModal: React.FC<CreateMCQModalProps> = ({ 
  isOpen, 
  onClose,
  editPost,
  initialQuestionText
}) => {
  const { createMCQ, updateMCQ, deleteMCQ, editingMCQ, closeEditModal } = useMCQ();

  const activePost = editPost || editingMCQ;
  const isEditing = Boolean(activePost);

  const [stream, setStream] = useState<ExamStream>('tech');
  const [examTarget, setExamTarget] = useState('GATE CS 2026');
  const [subTopic, setSubTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [questionText, setQuestionText] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');

  const [options, setOptions] = useState([
    { label: 'A', text: '' },
    { label: 'B', text: '' },
    { label: 'C', text: '' },
    { label: 'D', text: '' },
  ]);
  const [correctOptionIndex, setCorrectOptionIndex] = useState(0);

  const [overview, setOverview] = useState('');
  const [keyTakeaway, setKeyTakeaway] = useState('');
  const [trapAnalysis, setTrapAnalysis] = useState('');
  const [sourceRef, setSourceRef] = useState('');

  // Expandable advanced fields
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [showTrapInput, setShowTrapInput] = useState(false);
  const [showSourceInput, setShowSourceInput] = useState(false);
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [rawPasteText, setRawPasteText] = useState('');

  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Sync state whenever active post changes
  useEffect(() => {
    if (activePost) {
      setStream(activePost.stream);
      setExamTarget(activePost.examTarget);
      setSubTopic(activePost.subTopic);
      setDifficulty(activePost.difficulty);
      setQuestionText(activePost.questionText);
      setCodeSnippet(activePost.codeSnippet || '');
      setShowCodeInput(Boolean(activePost.codeSnippet));

      if (activePost.options && activePost.options.length > 0) {
        setOptions(activePost.options.map((opt) => ({ label: opt.label, text: opt.text })));
        const correctIdx = activePost.options.findIndex((opt) => opt.id === activePost.correctOptionId);
        setCorrectOptionIndex(correctIdx >= 0 ? correctIdx : 0);
      }

      setOverview(activePost.explanation?.overview || '');
      setKeyTakeaway(activePost.explanation?.keyTakeaway || '');
      setTrapAnalysis(activePost.explanation?.trapAnalysis || '');
      setSourceRef(activePost.explanation?.sourceRef || '');

      setShowTrapInput(Boolean(activePost.explanation?.trapAnalysis));
      setShowSourceInput(Boolean(activePost.explanation?.sourceRef));
    } else {
      // Default reset for new question
      setStream('tech');
      setExamTarget('GATE CS 2026');
      setSubTopic('');
      setDifficulty('Intermediate');
      setQuestionText(initialQuestionText || '');
      setCodeSnippet('');
      setShowCodeInput(false);
      setOptions([
        { label: 'A', text: '' },
        { label: 'B', text: '' },
        { label: 'C', text: '' },
        { label: 'D', text: '' },
      ]);
      setCorrectOptionIndex(0);
      setOverview('');
      setKeyTakeaway('');
      setTrapAnalysis('');
      setSourceRef('');
      setShowTrapInput(false);
      setShowSourceInput(false);
      setShowSmartPaste(false);
      setRawPasteText('');
    }
    setErrorMessage('');
    setShowDeleteConfirm(false);
  }, [activePost, isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (editingMCQ) {
      closeEditModal();
    }
    onClose();
  };

  const handleOptionTextChange = (index: number, text: string) => {
    setOptions((prev) => prev.map((opt, i) => (i === index ? { ...opt, text } : opt)));
  };

  // Smart Parser for pasting questions copied from study notes or PDFs
  const handleParseRawText = () => {
    if (!rawPasteText.trim()) return;

    const lines = rawPasteText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    let parsedQuestion = '';
    const parsedOptions: { label: string; text: string }[] = [];
    let parsedAnswerIndex = 0;
    let parsedExplanation = '';

    const optionRegex = /^(\(?([A-Da-d]|[1-4])\)?[\.\:\-\)]?)\s+(.+)$/;
    const answerRegex = /^(ans|answer|key|correct\s*(option|answer)?)\s*[\:\-\=]?\s*\(?([A-Da-d]|[1-4])\)?/i;
    const explanationRegex = /^(explanation|sol|solution|rationale)\s*[\:\-\=]?\s*(.+)$/i;

    let mode: 'question' | 'options' | 'explanation' = 'question';

    for (const line of lines) {
      // Check for answer key line
      const ansMatch = line.match(answerRegex);
      if (ansMatch) {
        const char = ansMatch[3].toUpperCase();
        if (char === 'A' || char === '1') parsedAnswerIndex = 0;
        else if (char === 'B' || char === '2') parsedAnswerIndex = 1;
        else if (char === 'C' || char === '3') parsedAnswerIndex = 2;
        else if (char === 'D' || char === '4') parsedAnswerIndex = 3;
        continue;
      }

      // Check for explanation line
      const expMatch = line.match(explanationRegex);
      if (expMatch) {
        mode = 'explanation';
        parsedExplanation = expMatch[2] || '';
        continue;
      }

      if (mode === 'explanation') {
        parsedExplanation += (parsedExplanation ? ' ' : '') + line;
        continue;
      }

      // Check for option line (A, B, C, D)
      const optMatch = line.match(optionRegex);
      if (optMatch && parsedOptions.length < 4) {
        mode = 'options';
        const rawLabel = optMatch[2].toUpperCase();
        let targetLabel = 'A';
        if (rawLabel === 'B' || rawLabel === '2') targetLabel = 'B';
        else if (rawLabel === 'C' || rawLabel === '3') targetLabel = 'C';
        else if (rawLabel === 'D' || rawLabel === '4') targetLabel = 'D';

        parsedOptions.push({
          label: targetLabel,
          text: optMatch[3].trim(),
        });
        continue;
      }

      if (mode === 'question') {
        parsedQuestion += (parsedQuestion ? ' ' : '') + line;
      }
    }

    if (parsedQuestion) {
      setQuestionText(parsedQuestion);
    }

    if (parsedOptions.length === 4) {
      setOptions(parsedOptions);
    } else if (parsedOptions.length > 0) {
      setOptions((prev) =>
        prev.map((opt, i) => ({
          label: opt.label,
          text: parsedOptions[i]?.text || opt.text,
        }))
      );
    }

    setCorrectOptionIndex(parsedAnswerIndex);

    if (parsedExplanation) {
      setOverview(parsedExplanation);
      setKeyTakeaway(parsedExplanation.slice(0, 120));
    }

    setShowSmartPaste(false);

    try {
      confetti({
        particleCount: 35,
        spread: 50,
        origin: { y: 0.6 },
        colors: ['#10B981', '#34D399', '#F59E0B'],
      });
    } catch {
      // no-op
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!questionText.trim()) {
      setErrorMessage('Please provide the question prompt.');
      return;
    }
    if (options.some((opt) => !opt.text.trim())) {
      setErrorMessage('Please fill out all 4 option choices (A, B, C, and D).');
      return;
    }
    if (!overview.trim()) {
      setErrorMessage('Please provide a short explanation or step-by-step solution.');
      return;
    }

    setIsSubmitting(true);

    // Auto-generate takeaway if left blank so user is never blocked
    const derivedTakeaway = keyTakeaway.trim() || overview.trim().split('.')[0] || 'Core conceptual takeaway.';

    const payload = {
      stream,
      examTarget: examTarget.trim() || 'Competitive Aspirant Exam',
      subTopic: subTopic.trim() || 'Core Syllabus',
      difficulty,
      questionText: questionText.trim(),
      codeSnippet: codeSnippet.trim() ? codeSnippet.trim() : undefined,
      options: options.map((opt) => ({ label: opt.label, text: opt.text.trim() })),
      correctOptionIndex,
      explanation: {
        overview: overview.trim(),
        keyTakeaway: derivedTakeaway,
        trapAnalysis: trapAnalysis.trim() || undefined,
        sourceRef: sourceRef.trim() || undefined,
      },
    };

    try {
      if (isEditing && activePost) {
        await updateMCQ(activePost.id, payload);
      } else {
        createMCQ(payload);
      }
      handleClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save question. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!activePost) return;
    setIsSubmitting(true);
    try {
      await deleteMCQ(activePost.id);
      handleClose();
    } catch (err: any) {
      setErrorMessage('Failed to delete question. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="bg-white border border-slate-200/90 shadow-2xl rounded-2xl max-w-3xl w-full overflow-hidden flex flex-col h-full sm:h-auto sm:max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header Bar - Aspirant Home Theme (Forest Emerald & Warm Cream) */}
        <div className="px-5 py-4 border-b border-emerald-900/10 bg-[#143D2B] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#20523A] text-[#86EFAC] flex items-center justify-center font-bold text-base shadow-xs shrink-0 border border-emerald-500/30">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  {isEditing ? 'Edit Question' : 'Post Aspirant Question'}
                </h2>
                <span className="text-[10px] font-mono font-semibold bg-[#20523A] text-[#86EFAC] px-2 py-0.5 rounded-full border border-emerald-500/20">
                  {isEditing ? 'Live Edit' : 'Aspirant Desk'}
                </span>
              </div>
              <p className="text-xs text-[#84A98C] truncate">
                {isEditing 
                  ? 'Update your problem statement, solution keys, and traps'
                  : 'Contribute a high-yield question for peer revision & deliberate practice'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Editor vs Preview Tabs */}
            <div className="flex items-center bg-[#0D2B1E] p-0.5 rounded-lg text-xs font-medium border border-emerald-800/40">
              <button
                type="button"
                onClick={() => setActiveTab('edit')}
                className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === 'edit'
                    ? 'bg-[#20523A] text-white font-semibold shadow-xs'
                    : 'text-[#84A98C] hover:text-white'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>Editor</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === 'preview'
                    ? 'bg-[#20523A] text-white font-semibold shadow-xs'
                    : 'text-[#84A98C] hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 text-emerald-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors ml-1"
              title="Close composer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 bg-[#FBFBFA]">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span className="font-medium">{errorMessage}</span>
            </div>
          )}

          {activeTab === 'edit' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* 1. Quick Exam Presets Bar (1-Tap Fill) */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-3.5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Quick Exam Presets (1-Tap Selection):</span>
                  </span>
                  
                  {/* Smart Paste Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setShowSmartPaste(!showSmartPaste)}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>{showSmartPaste ? 'Close Quick Paste' : '📋 Quick Paste MCQ Text'}</span>
                  </button>
                </div>

                {/* Preset Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none touch-pan-x">
                  {EXAM_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setStream(preset.stream);
                        setExamTarget(preset.target);
                        if (!subTopic) setSubTopic(preset.topic);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 border active:scale-95 ${
                        examTarget.includes(preset.label)
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold ring-1 ring-emerald-400 shadow-2xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <span>{preset.icon}</span>
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>

                {/* Smart Paste Drawer */}
                {showSmartPaste && (
                  <div className="mt-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-950 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paste raw question with options A, B, C, D</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRawPasteText(
                            `Under which Article of the Indian Constitution is the Election Commission established?\nA) Article 324\nB) Article 320\nC) Article 312\nD) Article 280\nAns: A\nExplanation: Article 324 provides for the superintendence, direction, and control of elections to be vested in an Election Commission.`
                          );
                        }}
                        className="text-[10px] text-emerald-700 hover:underline font-semibold"
                      >
                        Try Sample
                      </button>
                    </div>

                    <textarea
                      value={rawPasteText}
                      onChange={(e) => setRawPasteText(e.target.value)}
                      rows={4}
                      placeholder="Paste question with options A, B, C, D and Ans here..."
                      className="w-full p-2.5 text-xs bg-white rounded-lg border border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-sans"
                    />

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSmartPaste(false)}
                        className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleParseRawText}
                        disabled={!rawPasteText.trim()}
                        className="px-3.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1"
                      >
                        <Zap className="w-3 h-3 text-[#86EFAC]" />
                        <span>Auto-Fill Form Fields</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Categorization Fields */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Stream Track *
                    </label>
                    <select
                      value={stream}
                      onChange={(e) => setStream(e.target.value as ExamStream)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-medium text-slate-800"
                    >
                      <option value="govt">Civil Services & Govt (UPSC, PSC)</option>
                      <option value="tech">Tech & CS (GATE, DSA)</option>
                      <option value="medical">Medical Sciences (NEET PG)</option>
                      <option value="engineering">Engineering Sciences (JEE Adv)</option>
                      <option value="business">Business & Quant (CAT, GMAT)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Exam Target *
                    </label>
                    <input
                      type="text"
                      value={examTarget}
                      onChange={(e) => setExamTarget(e.target.value)}
                      placeholder="e.g. UPSC CSE 2025, GATE CS"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-medium"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Difficulty Calibration *
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-medium text-slate-800"
                    >
                      <option value="Foundation">Foundation (Direct Recall)</option>
                      <option value="Intermediate">Intermediate (Standard)</option>
                      <option value="Rank-Decider">Rank-Decider (High Trap / Tricky)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Subject / Sub-Topic *
                  </label>
                  <input
                    type="text"
                    value={subTopic}
                    onChange={(e) => setSubTopic(e.target.value)}
                    placeholder="e.g. Indian Polity, Operating Systems, Rotational Dynamics, Pharmacology"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-medium"
                    required
                  />
                </div>
              </div>

              {/* 3. Question Prompt Box */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-900">
                    Question Prompt / Problem Statement *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCodeInput(!showCodeInput)}
                    className="text-[11px] text-slate-500 hover:text-emerald-700 font-semibold flex items-center gap-1"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{showCodeInput ? 'Hide Code / Equation' : '+ Add Code / Math'}</span>
                  </button>
                </div>

                <textarea
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={3}
                  placeholder="State the clear competitive question prompt here..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900 leading-relaxed font-sans"
                  required
                />

                {showCodeInput && (
                  <div className="pt-1">
                    <label className="block text-[10px] font-mono text-slate-500 mb-1">
                      Code Snippet / Formatted Formula:
                    </label>
                    <textarea
                      value={codeSnippet}
                      onChange={(e) => setCodeSnippet(e.target.value)}
                      rows={2}
                      placeholder="e.g. C / Python code snippet or mathematical equation..."
                      className="w-full p-2.5 font-mono text-xs rounded-lg border border-slate-700 bg-slate-900 text-[#86EFAC] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* 4. Options Choices with 1-Click Correct Key Designation */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                  <label className="block text-xs font-bold text-slate-900">
                    Options & Correct Answer Key *
                  </label>
                  <span className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                    <span>Click the letter (A, B, C, D) to mark correct key</span>
                  </span>
                </div>

                <div className="space-y-2">
                  {options.map((option, idx) => {
                    const isCorrect = correctOptionIndex === idx;
                    return (
                      <div
                        key={option.label}
                        className={`flex items-center gap-2 p-2 rounded-xl border transition-all ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-400 shadow-2xs'
                            : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setCorrectOptionIndex(idx)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition-all active:scale-95 ${
                            isCorrect
                              ? 'bg-emerald-700 text-white shadow-xs scale-105'
                              : 'bg-white border border-slate-300 text-slate-600 hover:border-slate-400 hover:text-slate-900'
                          }`}
                          title={`Click to mark Option ${option.label} as correct`}
                        >
                          {isCorrect ? '✓' : option.label}
                        </button>

                        <input
                          type="text"
                          value={option.text}
                          onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                          placeholder={`Enter Option ${option.label} choice text...`}
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900 font-medium"
                          required
                        />

                        {isCorrect && (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md shrink-0 flex items-center gap-1">
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Correct Key</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 5. Solution & Rationale (Unified & Simple) */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Step-by-Step Solution & Rationale *</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Helps peers remember during revision</span>
                </div>

                <textarea
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  rows={2}
                  placeholder="Explain why the designated option is correct with conceptual steps..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900 font-sans"
                  required
                />

                {/* Optional Helpful Field Toggles */}
                <div className="flex items-center gap-3 pt-1 text-xs">
                  {!showTrapInput && (
                    <button
                      type="button"
                      onClick={() => setShowTrapInput(true)}
                      className="text-[11px] text-amber-700 hover:text-amber-800 font-semibold flex items-center gap-1 hover:underline"
                    >
                      <ShieldAlert className="w-3 h-3 text-amber-600" />
                      <span>+ Add Trap Analysis</span>
                    </button>
                  )}

                  {!showSourceInput && (
                    <button
                      type="button"
                      onClick={() => setShowSourceInput(true)}
                      className="text-[11px] text-slate-600 hover:text-slate-900 font-semibold flex items-center gap-1 hover:underline"
                    >
                      <HelpCircle className="w-3 h-3 text-slate-400" />
                      <span>+ Add Textbook / PYQ Source</span>
                    </button>
                  )}
                </div>

                {/* Optional Trap Warning Input */}
                {showTrapInput && (
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-amber-900 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                        <span>Examiner Distractor & Trap Warning</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setTrapAnalysis('');
                          setShowTrapInput(false);
                        }}
                        className="text-[10px] text-amber-700 hover:text-amber-900"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={trapAnalysis}
                      onChange={(e) => setTrapAnalysis(e.target.value)}
                      placeholder="e.g. Option C is a common distractor because students confuse Section 14 with Section 21"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900"
                    />
                  </div>
                )}

                {/* Optional Source Reference Input */}
                {showSourceInput && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Citation / PYQ Source
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setSourceRef('');
                          setShowSourceInput(false);
                        }}
                        className="text-[10px] text-slate-500 hover:text-slate-700"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={sourceRef}
                      onChange={(e) => setSourceRef(e.target.value)}
                      placeholder="e.g. NCERT Class 12 Chapter 4 / UPSC Prelims 2023 Paper I Q14"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white text-slate-900"
                    />
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-between">
                {isEditing && activePost ? (
                  showDeleteConfirm ? (
                    <div className="flex items-center gap-2 bg-rose-50 p-1.5 rounded-lg border border-rose-200">
                      <span className="text-[11px] text-rose-700 font-semibold pl-1">
                        Permanently delete?
                      </span>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleDelete}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold transition-colors"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className="px-2 py-1 text-slate-600 hover:text-slate-800 text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Question</span>
                    </button>
                  )
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#143D2B] hover:bg-[#1B4E37] active:bg-[#0D2B1E] rounded-xl shadow-xs border border-emerald-600/30 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
                  >
                    {isEditing ? <Edit3 className="w-4 h-4 text-[#86EFAC]" /> : <Check className="w-4 h-4 stroke-[3] text-[#86EFAC]" />}
                    <span>{isSubmitting ? 'Saving Question...' : isEditing ? 'Save Changes' : 'Publish Question to Feed'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* Live Card Preview Tab */
            <div className="space-y-4">
              <p className="text-xs text-slate-500">
                This is how your question will appear on your peers' timelines:
              </p>
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-3">
                <div className="text-xs font-medium text-slate-500 flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60 font-mono text-[10px]">
                    {examTarget || 'Exam Target'}
                  </span>
                  <span>·</span>
                  <span>{subTopic || 'Subtopic'}</span>
                  <span>·</span>
                  <span className="font-mono text-[11px] text-slate-600">{difficulty}</span>
                </div>

                <h3 className="text-sm sm:text-base font-semibold text-slate-900 whitespace-pre-line leading-relaxed">
                  {questionText || 'Your problem statement will appear here...'}
                </h3>

                {codeSnippet && (
                  <pre className="p-3 rounded-xl bg-slate-900 text-[#86EFAC] text-xs font-mono overflow-x-auto">
                    {codeSnippet}
                  </pre>
                )}

                <div className="space-y-2 pt-1">
                  {options.map((opt, i) => {
                    const isCorrect = correctOptionIndex === i;
                    return (
                      <div
                        key={i}
                        className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950 font-semibold shadow-2xs'
                            : 'border-slate-200 bg-slate-50/50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                            isCorrect ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-300 text-slate-700'
                          }`}>
                            {opt.label}
                          </span>
                          <span className="truncate">{opt.text || `Option ${opt.label}`}</span>
                        </div>
                        {isCorrect && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded shrink-0">
                            Designated Key ✓
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1.5 mt-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Solution Preview:</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    {overview || 'Step-by-step rationale will appear here.'}
                  </p>
                  {trapAnalysis && (
                    <div className="text-amber-800 text-[11px] pt-1">
                      ⚠️ <strong>Trap:</strong> {trapAnalysis}
                    </div>
                  )}
                  {sourceRef && (
                    <div className="text-slate-500 text-[10px] font-mono pt-1">
                      Reference: {sourceRef}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className="px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                >
                  ← Return to Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
