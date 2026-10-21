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
    title: 'Computer Science, Artificial Intelligence & Software Systems',
    exam: 'Algorithms, Neural Networks, Distributed Systems & Cybersecurity',
    icon: Terminal,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    topics: [
      { title: 'Neural Networks & Transformer Attention', count: 52, highYield: true, filterKeyword: 'Attention' },
      { title: 'Dynamic Programming & Recurrences', count: 48, highYield: true, filterKeyword: 'Dynamic Programming' },
      { title: 'Database Transactions & ACID Isolation', count: 34, highYield: true, filterKeyword: 'Database' },
      { title: 'TCP/IP Congestion & Distributed Consensus', count: 28, highYield: false, filterKeyword: 'TCP' },
      { title: 'Operating Systems & Virtual Memory', count: 32, highYield: true, filterKeyword: 'Memory' },
    ],
  },
  {
    stream: 'govt',
    title: 'World History, Geopolitics & Global Governance',
    exam: 'World Civilizations, International Law, Treaties & Diplomacy',
    icon: Landmark,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
    topics: [
      { title: 'The Renaissance & Scientific Revolution', count: 46, highYield: true, filterKeyword: 'Renaissance' },
      { title: 'United Nations Charter & Geneva Conventions', count: 39, highYield: true, filterKeyword: 'Geneva' },
      { title: 'World War Geopolitics & Cold War Treaties', count: 44, highYield: true, filterKeyword: 'Cold War' },
      { title: 'Global Climate Accords & Paris Agreement', count: 35, highYield: false, filterKeyword: 'Climate' },
      { title: 'Constitutional Law & Democratic Invariants', count: 41, highYield: true, filterKeyword: 'Constitutional' },
    ],
  },
  {
    stream: 'medical',
    title: 'Medical Sciences, Human Biology & Neuroscience',
    exam: 'Cellular Biology, Pharmacology, Immunology & Physiology',
    icon: Stethoscope,
    color: 'text-teal-700 bg-teal-50 border-teal-200',
    topics: [
      { title: 'Synaptic Transmission & Neurotransmitters', count: 58, highYield: true, filterKeyword: 'Synaptic' },
      { title: 'Cardiovascular Physiology & Hemodynamics', count: 47, highYield: true, filterKeyword: 'Cardiovascular' },
      { title: 'CRISPR Gene Editing & Epigenetics', count: 43, highYield: true, filterKeyword: 'CRISPR' },
      { title: 'Antibiotic Mechanisms & Bacterial Resistance', count: 36, highYield: false, filterKeyword: 'Antibiotic' },
      { title: 'Immunology, Antibodies & T-Cell Receptors', count: 40, highYield: true, filterKeyword: 'Immune' },
    ],
  },
  {
    stream: 'engineering',
    title: 'Physics, Astrophysics & Cosmology',
    exam: 'Quantum Mechanics, Relativity, Thermodynamics & Astronomy',
    icon: Compass,
    color: 'text-blue-700 bg-blue-50 border-blue-200',
    topics: [
      { title: 'General Relativity & Gravitational Waves', count: 54, highYield: true, filterKeyword: 'Relativity' },
      { title: 'Quantum Superposition & Wavefunctions', count: 61, highYield: true, filterKeyword: 'Quantum' },
      { title: 'Thermodynamics & Statistical Entropy', count: 38, highYield: true, filterKeyword: 'Entropy' },
      { title: 'Black Holes & Event Horizon Physics', count: 33, highYield: false, filterKeyword: 'Black Hole' },
    ],
  },
  {
    stream: 'business',
    title: 'Global Economics, Finance & Game Theory',
    exam: 'Macroeconomics, Behavioral Economics, Capital Markets & Strategy',
    icon: TrendingUp,
    color: 'text-violet-700 bg-violet-50 border-violet-200',
    topics: [
      { title: 'Nash Equilibrium & Strategic Game Theory', count: 55, highYield: true, filterKeyword: 'Nash' },
      { title: 'Macroeconomic Inflation & Central Bank Policy', count: 42, highYield: true, filterKeyword: 'Inflation' },
      { title: 'Behavioral Economics & Heuristics', count: 37, highYield: false, filterKeyword: 'Behavioral' },
      { title: 'Options Pricing, Derivatives & Black-Scholes', count: 31, highYield: true, filterKeyword: 'Options' },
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
            <h2 className="text-lg font-bold text-slate-900">Explore Worldwide Knowledge Domains</h2>
            <p className="text-xs text-slate-500">
              Explore open subject areas across computing, natural sciences, world history, medicine, and economics.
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
                    setCurrentStream('all');
                    setSearchQuery('');
                    setCurrentView('feed');
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 self-start sm:self-auto py-1 px-2 rounded-md hover:bg-emerald-50 active:scale-95 transition-all"
                >
                  <span>Jump to Live Feed</span>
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
