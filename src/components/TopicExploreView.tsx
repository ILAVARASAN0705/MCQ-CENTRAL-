import React from 'react';
import { 
  Terminal, 
  Landmark, 
  Stethoscope, 
  Compass, 
  TrendingUp, 
  ArrowRight,
  BookOpen
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ExamStream } from '../types';

interface TrackTopic {
  title: string;
  count: number;
  highYield: boolean;
  filterKeyword: string;
}

interface TrackSection {
  stream: ExamStream;
  title: string;
  exam: string;
  icon: React.ElementType;
  color: string;
  topics: TrackTopic[];
}

const TRACKS_DATA: TrackSection[] = [
  {
    stream: 'tech',
    title: 'Computer Science & Software Systems',
    exam: 'GATE CS, LeetCode System Design, Developer OA',
    icon: Terminal,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    topics: [
      { title: 'Dynamic Programming & Recurrences', count: 48, highYield: true, filterKeyword: 'Dynamic Programming' },
      { title: 'Database Transactions & ACID Levels', count: 34, highYield: true, filterKeyword: 'Database' },
      { title: 'TCP/IP & Congestion Control', count: 28, highYield: false, filterKeyword: 'TCP' },
      { title: 'Operating Systems & Virtual Memory', count: 32, highYield: true, filterKeyword: 'Memory' },
      { title: 'Graph Invariants & Shortest Paths', count: 22, highYield: false, filterKeyword: 'Graph' },
    ],
  },
  {
    stream: 'govt',
    title: 'Civil Services & Public Administration',
    exam: 'UPSC CSE (Prelims & Mains), State PSCs, RBI Grade B',
    icon: Landmark,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
    topics: [
      { title: 'Indian Constitution & Judicial Writs', count: 62, highYield: true, filterKeyword: 'Writ' },
      { title: 'Monetary Policy & Reserve Bank OMO', count: 45, highYield: true, filterKeyword: 'Reserve Bank' },
      { title: 'Modern Indian National Movement', count: 38, highYield: false, filterKeyword: 'Swadeshi' },
      { title: 'Environment & Climate Conventions', count: 41, highYield: true, filterKeyword: 'Environment' },
      { title: 'Fiscal Deficit & Public Finance', count: 29, highYield: false, filterKeyword: 'Fiscal' },
    ],
  },
  {
    stream: 'medical',
    title: 'Medical Sciences & Clinical Reasoning',
    exam: 'NEET PG, INI-CET, USMLE Steps 1 & 2',
    icon: Stethoscope,
    color: 'text-teal-700 bg-teal-50 border-teal-200',
    topics: [
      { title: 'Cardiovascular Pharmacology & Digoxin', count: 54, highYield: true, filterKeyword: 'Digoxin' },
      { title: 'Pericardial Pathologies & Tamponade', count: 36, highYield: true, filterKeyword: 'Tamponade' },
      { title: 'Acid-Base Disorders & Anion Gap', count: 42, highYield: true, filterKeyword: 'Acid' },
      { title: 'Antibiotic Mechanisms & Resistance', count: 31, highYield: false, filterKeyword: 'Antibiotic' },
      { title: 'Clinical Neuro-anatomy & Stroke Syndromes', count: 26, highYield: false, filterKeyword: 'Neuro' },
    ],
  },
  {
    stream: 'engineering',
    title: 'Physical & Engineering Sciences',
    exam: 'JEE Advanced, GATE Mechanical & Electrical',
    icon: Compass,
    color: 'text-blue-700 bg-blue-50 border-blue-200',
    topics: [
      { title: 'Rigid Body Rotational Dynamics', count: 58, highYield: true, filterKeyword: 'rolling' },
      { title: 'Thermodynamics & Irreversible Free Expansion', count: 41, highYield: true, filterKeyword: 'expansion' },
      { title: 'Electromagnetic Induction & Flux Rules', count: 35, highYield: false, filterKeyword: 'Induction' },
      { title: 'Fluid Mechanics & Navier-Stokes Invariants', count: 29, highYield: true, filterKeyword: 'Fluid' },
    ],
  },
  {
    stream: 'business',
    title: 'Business Aptitude & Quantitative Strategy',
    exam: 'CAT (IIMs), GMAT Focus, CFA Institute',
    icon: TrendingUp,
    color: 'text-violet-700 bg-violet-50 border-violet-200',
    topics: [
      { title: 'Number Theory & Remainder Congruences', count: 51, highYield: true, filterKeyword: 'Remainder' },
      { title: 'Modigliani-Miller & Capital Structure', count: 39, highYield: true, filterKeyword: 'Modigliani' },
      { title: 'Data Sufficiency & Permutations', count: 33, highYield: false, filterKeyword: 'Data' },
      { title: 'Time, Speed & Circular Tracks', count: 28, highYield: true, filterKeyword: 'Speed' },
    ],
  },
];

export const TopicExploreView: React.FC = () => {
  const { setCurrentStream, setSearchQuery, setCurrentView } = useMCQ();

  const handleSelectTopic = (stream: ExamStream, keyword: string) => {
    setCurrentStream(stream);
    setSearchQuery(keyword);
    setCurrentView('feed');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Explore Syllabi & Knowledge Tracks</h2>
            <p className="text-xs text-slate-500">
              Browse curriculum-aligned exam tracks, high-yield diagnostic questions, and community question banks.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 sm:space-y-6">
        {TRACKS_DATA.map((track) => {
          const Icon = track.icon;
          return (
            <div key={track.stream} className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-3.5 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 mb-3.5 sm:mb-4">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center border shrink-0 ${track.color}`}>
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">{track.title}</h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 truncate">{track.exam}</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setCurrentStream(track.stream);
                    setSearchQuery('');
                    setCurrentView('feed');
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 self-start sm:self-auto py-1 px-1.5 rounded-md hover:bg-indigo-50/60 active:scale-95 transition-all"
                >
                  <span>View All Stream MCQs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {track.topics.map((t, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSelectTopic(track.stream, t.filterKeyword)}
                    className="p-3 text-left rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono text-slate-400">0{idx + 1}</span>
                        {t.highYield && (
                          <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/50">
                            High-Yield
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors">
                        {t.title}
                      </h4>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 font-mono">
                      <span>{t.count} MCQs</span>
                      <span className="text-slate-400 group-hover:text-indigo-600 transition-colors">→</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
