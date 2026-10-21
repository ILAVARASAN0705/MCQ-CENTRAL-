import React, { useState, useEffect } from 'react';
import { 
  X, 
  Check, 
  Eye, 
  AlertCircle, 
  Trash2, 
  ClipboardPaste, 
  Code2, 
  SlidersHorizontal,
  FileText
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ExamStream, DifficultyLevel, MCQPost } from '../types';

interface CreateMCQModalProps {
  isOpen: boolean;
  onClose: () => void;
  editPost?: MCQPost | null;
  initialQuestionText?: string;
}

export const CreateMCQModal: React.FC<CreateMCQModalProps> = ({ 
  isOpen, 
  onClose,
  editPost,
  initialQuestionText
}) => {
  const { 
    createMCQ, 
    updateMCQ, 
    deleteMCQ, 
    editingMCQ, 
    closeEditModal,
    activeSubtopicFilter,
    currentDifficulty: filterDifficulty,
    allAvailableTopics,
    interestedTopics,
    addCustomTopic
  } = useMCQ();

  const activePost = editPost || editingMCQ;
  const isEditing = Boolean(activePost);

  const [creatorMode, setCreatorMode] = useState<'simple' | 'detailed'>('simple');
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');

  // Core Form Fields
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState([
    { label: 'A', text: '' },
    { label: 'B', text: '' },
    { label: 'C', text: '' },
    { label: 'D', text: '' },
  ]);
  const [correctOptionIndex, setCorrectOptionIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [subTopic, setSubTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');

  // Detailed / Advanced Fields
  const [codeSnippet, setCodeSnippet] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [trapAnalysis, setTrapAnalysis] = useState('');
  const [showTrapInput, setShowTrapInput] = useState(false);
  const [sourceRef, setSourceRef] = useState('');
  const [showSourceInput, setShowSourceInput] = useState(false);

  // Import from Text Feature
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [rawPasteText, setRawPasteText] = useState('');

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (activePost) {
      setActiveTab('edit');
      setQuestionText(activePost.questionText);
      setSubTopic(activePost.subTopic || '');
      setDifficulty(activePost.difficulty || 'Intermediate');
      setCodeSnippet(activePost.codeSnippet || '');
      setShowCodeInput(Boolean(activePost.codeSnippet));

      if (activePost.options && activePost.options.length > 0) {
        setOptions(activePost.options.map((opt) => ({ label: opt.label, text: opt.text })));
        const correctIdx = activePost.options.findIndex((opt) => opt.id === activePost.correctOptionId);
        setCorrectOptionIndex(correctIdx >= 0 ? correctIdx : 0);
      }

      setExplanation(activePost.explanation?.overview || '');
      setTrapAnalysis(activePost.explanation?.trapAnalysis || '');
      setSourceRef(activePost.explanation?.sourceRef || '');

      setShowTrapInput(Boolean(activePost.explanation?.trapAnalysis));
      setShowSourceInput(Boolean(activePost.explanation?.sourceRef));

      if (activePost.codeSnippet || activePost.explanation?.trapAnalysis || activePost.explanation?.sourceRef) {
        setCreatorMode('detailed');
      }
    } else {
      setActiveTab('edit');
      setCreatorMode('simple');
      setQuestionText(initialQuestionText || '');
      setSubTopic(activeSubtopicFilter !== 'all' ? activeSubtopicFilter : '');
      setDifficulty(filterDifficulty !== 'all' ? filterDifficulty : 'Intermediate');
      setCodeSnippet('');
      setShowCodeInput(false);
      setOptions([
        { label: 'A', text: '' },
        { label: 'B', text: '' },
        { label: 'C', text: '' },
        { label: 'D', text: '' },
      ]);
      setCorrectOptionIndex(0);
      setExplanation('');
      setTrapAnalysis('');
      setSourceRef('');
      setShowTrapInput(false);
      setShowSourceInput(false);
      setShowSmartPaste(false);
      setRawPasteText('');
    }
    setErrorMessage('');
    setShowDeleteConfirm(false);
  }, [activePost, isOpen, activeSubtopicFilter, filterDifficulty, initialQuestionText]);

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
      const ansMatch = line.match(answerRegex);
      if (ansMatch) {
        const char = ansMatch[3].toUpperCase();
        if (char === 'A' || char === '1') parsedAnswerIndex = 0;
        else if (char === 'B' || char === '2') parsedAnswerIndex = 1;
        else if (char === 'C' || char === '3') parsedAnswerIndex = 2;
        else if (char === 'D' || char === '4') parsedAnswerIndex = 3;
        continue;
      }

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
      setExplanation(parsedExplanation);
    }

    setShowSmartPaste(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!questionText.trim()) {
      setErrorMessage('Please enter the question statement.');
      return;
    }
    if (options.some((opt) => !opt.text.trim())) {
      setErrorMessage('Please fill in all four options (A, B, C, and D).');
      return;
    }
    if (!explanation.trim()) {
      setErrorMessage('Please provide an explanation for the correct answer.');
      return;
    }

    setIsSubmitting(true);

    const safeStream: ExamStream = activePost?.stream || 'tech';
    const safeTopic = subTopic.trim() || 'General Knowledge';

    const payload = {
      stream: safeStream,
      examTarget: 'World Knowledge',
      subTopic: safeTopic,
      difficulty,
      questionText: questionText.trim(),
      codeSnippet: codeSnippet.trim() ? codeSnippet.trim() : undefined,
      options: options.map((opt) => ({ label: opt.label, text: opt.text.trim() })),
      correctOptionIndex,
      explanation: {
        overview: explanation.trim(),
        keyTakeaway: explanation.trim().slice(0, 140),
        trapAnalysis: trapAnalysis.trim() || undefined,
        sourceRef: sourceRef.trim() || undefined,
      },
    };

    try {
      if (subTopic.trim()) {
        addCustomTopic(subTopic.trim(), false);
      }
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="bg-white border border-slate-200 shadow-xl rounded-xl max-w-2xl w-full overflow-hidden flex flex-col h-full sm:h-auto sm:max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Clean Editorial Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              {isEditing ? 'Edit Question' : 'New Multiple-Choice Question'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditing ? 'Modify question prompt, options, and rationale' : 'Draft a question and designate the correct answer key'}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {/* Segmented Mode Control */}
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/80 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCreatorMode('simple');
                  setActiveTab('edit');
                }}
                className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                  creatorMode === 'simple' && activeTab === 'edit'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Simple</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreatorMode('detailed');
                  setActiveTab('edit');
                }}
                className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                  creatorMode === 'detailed' && activeTab === 'edit'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Detailed</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'preview' ? 'edit' : 'preview')}
                className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                  activeTab === 'preview'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-white">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span className="font-medium">{errorMessage}</span>
            </div>
          )}

          {activeTab === 'edit' ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Top Utility Bar */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-medium text-slate-500">
                  {creatorMode === 'simple'
                    ? 'Standard format: Question, 4 options, and explanation'
                    : 'Extended format: Includes code blocks, distractor notes, and citations'}
                </span>

                <button
                  type="button"
                  onClick={() => setShowSmartPaste(!showSmartPaste)}
                  className="text-xs text-slate-700 hover:text-slate-900 font-medium flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-slate-500" />
                  <span>{showSmartPaste ? 'Close Text Import' : 'Import from Text'}</span>
                </button>
              </div>

              {/* Plain Text Import Drawer */}
              {showSmartPaste && (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Paste raw question text with options (A–D) and answer key
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRawPasteText(
                          `Which protocol is used to securely transfer files over SSH?\nA) FTP\nB) SFTP\nC) HTTP\nD) Telnet\nAns: B\nExplanation: SFTP (SSH File Transfer Protocol) provides secure file access, transfer, and management over an authenticated SSH data stream.`
                        );
                      }}
                      className="text-xs text-slate-600 hover:text-slate-900 underline font-medium"
                    >
                      Load sample format
                    </button>
                  </div>

                  <textarea
                    value={rawPasteText}
                    onChange={(e) => setRawPasteText(e.target.value)}
                    rows={4}
                    placeholder="Paste question, options A–D, and Answer here..."
                    className="w-full p-2.5 text-xs bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-500 font-sans text-slate-900"
                  />

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSmartPaste(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleParseRawText}
                      disabled={!rawPasteText.trim()}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-md text-xs font-semibold transition-colors disabled:opacity-40"
                    >
                      Parse into Fields
                    </button>
                  </div>
                </div>
              )}

              {/* 1. Question Statement */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    Question Statement <span className="text-rose-500">*</span>
                  </label>
                  {creatorMode === 'detailed' && (
                    <button
                      type="button"
                      onClick={() => setShowCodeInput(!showCodeInput)}
                      className="text-xs text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1"
                    >
                      <Code2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>{showCodeInput ? 'Remove Code Block' : 'Add Code Block'}</span>
                    </button>
                  )}
                </div>

                <textarea
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={3}
                  placeholder="Enter a clear, unambiguous question prompt..."
                  className="w-full p-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-600 bg-white transition-colors text-slate-900 placeholder:text-slate-400"
                  required
                />

                {showCodeInput && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-xs font-medium text-slate-600">
                      Code Block (Optional)
                    </label>
                    <textarea
                      value={codeSnippet}
                      onChange={(e) => setCodeSnippet(e.target.value)}
                      rows={3}
                      placeholder="int x = 5;\nreturn x << 1;"
                      className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 bg-slate-950 text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-500"
                    />
                  </div>
                )}
              </div>

              {/* 2. Answer Options */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    Answer Options <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-xs text-slate-500">
                    Correct answer: <strong className="text-slate-900 font-mono">Option {options[correctOptionIndex]?.label}</strong>
                  </span>
                </div>

                <div className="space-y-2.5">
                  {options.map((opt, index) => {
                    const isCorrect = correctOptionIndex === index;
                    return (
                      <div
                        key={opt.label}
                        className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all ${
                          isCorrect
                            ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900/10 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {/* Option Letter Indicator */}
                        <button
                          type="button"
                          onClick={() => setCorrectOptionIndex(index)}
                          className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                            isCorrect
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                          title={`Mark Option ${opt.label} as correct answer`}
                        >
                          {opt.label}
                        </button>

                        {/* Option Text Input */}
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => handleOptionTextChange(index, e.target.value)}
                          placeholder={`Enter text for Option ${opt.label}...`}
                          className="flex-1 px-2 py-1 text-sm bg-transparent border-0 focus:outline-none focus:ring-0 text-slate-900 placeholder:text-slate-400 font-normal"
                          required
                        />

                        {/* Set Correct Action */}
                        <button
                          type="button"
                          onClick={() => setCorrectOptionIndex(index)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold shrink-0 transition-all flex items-center gap-1.5 ${
                            isCorrect
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200'
                          }`}
                        >
                          {isCorrect && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          <span>{isCorrect ? 'Correct Answer' : 'Mark Correct'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Explanation / Rationale */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-800">
                  Explanation & Rationale <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  rows={2}
                  placeholder="Provide authoritative reasoning verifying why the designated option is correct..."
                  className="w-full p-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 bg-white transition-colors text-slate-900 placeholder:text-slate-400"
                  required
                />
              </div>

              {/* 4. Topic & Difficulty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Subject / Topic Area
                  </label>
                  <input
                    type="text"
                    value={subTopic}
                    onChange={(e) => setSubTopic(e.target.value)}
                    placeholder="Choose below or type your own topic..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 bg-white text-slate-900 placeholder:text-slate-400"
                  />
                  {/* Quick-Select Pre-Created & Custom Topics */}
                  <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {(interestedTopics.length > 0
                      ? [
                          ...interestedTopics,
                          ...allAvailableTopics
                            .map((t) => t.name)
                            .filter((n) => !interestedTopics.includes(n)),
                        ]
                      : allAvailableTopics.map((t) => t.name)
                    )
                      .slice(0, 8)
                      .map((tName) => {
                        const isSelected = subTopic.trim().toLowerCase() === tName.toLowerCase();
                        return (
                          <button
                            key={tName}
                            type="button"
                            onClick={() => setSubTopic(tName)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap border transition-colors shrink-0 ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {tName}
                          </button>
                        );
                      })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Difficulty Level
                  </label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/80">
                    {(['Foundation', 'Intermediate', 'Rank-Decider'] as DifficultyLevel[]).map((lvl) => {
                      const label = lvl === 'Foundation' ? 'Beginner' : lvl === 'Rank-Decider' ? 'Advanced' : 'Intermediate';
                      const isSelected = difficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDifficulty(lvl)}
                          className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors text-center ${
                            isSelected
                              ? 'bg-slate-900 text-white font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 5. Detailed Mode Optional Fields */}
              {creatorMode === 'detailed' && (
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center gap-4 text-xs">
                    {!showTrapInput && (
                      <button
                        type="button"
                        onClick={() => setShowTrapInput(true)}
                        className="text-xs text-slate-600 hover:text-slate-900 font-medium underline underline-offset-2"
                      >
                        + Add Distractor Analysis
                      </button>
                    )}

                    {!showSourceInput && (
                      <button
                        type="button"
                        onClick={() => setShowSourceInput(true)}
                        className="text-xs text-slate-600 hover:text-slate-900 font-medium underline underline-offset-2"
                      >
                        + Add Source Citation
                      </button>
                    )}
                  </div>

                  {showTrapInput && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-slate-700">
                          Distractor Analysis (Common Misconceptions)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setTrapAnalysis('');
                            setShowTrapInput(false);
                          }}
                          className="text-xs text-slate-400 hover:text-slate-700"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={trapAnalysis}
                        onChange={(e) => setTrapAnalysis(e.target.value)}
                        placeholder="Explain why a common wrong option is a misconception..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-600 bg-white text-slate-900"
                      />
                    </div>
                  )}

                  {showSourceInput && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-slate-700">
                          Source Citation
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setSourceRef('');
                            setShowSourceInput(false);
                          }}
                          className="text-xs text-slate-400 hover:text-slate-700"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sourceRef}
                        onChange={(e) => setSourceRef(e.target.value)}
                        placeholder="e.g. Textbook reference, journal article, or standard paper"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-600 bg-white text-slate-900"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                {isEditing && activePost ? (
                  showDeleteConfirm ? (
                    <div className="flex items-center gap-2 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                      <span className="text-xs text-rose-700 font-medium">
                        Confirm deletion?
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
                        className="px-2 py-1 text-slate-600 hover:text-slate-900 text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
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
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-lg shadow-2xs transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Question'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* Preview Tab */
            <div className="space-y-4">
              <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-800">{subTopic || 'General Knowledge'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{difficulty === 'Rank-Decider' ? 'Advanced' : difficulty}</span>
                </div>

                <h3 className="text-sm sm:text-base font-semibold text-slate-900 whitespace-pre-line leading-relaxed">
                  {questionText || 'Question prompt will appear here...'}
                </h3>

                {codeSnippet && (
                  <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                    {codeSnippet}
                  </pre>
                )}

                <div className="space-y-2 pt-1">
                  {options.map((opt, i) => {
                    const isCorrect = correctOptionIndex === i;
                    return (
                      <div
                        key={i}
                        className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                          isCorrect
                            ? 'border-slate-900 bg-slate-50 text-slate-900 font-medium ring-1 ring-slate-900/10'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-6 h-6 rounded font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                            isCorrect ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {opt.label}
                          </span>
                          <span className="truncate">{opt.text || `Option ${opt.label}`}</span>
                        </div>
                        {isCorrect && (
                          <span className="text-xs font-semibold text-slate-900 bg-slate-200/80 px-2 py-0.5 rounded shrink-0">
                            Correct Answer
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                  <div className="font-semibold text-slate-900">
                    Explanation
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    {explanation || 'Explanation will appear here.'}
                  </p>
                  {trapAnalysis && (
                    <div className="text-slate-600 text-xs pt-1 border-t border-slate-200/60 mt-2">
                      <strong className="text-slate-800">Distractor Note:</strong> {trapAnalysis}
                    </div>
                  )}
                  {sourceRef && (
                    <div className="text-slate-500 text-[11px] pt-1">
                      Source: {sourceRef}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Back to Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
