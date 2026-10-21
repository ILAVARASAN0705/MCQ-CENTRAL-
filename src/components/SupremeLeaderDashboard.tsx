import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Trash2, 
  CheckCircle2, 
  Layers, 
  Building2, 
  Users, 
  BarChart3, 
  Megaphone, 
  Plus, 
  Search, 
  Sparkles, 
  AlertTriangle,
  Award,
  KeyRound,
  Eye,
  FileText,
  Clock
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ExamStream, DifficultyLevel } from '../types';

export const SupremeLeaderDashboard: React.FC = () => {
  const {
    mcqs,
    deleteMCQAdmin,
    toggleVerifyMCQ,
    mockTests,
    createMockTest,
    batches,
    students,
    announcements,
    addAnnouncement,
    deleteAnnouncement,
    storedPDFs,
    userStats,
    lockSupremeLeader,
  } = useMCQ();

  const [activeTab, setActiveTab] = useState<'mcqs' | 'academy' | 'analytics' | 'announcements'>('mcqs');
  const [searchMCQ, setSearchMCQ] = useState('');
  const [streamFilter, setStreamFilter] = useState<string>('all');

  // Quick Test Form State
  const [testTitle, setTestTitle] = useState('');
  const [testExamTarget, setTestExamTarget] = useState('UPSC CSE 2026');
  const [testStream, setTestStream] = useState<ExamStream>('govt');
  const [testDuration, setTestDuration] = useState(120);
  const [testMarks, setTestMarks] = useState(200);
  const [testQuestions, setTestQuestions] = useState(50);

  // Quick Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'urgent'>('normal');

  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testTitle.trim()) return;
    createMockTest({
      title: testTitle.trim(),
      examTarget: testExamTarget,
      stream: testStream,
      durationMinutes: Number(testDuration),
      totalMarks: Number(testMarks),
      negativeMarkingRatio: 0.33,
      questionCount: Number(testQuestions),
      enrolledAspirants: 150,
      status: 'published',
      scheduledDate: 'Active Now',
      questionIds: mcqs.slice(0, Number(testQuestions)).map((m) => m.id),
    });
    setTestTitle('');
    alert('Mock Test published to Academy successfully!');
  };

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    addAnnouncement({
      title: annTitle.trim(),
      content: annContent.trim(),
      active: true,
      priority: annPriority,
    });
    setAnnTitle('');
    setAnnContent('');
    alert('Announcement published across platform!');
  };

  const filteredMCQs = mcqs.filter((m) => {
    if (streamFilter !== 'all' && m.stream !== streamFilter) return false;
    if (searchMCQ.trim()) {
      const q = searchMCQ.toLowerCase();
      return (
        m.questionText.toLowerCase().includes(q) ||
        m.examTarget.toLowerCase().includes(q) ||
        m.subTopic.toLowerCase().includes(q) ||
        m.author.name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Supreme Leader Command Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-amber-500/30 shadow-lg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-600 to-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tracking-wider text-amber-400 uppercase font-bold">
                  Supreme Leader Console
                </span>
                <span className="text-[10px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/30 font-mono">
                  Master Auth
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-white">Platform Command & Moderation</h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-right hidden md:block">
              <div className="text-[11px] text-slate-400">Secret Passcode</div>
              <div className="text-xs font-mono font-bold text-amber-300">1337 (Active)</div>
            </div>
            <button
              onClick={lockSupremeLeader}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-red-950/60 text-slate-200 hover:text-red-400 rounded-xl text-xs font-bold border border-slate-700 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Terminal</span>
            </button>
          </div>
        </div>

        {/* Global Vital Stats Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800">
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Total MCQs</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5 tabular-nums">
              {mcqs.length}
            </div>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Academy Tests</div>
            <div className="text-xl font-bold font-mono text-amber-400 mt-0.5 tabular-nums">
              {mockTests.length}
            </div>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Enrolled Students</div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
              {students.length}
            </div>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Vault Documents</div>
            <div className="text-xl font-bold font-mono text-blue-400 mt-0.5 tabular-nums">
              {storedPDFs.length}
            </div>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-800 overflow-x-auto pb-1 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('mcqs')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'mcqs'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            MCQ Moderation ({mcqs.length})
          </button>
          <button
            onClick={() => setActiveTab('academy')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'academy'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Publish Academy Test
          </button>
          <button
            onClick={() => setActiveTab('announcements')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'announcements'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Broadcast Notices ({announcements.length})
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Cohort Analytics
          </button>
        </div>
      </div>

      {/* TAB 1: MCQ MODERATION CENTER */}
      {activeTab === 'mcqs' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">MCQ Content Management</h3>
              <p className="text-xs text-slate-500">
                Endorse verified mentor questions or purge low-quality submissions.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter questions..."
                  value={searchMCQ}
                  onChange={(e) => setSearchMCQ(e.target.value)}
                  className="text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <select
                value={streamFilter}
                onChange={(e) => setStreamFilter(e.target.value)}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 font-medium"
              >
                <option value="all">All Tracks</option>
                <option value="govt">Civil Services & Govt</option>
                <option value="tech">Tech & CS</option>
                <option value="medical">Medical</option>
                <option value="business">Business & Quant</option>
              </select>
            </div>
          </div>

          {/* MCQs Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-3 font-semibold">Question / Focus</th>
                  <th className="p-3 font-semibold">Author</th>
                  <th className="p-3 font-semibold">Track & Target</th>
                  <th className="p-3 font-semibold text-center">Mentor Status</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMCQs.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 max-w-md">
                      <div className="font-bold text-slate-900 line-clamp-1">{m.questionText}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {m.subTopic} · {m.stats.totalAttempts} attempts · {m.stats.likes} likes
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-medium text-slate-800">{m.author.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{m.author.handle}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">
                        {m.examTarget}
                      </span>
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => toggleVerifyMCQ(m.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                          m.author.verifiedMentor
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{m.author.verifiedMentor ? 'Verified Mentor' : 'Standard'}</span>
                      </button>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          if (window.confirm('Delete this MCQ from the platform?')) {
                            deleteMCQAdmin(m.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete Question"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ACADEMY TEST PUBLISHER */}
      {activeTab === 'academy' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 max-w-2xl">
          <div>
            <h3 className="font-bold text-base text-slate-900">Publish Official Academy Test Series</h3>
            <p className="text-xs text-slate-500">
              Instantly deploy scheduled mock exams into the public Academy portal.
            </p>
          </div>

          <form onSubmit={handleCreateTest} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Test Series Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. All-India UPSC Prelims Mock Exam 05"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Target Exam</label>
                <input
                  type="text"
                  value={testExamTarget}
                  onChange={(e) => setTestExamTarget(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Track</label>
                <select
                  value={testStream}
                  onChange={(e) => setTestStream(e.target.value as ExamStream)}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="govt">Civil Services & Govt</option>
                  <option value="tech">Tech & CS</option>
                  <option value="medical">Medical</option>
                  <option value="business">Business & Quant</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Duration (mins)</label>
                <input
                  type="number"
                  value={testDuration}
                  onChange={(e) => setTestDuration(Number(e.target.value))}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Total Marks</label>
                <input
                  type="number"
                  value={testMarks}
                  onChange={(e) => setTestMarks(Number(e.target.value))}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Questions</label>
                <input
                  type="number"
                  value={testQuestions}
                  onChange={(e) => setTestQuestions(Number(e.target.value))}
                  className="w-full text-xs border border-slate-200 rounded-lg p-2"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
            >
              Publish Test to Academy Portal
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PLATFORM BROADCASTS */}
      {activeTab === 'announcements' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div>
            <h3 className="font-bold text-base text-slate-900">Broadcast Announcements</h3>
            <p className="text-xs text-slate-500">
              Publish platform-wide bulletins visible to all community aspirants.
            </p>
          </div>

          <form onSubmit={handleCreateAnnouncement} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Notice Headline *</label>
              <input
                type="text"
                required
                placeholder="e.g. UPSC CSE 2026 Prelims Mock Exam 03 Live Now"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded-lg p-2 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Announcement Content *</label>
              <textarea
                rows={2}
                required
                placeholder="Details of the announcement..."
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded-lg p-2 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 font-medium">Priority:</span>
                <button
                  type="button"
                  onClick={() => setAnnPriority('normal')}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                    annPriority === 'normal' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setAnnPriority('urgent')}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                    annPriority === 'urgent' ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  Urgent Notice
                </button>
              </div>

              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
              >
                Broadcast Notice
              </button>
            </div>
          </form>

          {/* Existing Notices List */}
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Active Bulletins ({announcements.length})
            </h4>
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="p-3 rounded-xl border border-slate-200 bg-white flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{ann.title}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold ${
                        ann.priority === 'urgent'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {ann.priority.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1">{ann.content}</p>
                  <div className="text-[10px] text-slate-400 font-mono mt-1">{ann.date}</div>
                </div>

                <button
                  onClick={() => deleteAnnouncement(ann.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: COHORT ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-base text-slate-900">Enrolled Academy Student Cohorts</h3>
            <p className="text-xs text-slate-500">
              Live tracking across active test series candidates.
            </p>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-3 font-semibold">Student Name</th>
                  <th className="p-3 font-semibold">Enrolled Exam</th>
                  <th className="p-3 font-semibold">Batch</th>
                  <th className="p-3 font-semibold text-center">Avg Accuracy</th>
                  <th className="p-3 font-semibold text-center">All-India Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-3 font-medium text-slate-900">
                      <div>{s.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{s.handle}</div>
                    </td>
                    <td className="p-3 font-mono">{s.enrolledExam}</td>
                    <td className="p-3">{s.batchName}</td>
                    <td className="p-3 text-center font-mono font-bold text-emerald-600">
                      {s.avgAccuracy}%
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-slate-800">
                      #{s.rank}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
