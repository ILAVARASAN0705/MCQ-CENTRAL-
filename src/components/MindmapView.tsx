import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Calendar,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Plus,
  BookOpen,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MCQPost } from '../types';

interface MindmapViewProps {
  onOpenCreateModal: () => void;
  embedded?: boolean;
  customDeck?: MCQPost[];
  onSwitchToArena?: () => void;
  onSwitchToFlashcards?: () => void;
}

export interface MCQMindmapNode {
  id: string;
  post: MCQPost;
  years: string[];
  contentYears: string[];
  keywords: string[];
  correctAnswerText: string;
  x: number;
  y: number;
  degree: number;
}

export interface MCQThreadEdge {
  id: string;
  sourceId: string;
  targetId: string;
  sharedYears: string[];
  sharedWords: string[];
  matchType: 'year' | 'both' | 'word';
  primaryLabel: string;
}

const STOP_WORDS = new Set([
  'which', 'following', 'statement', 'statements', 'correct', 'incorrect',
  'consider', 'about', 'select', 'option', 'options', 'answer', 'question',
  'questions', 'below', 'above', 'given', 'among', 'between', 'during',
  'under', 'every', 'their', 'there', 'where', 'while', 'should', 'would',
  'could', 'these', 'those', 'what', 'when', 'whose', 'whom', 'from', 'with',
  'into', 'through', 'after', 'before', 'other', 'first', 'second', 'third',
  'known', 'called', 'used', 'using', 'related', 'regarding', 'reference',
  'context', 'true', 'false', 'both', 'neither', 'none', 'only', 'many',
  'most', 'some', 'such', 'than', 'then', 'them', 'they', 'this', 'that',
  'have', 'has', 'had', 'were', 'been', 'being', 'does', 'did', 'will',
  'shall', 'may', 'might', 'must', 'can', 'cannot', 'also', 'very', 'much',
  'more', 'less', 'least', 'part', 'parts', 'type', 'types', 'form', 'forms',
  'general', 'competitive', 'exam', 'exams', 'world', 'global', 'central',
  'மற்றும்', 'என்பது', 'அல்லது', 'இருக்கும்', 'உள்ள', 'எந்த', 'கீழ்க்கண்ட',
  'கூற்றுகளில்', 'சரியானது', 'தவறானது', 'பற்றிய', 'குறித்து', 'என்ன',
]);

/**
 * Extracts years (e.g. 1757, 1857, 1947, 1950, 2024, 326 BC) from an MCQ.
 */
export function extractYearsFromMCQ(post: MCQPost): {
  allYears: string[];
  contentYears: string[];
} {
  const correctOpt = post.options.find((o) => o.id === post.correctOptionId);
  const optionsText = post.options.map((o) => o.text || '').join(' ');

  const contentCorpus = [
    post.questionText || '',
    correctOpt?.text || '',
    optionsText,
    post.explanation?.overview || '',
    post.explanation?.keyTakeaway || '',
    post.subTopic || '',
  ].join(' ');

  const contentYearSet = new Set<string>();

  // 1. 4-digit years (1000 - 2099)
  const fourDigitMatches = contentCorpus.match(/\b(1[0-9]{3}|20[0-9]{2})\b/g);
  if (fourDigitMatches) {
    fourDigitMatches.forEach((y) => contentYearSet.add(y));
  }

  // 2. Era years (e.g. "326 BC", "261 BCE")
  const eraMatches = contentCorpus.match(/\b([1-9][0-9]{1,3})\s*(?:BC|BCE|AD|CE)\b/gi);
  if (eraMatches) {
    eraMatches.forEach((y) => contentYearSet.add(y.toUpperCase().replace(/\s+/g, ' ')));
  }

  // 3. Numbered Constitutional Articles if present (e.g. "Article 153")
  const articleMatches = contentCorpus.match(/\b(?:Article|Art\.?|சரத்து|பிரிவு)\s*(\d+[A-Z]?)\b/gi);
  if (articleMatches) {
    articleMatches.forEach((m) => {
      const numMatch = m.match(/(\d+[A-Z]?)/i);
      if (numMatch) {
        contentYearSet.add(`Art. ${numMatch[1].toUpperCase()}`);
      }
    });
  }

  const allYearSet = new Set<string>(contentYearSet);

  if (allYearSet.size === 0 && post.examTarget) {
    const targetYears = post.examTarget.match(/\b(1[0-9]{3}|20[0-9]{2})\b/g);
    if (targetYears) {
      targetYears.forEach((y) => allYearSet.add(y));
    }
  }

  return {
    allYears: Array.from(allYearSet),
    contentYears: Array.from(contentYearSet),
  };
}

/**
 * Extracts significant related words from an MCQ.
 */
export function extractKeywordsFromMCQ(post: MCQPost): string[] {
  const correctOpt = post.options.find((o) => o.id === post.correctOptionId);

  const primaryText = [
    post.questionText || '',
    correctOpt?.text || '',
    post.subTopic || '',
    post.explanation?.overview || '',
  ].join(' ');

  const matches = primaryText.toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) || [];
  const freq = new Map<string, number>();

  matches.forEach((word) => {
    const clean = word.trim();
    if (clean.length < 4 || STOP_WORDS.has(clean)) return;
    freq.set(clean, (freq.get(clean) || 0) + 1);
  });

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);
}

export const MindmapView: React.FC<MindmapViewProps> = ({
  onOpenCreateModal,
  customDeck,
  onSwitchToArena,
}) => {
  const { mcqs, setCurrentView } = useMCQ();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [revealedExplanations, setRevealedExplanations] = useState<Record<string, boolean>>({});
  const [customPositions, setCustomPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [isDraggingCanvas, setIsDraggingCanvas] = useState<boolean>(false);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const hasMovedRef = useRef<boolean>(false);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    nodeX: number;
    nodeY: number;
  }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    nodeX: 0,
    nodeY: 0,
  });

  const sourceMCQs = useMemo(() => customDeck || mcqs, [customDeck, mcqs]);

  // Build Mindmap Nodes and Year/Word Threads
  const { nodes, edges } = useMemo(() => {
    const rawNodes = sourceMCQs.map((post) => {
      const { allYears, contentYears } = extractYearsFromMCQ(post);
      const keywords = extractKeywordsFromMCQ(post);
      const foundOpt = post.options.find((o) => o.id === post.correctOptionId);
      const correctAnswerText = foundOpt ? foundOpt.text : post.options[0]?.text || '';
      return {
        id: post.id,
        post,
        years: allYears,
        contentYears,
        keywords,
        correctAnswerText,
      };
    });

    const computedEdges: MCQThreadEdge[] = [];
    const degreeMap = new Map<string, number>();

    for (let i = 0; i < rawNodes.length; i++) {
      for (let j = i + 1; j < rawNodes.length; j++) {
        const a = rawNodes[i];
        const b = rawNodes[j];

        // 1. Match by Year (Primary mechanism)
        const sharedContentYears = a.contentYears.filter((y) => b.contentYears.includes(y));
        const sharedAllYears = a.years.filter((y) => b.years.includes(y));
        const sharedYears =
          sharedContentYears.length > 0 ? sharedContentYears : sharedAllYears;

        // 2. Match by Related Words
        const sharedWords = a.keywords.filter((w) => b.keywords.includes(w));

        const hasYearMatch = sharedYears.length > 0;
        const hasWordMatch = sharedWords.length > 0;

        if (!hasYearMatch && !hasWordMatch) continue;

        const matchType: 'year' | 'both' | 'word' =
          hasYearMatch && hasWordMatch ? 'both' : hasYearMatch ? 'year' : 'word';

        let primaryLabel = '';
        if (sharedYears.length > 0) {
          primaryLabel = sharedYears.join(', ');
        } else {
          primaryLabel = sharedWords[0] || '';
        }

        computedEdges.push({
          id: `edge-${a.id}-${b.id}`,
          sourceId: a.id,
          targetId: b.id,
          sharedYears,
          sharedWords,
          matchType,
          primaryLabel,
        });

        degreeMap.set(a.id, (degreeMap.get(a.id) || 0) + 1);
        degreeMap.set(b.id, (degreeMap.get(b.id) || 0) + 1);
      }
    }

    const centerX = 640;
    const centerY = 380;
    const total = rawNodes.length;

    const positionedNodes: MCQMindmapNode[] = rawNodes.map((n, index) => {
      const deg = degreeMap.get(n.id) || 0;
      const savedPos = customPositions[n.id];
      if (savedPos) {
        return { ...n, x: savedPos.x, y: savedPos.y, degree: deg };
      }

      if (total === 1) {
        return { ...n, x: centerX, y: centerY, degree: deg };
      }

      if (index === 0 && total > 3) {
        return { ...n, x: centerX, y: centerY, degree: deg };
      }

      const ringIndex = total > 3 ? index - 1 : index;
      const ringTotal = total > 3 ? total - 1 : total;
      const ringLayer = Math.floor(ringIndex / 6);
      const posInLayer = ringIndex % 6;
      const countInLayer = Math.min(6, ringTotal - ringLayer * 6);
      const angle =
        (posInLayer / Math.max(1, countInLayer)) * Math.PI * 2 -
        Math.PI / 2 +
        ringLayer * 0.35;

      const radiusX = 290 + ringLayer * 240;
      const radiusY = 200 + ringLayer * 175;

      return {
        ...n,
        x: Math.round(centerX + Math.cos(angle) * radiusX),
        y: Math.round(centerY + Math.sin(angle) * radiusY),
        degree: deg,
      };
    });

    return {
      nodes: positionedNodes,
      edges: computedEdges,
    };
  }, [sourceMCQs, customPositions]);

  useEffect(() => {
    if (!selectedNodeId && nodes.length > 0) {
      setSelectedNodeId(nodes[0].id);
    }
  }, [nodes, selectedNodeId]);

  const handleBack = () => {
    if (onSwitchToArena) {
      onSwitchToArena();
    } else {
      setCurrentView('feed');
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-mindmap-node]')) return;
    setIsDraggingCanvas(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      nodeX: 0,
      nodeY: 0,
    };
  };

  const handleNodeMouseDown = (e: React.MouseEvent, node: MCQMindmapNode) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;
    setDraggingNodeId(node.id);
    hasMovedRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      nodeX: node.x,
      nodeY: node.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingNodeId) {
      const dx = (e.clientX - dragStartRef.current.x) / zoom;
      const dy = (e.clientY - dragStartRef.current.y) / zoom;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        hasMovedRef.current = true;
      }
      setCustomPositions((prev) => ({
        ...prev,
        [draggingNodeId]: {
          x: Math.round(dragStartRef.current.nodeX + dx),
          y: Math.round(dragStartRef.current.nodeY + dy),
        },
      }));
      return;
    }

    if (isDraggingCanvas) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDraggingCanvas(false);
    setDraggingNodeId(null);
  };

  const handleResetCanvas = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCustomPositions({});
  };

  return (
    <div className="w-full min-h-[calc(100vh-1rem)] bg-white text-[#3a4149] relative overflow-hidden flex flex-col select-none">
      {/* Minimal Floating Top-Left Back Button & Top-Right Zoom Controls (All other options hidden) */}
      <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
        <button
          type="button"
          onClick={handleBack}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-100 text-[#3a4149] border border-neutral-300 shadow-sm text-xs font-bold transition-all active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="pointer-events-auto inline-flex items-center gap-1 bg-white border border-neutral-300 shadow-sm p-1 rounded-xl text-[#3a4149]">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 hover:bg-neutral-100 rounded-lg transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-mono font-semibold px-2 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 hover:bg-neutral-100 rounded-lg transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetCanvas}
            className="p-1.5 hover:bg-neutral-100 rounded-lg transition-colors"
            title="Reset Layout"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pure White Page Mindmap Stage */}
      {nodes.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white">
          <p className="text-sm font-bold text-[#3a4149] mb-1">
            No MCQs in Mindmap Yet
          </p>
          <p className="text-xs text-neutral-500 max-w-sm mb-4">
            Create an MCQ with a year (e.g., 1857, 1947, 1950, 2024) or keyword and it will automatically link via thread on this white page.
          </p>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="px-4 py-2 rounded-xl bg-[#3a4149] text-white text-xs font-bold hover:bg-black transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create MCQ</span>
          </button>
        </div>
      ) : (
        <div
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`flex-1 w-full min-h-[calc(100vh-1rem)] bg-white relative overflow-hidden ${
            isDraggingCanvas ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            backgroundImage: 'radial-gradient(#e5e7eb 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px',
          }}
        >
          <div
            className="w-[1280px] h-[760px] absolute left-1/2 top-1/2 origin-center"
            style={{
              transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`,
            }}
          >
            {/* SVG Layer for Thread Lines on White Page */}
            <svg
              className="w-[1280px] h-[760px] absolute inset-0 pointer-events-none"
              viewBox="0 0 1280 760"
            >
              {edges.map((edge) => {
                const source = nodes.find((n) => n.id === edge.sourceId);
                const target = nodes.find((n) => n.id === edge.targetId);
                if (!source || !target) return null;

                const isHighlighted =
                  selectedNodeId === source.id || selectedNodeId === target.id;
                const isYearMatch = edge.sharedYears.length > 0;

                const midX = (source.x + target.x) / 2;
                const midY = (source.y + target.y) / 2;
                const dx = target.x - source.x;
                const dy = target.y - source.y;
                const offset = 24;
                const norm = Math.hypot(dx, dy) || 1;
                const ctrlX = midX - (dy / norm) * offset;
                const ctrlY = midY + (dx / norm) * offset;

                const labelX = Math.round(0.25 * source.x + 0.5 * ctrlX + 0.25 * target.x);
                const labelY = Math.round(0.25 * source.y + 0.5 * ctrlY + 0.25 * target.y);

                return (
                  <g key={edge.id}>
                    {/* Thread Line */}
                    <path
                      d={`M ${source.x} ${source.y} Q ${ctrlX} ${ctrlY} ${target.x} ${target.y}`}
                      fill="none"
                      stroke={isHighlighted ? '#3a4149' : '#9ca3af'}
                      strokeWidth={isHighlighted ? 2.5 : 1.5}
                      strokeDasharray={isYearMatch ? undefined : '5 4'}
                    />

                    {/* Clean Thread Label Badge (Matched Year or Word) */}
                    {edge.primaryLabel && (
                      <g transform={`translate(${labelX}, ${labelY})`}>
                        <rect
                          x={-44}
                          y={-11}
                          width={88}
                          height={22}
                          rx={11}
                          fill={isHighlighted ? '#3a4149' : '#ffffff'}
                          stroke="#3a4149"
                          strokeWidth={1.2}
                        />
                        <text
                          x={0}
                          y={3.5}
                          textAnchor="middle"
                          fill={isHighlighted ? '#ffffff' : '#3a4149'}
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {edge.primaryLabel.length > 12
                            ? `${edge.primaryLabel.slice(0, 11)}…`
                            : edge.primaryLabel}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* MCQ Mindmap Nodes on White Page */}
            {nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isAnswerShown = Boolean(revealedAnswers[node.id]);
              const isExplanationShown = Boolean(revealedExplanations[node.id]);
              const explanationOverview = (node.post.explanation?.overview || '').trim();
              const hasValidExplanation =
                Boolean(explanationOverview) &&
                explanationOverview !== 'Review the solution steps carefully.' &&
                explanationOverview !== 'No detailed rationale available.';

              return (
                <div
                  key={node.id}
                  data-mindmap-node="true"
                  onMouseDown={(e) => handleNodeMouseDown(e, node)}
                  onClick={() => {
                    if (hasMovedRef.current) return;
                    setSelectedNodeId(node.id);
                    setRevealedAnswers((prev) => ({
                      ...prev,
                      [node.id]: !prev[node.id],
                    }));
                  }}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-56 sm:w-64 rounded-2xl bg-white p-3.5 text-left transition-shadow cursor-pointer ${
                    isSelected
                      ? 'z-30 border-2 border-[#3a4149] shadow-[0_12px_30px_rgba(0,0,0,0.12)]'
                      : 'z-10 border border-neutral-300 hover:border-neutral-500 shadow-sm'
                  }`}
                >
                  {/* Year Badges Row */}
                  {node.years.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap mb-1.5">
                      {node.years.map((yr) => (
                        <span
                          key={yr}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#3a4149] text-white text-[10px] font-mono font-bold"
                        >
                          <Calendar className="w-2.5 h-2.5" />
                          <span>{yr}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Question Text */}
                  <p className="text-xs font-bold text-[#3a4149] leading-snug break-words">
                    {node.post.questionText}
                  </p>

                  {/* Direct Answer & Optional Explanation (Shown when card is clicked) */}
                  {isAnswerShown ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 pt-2.5 border-t border-neutral-200 space-y-2 animate-in fade-in duration-150"
                    >
                      <div>
                        <span className="block text-[9px] font-mono uppercase tracking-wider text-neutral-400 font-bold">
                          Answer
                        </span>
                        <p className="text-xs font-extrabold text-[#3a4149] mt-0.5 break-words">
                          {node.correctAnswerText}
                        </p>
                      </div>

                      {hasValidExplanation && (
                        <div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRevealedExplanations((prev) => ({
                                ...prev,
                                [node.id]: !prev[node.id],
                              }));
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-700 hover:text-black underline cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>
                              {isExplanationShown ? 'Hide Explanation' : 'Explanation'}
                            </span>
                          </button>

                          {isExplanationShown && (
                            <p className="mt-1.5 text-[11px] text-neutral-600 leading-relaxed bg-neutral-50 p-2 rounded-lg border border-neutral-200 break-words">
                              {explanationOverview}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center justify-between text-[10px] text-neutral-400 font-medium">
                      <span>Click for answer</span>
                      {node.degree > 0 && (
                        <span className="font-mono font-semibold text-neutral-600">
                          {node.degree} {node.degree === 1 ? 'thread' : 'threads'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
