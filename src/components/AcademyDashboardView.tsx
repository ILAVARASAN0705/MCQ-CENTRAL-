import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Users, 
  FileText, 
  TrendingUp, 
  Award, 
  Calendar, 
  Plus, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  GraduationCap, 
  Search, 
  BarChart3, 
  ShieldCheck, 
  BookOpen, 
  Send, 
  X, 
  Check, 
  ChevronRight, 
  Sparkles,
  Layers,
  ArrowRight
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MockTestSeries, BatchInfo, ExamStream } from '../types';
import { AcademyInsights } from './AcademyInsights';

export const AcademyDashboardView: React.FC = () => {
  const { 
    academyProfile, 
    updateAcademyProfile, 
    mockTests, 
    publishMockTest, 
    createMockTest, 
    batches, 
    createBatch, 
    students,
    mcqs,
    setAppMode,
    currentView,
    setCurrentView
  } = useMCQ();

  const [activeTab, setActiveTab] = useState<'insights' | 'tests' | 'students' | 'batches' | 'qbank'>('insights');

  // Sync activeTab when currentView changes
  useEffect(() => {
    if (currentView === 'academy-insights') setActiveTab('insights');
    else if (currentView === 'academy-tests') setActiveTab('tests');
    else if (currentView === 'academy-students') setActiveTab('students');
    else if (currentView === 'academy-batches') setActiveTab('batches');
  }, [currentView]);

  const [testFilter, setTestFilter] = useState<'all' | 'published' | 'scheduled' | 'draft'>('all');
  const [searchStudent, setSearchStudent] = useState('');
  
  // Create Test Modal state
  const [isCreateTestOpen, setIsCreateTestOpen] = useState(false);
  const [newTestForm, setNewTestForm] = useState({
    title: '',
    examTarget: 'UPSC CSE 2026',
    stream: 'govt' as ExamStream,
    durationMinutes: 120,
    totalMarks: 200,
    negativeMarkingRatio: 0.33,
    questionCount: 50,
    enrolledAspirants: 120,
    status: 'published' as 'published' | 'scheduled' | 'draft',
    scheduledDate: 'Active Now',
  });

  // Create Batch Modal state
  const [isCreateBatchOpen, setIsCreateBatchOpen] = useState(false);
  const [newBatchForm, setNewBatchForm] = useState({
    name: '',
    code: '',
    targetExam: 'UPSC CSE 2026',
    stream: 'govt' as ExamStream,
    studentCount: 50,
    startDate: 'Oct 2026',
    facultyLead: 'Dr. Vasudha Rao',
    nextScheduledTest: 'Comprehensive Diagnostic Test',
  });

  // Filtered mock tests
  const filteredTests = mockTests.filter((test) => {
    if (testFilter === 'all') return true;
    return test.status === testFilter;
  });

  // Filtered students
  const filteredStudents = students.filter((s) => {
    const q = searchStudent.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.handle.toLowerCase().includes(q) || s.batchName.toLowerCase().includes(q);
  });

  const handleCreateTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestForm.title.trim()) return;

    createMockTest({
      title: newTestForm.title.trim(),
      examTarget: newTestForm.examTarget,
      stream: newTestForm.stream,
      durationMinutes: Number(newTestForm.durationMinutes),
      totalMarks: Number(newTestForm.totalMarks),
      negativeMarkingRatio: Number(newTestForm.negativeMarkingRatio),
      questionCount: Number(newTestForm.questionCount),
      enrolledAspirants: Number(newTestForm.enrolledAspirants),
      status: newTestForm.status,
      scheduledDate: newTestForm.scheduledDate,
      questionIds: ['mcq-1', 'mcq-2'],
    });

    setIsCreateTestOpen(false);
    setNewTestForm({
      title: '',
      examTarget: 'UPSC CSE 2026',
      stream: 'govt',
      durationMinutes: 120,
      totalMarks: 200,
      negativeMarkingRatio: 0.33,
      questionCount: 50,
      enrolledAspirants: 120,
      status: 'published',
      scheduledDate: 'Active Now',
    });
  };

  const handleCreateBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchForm.name.trim() || !newBatchForm.code.trim()) return;

    createBatch({
      name: newBatchForm.name.trim(),
      code: newBatchForm.code.trim().toUpperCase(),
      targetExam: newBatchForm.targetExam,
      stream: newBatchForm.stream,
      studentCount: Number(newBatchForm.studentCount),
      startDate: newBatchForm.startDate,
      facultyLead: newBatchForm.facultyLead,
      nextScheduledTest: newBatchForm.nextScheduledTest,
    });

    setIsCreateBatchOpen(false);
    setNewBatchForm({
      name: '',
      code: '',
      targetExam: 'UPSC CSE 2026',
      stream: 'govt',
      studentCount: 50,
      startDate: 'Oct 2026',
      facultyLead: 'Dr. Vasudha Rao',
      nextScheduledTest: 'Comprehensive Diagnostic Test',
    });
  };

  const totalEnrolledAcrossBatches = batches.reduce((sum, b) => sum + b.studentCount, 0);

  return (
    <div className="space-y-6">
      {/* Academy Institutional Header Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl ${academyProfile.logoColor} text-white font-bold text-2xl flex items-center justify-center shadow-md shadow-emerald-200 shrink-0`}>
              <Building2 className="w-8 h-8" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {academyProfile.name}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Verified Academy Consortium
                </span>
                <span className="text-xs font-mono font-medium text-slate-500">
                  {academyProfile.code}
                </span>
              </div>

              <p className="text-xs text-slate-600 mt-1">
                {academyProfile.tagline} · Est. {academyProfile.established}
              </p>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-2">
                <span>Director Contact: {academyProfile.contactEmail}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-emerald-700">{academyProfile.faculties.length} Senior Faculty Leads</span>
              </div>
            </div>
          </div>

          {/* Quick Actions & Mode Switch info */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-auto">
            <button
              onClick={() => {
                setAppMode('aspirant');
                setCurrentView('feed');
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
              title="Test the experience from an aspirant student view"
            >
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <span>Preview as Aspirant</span>
            </button>

            <button
              onClick={() => setIsCreateTestOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm shadow-emerald-200 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ New Mock Test Series</span>
            </button>
          </div>
        </div>

        {/* Operational KPI Ribbon */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Enrolled Aspirants</span>
            <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
              {totalEnrolledAcrossBatches}
            </span>
            <span className="block text-[10px] text-slate-400">Across {batches.length} Active Batches</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Mock Test Series</span>
            <span className="text-xl font-bold font-mono text-emerald-600 tabular-nums">
              {mockTests.length}
            </span>
            <span className="block text-[10px] text-slate-400">
              {mockTests.filter((t) => t.status === 'published').length} Live Tests
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Mean Cohort Accuracy</span>
            <span className="text-xl font-bold font-mono text-indigo-600 tabular-nums">
              {academyProfile.avgCohortAccuracy}%
            </span>
            <span className="block text-[10px] text-slate-400">Target baseline: 70%</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Completed Attempts</span>
            <span className="text-xl font-bold font-mono text-amber-600 tabular-nums">
              {mockTests.reduce((sum, t) => sum + t.completedAttempts, 0)}
            </span>
            <span className="block text-[10px] text-slate-400">Total Candidate Papers</span>
          </div>
        </div>
      </div>

      {/* Main Management Tabs */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Tab Headers */}
        <div className="flex items-center border-b border-slate-200/80 px-4 bg-slate-50/60 overflow-x-auto">
          <button
            onClick={() => {
              setActiveTab('insights');
              setCurrentView('academy-insights');
            }}
            className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'insights'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Academy Insights</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-semibold">
              Live
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab('tests');
              setCurrentView('academy-tests');
            }}
            className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'tests'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Mock Test Series & DPPs ({mockTests.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('students');
              setCurrentView('academy-students');
            }}
            className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'students'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Cohort & Student Diagnostics</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('batches');
              setCurrentView('academy-batches');
            }}
            className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'batches'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Batch Management ({batches.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('qbank')}
            className={`py-3 px-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'qbank'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Institutional Question Repository</span>
          </button>
        </div>

        {/* Tab 0: Academy Insights */}
        {activeTab === 'insights' && (
          <div className="p-5 sm:p-6">
            <AcademyInsights />
          </div>
        )}

        {/* Tab 1: Mock Test Series */}
        {activeTab === 'tests' && (
          <div className="p-5 sm:p-6 space-y-5">
            {/* Filter Sub-bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs font-medium">
                {(['all', 'published', 'scheduled', 'draft'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setTestFilter(st)}
                    className={`px-3 py-1 rounded-md transition-colors capitalize ${
                      testFilter === st
                        ? 'bg-white text-emerald-700 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setIsCreateTestOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Mock Test</span>
              </button>
            </div>

            {/* Test Cards List */}
            <div className="space-y-3.5">
              {filteredTests.map((test) => (
                <div
                  key={test.id}
                  className="p-4 sm:p-5 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider font-mono">
                          {test.examTarget}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs text-slate-500 font-medium">
                          {test.durationMinutes} mins
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs text-slate-500 font-mono">
                          {test.totalMarks} Marks (Penalty -{test.negativeMarkingRatio})
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        {test.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md capitalize ${
                          test.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : test.status === 'scheduled'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {test.status === 'published' ? '● Active Live' : test.status}
                      </span>
                    </div>
                  </div>

                  {/* Quantitative Metrics Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Questions</span>
                      <span className="font-semibold text-slate-800 font-mono">{test.questionCount} MCQs</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block text-[10px]">Enrolled Aspirants</span>
                      <span className="font-semibold text-slate-800 font-mono">{test.enrolledAspirants} students</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block text-[10px]">Completed Attempts</span>
                      <span className="font-semibold text-slate-800 font-mono">{test.completedAttempts} submitted</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block text-[10px]">Avg / Highest Score</span>
                      <span className="font-semibold text-emerald-700 font-mono">
                        {test.avgScore > 0 ? `${test.avgScore} / ${test.highestScore}` : 'Evaluation pending'}
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center justify-between pt-2 text-xs">
                    <span className="text-slate-600 text-[11px]">
                      Created {test.createdAt} · Schedule: {test.scheduledDate || 'Immediate'}
                    </span>

                    <div className="flex items-center gap-2">
                      {test.status !== 'published' && (
                        <button
                          onClick={() => publishMockTest(test.id)}
                          className="px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md font-semibold border border-emerald-200 transition-colors"
                        >
                          Publish Live to Batch
                        </button>
                      )}
                      <button
                        onClick={() => {
                          alert(`Scorecard analytics for "${test.title}": 94% students submitted within time. Top ranker: Rohan Deshmukh (148/200).`);
                        }}
                        className="px-2.5 py-1 text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-md font-medium border border-slate-200 transition-colors"
                      >
                        Cohort Scoreboard
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Cohort & Student Diagnostics */}
        {activeTab === 'students' && (
          <div className="p-5 sm:p-6 space-y-5">
            {/* Warning Diagnostic Alert */}
            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-900">
                  Automated Faculty Syllabus Alert: High Error Rate Detected
                </h4>
                <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  64% of aspirants in <strong className="font-semibold">UPSC-26-ALPHA</strong> marked the trap distractor for <em>Article 32 & Writs Jurisdiction</em>. Recommend scheduling a 30-minute faculty masterclass.
                </p>
              </div>
            </div>

            {/* Student Search */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative max-w-sm w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search student by name, handle, or batch..."
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <span className="text-xs text-slate-500 font-mono">
                Showing {filteredStudents.length} Aspirants
              </span>
            </div>

            {/* Student Roster Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Rank & Aspirant</th>
                    <th className="py-2.5 px-3">Batch & Target</th>
                    <th className="py-2.5 px-3 font-mono">Tests Taken</th>
                    <th className="py-2.5 px-3 font-mono">Avg Score</th>
                    <th className="py-2.5 px-3 font-mono">Accuracy</th>
                    <th className="py-2.5 px-3">Identified Weak Areas</th>
                    <th className="py-2.5 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-slate-400 w-4">
                            #{st.rank}
                          </span>
                          <div className={`w-7 h-7 rounded-full ${st.avatarColor} text-white font-bold flex items-center justify-center text-xs shrink-0`}>
                            {st.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{st.name}</div>
                            <div className="text-[10px] text-slate-600 font-mono">@{st.handle}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-mono text-slate-700 font-semibold block">{st.batchName}</span>
                        <span className="text-[10px] text-slate-600">{st.enrolledExam}</span>
                      </td>

                      <td className="py-3 px-3 font-mono font-semibold text-slate-800">
                        {st.testsAttempted}
                      </td>

                      <td className="py-3 px-3 font-mono font-bold text-slate-900">
                        {st.avgScore}
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-emerald-600">
                          {st.avgAccuracy}%
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {st.weakTopics.map((w, idx) => (
                            <span key={idx} className="text-[10px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                              {w}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <button
                          onClick={() => alert(`Sending tailored revision paper to ${st.name} based on identified weaknesses.`)}
                          className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold hover:underline"
                        >
                          Assign DPP
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Batch Management */}
        {activeTab === 'batches' && (
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Active Academy Batches</h3>
                <p className="text-xs text-slate-500">Coaching cohorts, student rosters, and scheduled exam dates</p>
              </div>

              <button
                onClick={() => setIsCreateBatchOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Create Cohort Batch</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {batches.map((batch) => (
                <div key={batch.id} className="p-4 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition-all space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {batch.code}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-1.5">
                        {batch.name}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Target: {batch.targetExam} · Lead: {batch.facultyLead}
                      </p>
                    </div>

                    <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-1 rounded-md">
                      {batch.studentCount} Students
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs flex items-center justify-between text-slate-600">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Next Scheduled Exam</span>
                      <span className="font-semibold text-slate-800">{batch.nextScheduledTest}</span>
                    </div>

                    <button
                      onClick={() => alert(`Opening student roster for ${batch.name}`)}
                      className="text-emerald-700 font-semibold text-xs hover:underline"
                    >
                      Manage Roster →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Institutional Question Repository */}
        {activeTab === 'qbank' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Institutional Question Repository</h3>
                <p className="text-xs text-slate-500">Curated MCQs authored by faculty leads. Broadcast to public feed or include in test series.</p>
              </div>

              <button
                onClick={() => {
                  alert('Broadcasting 3 verified Academy questions with "Official Institute" seal to the public MCQ Central timeline!');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Broadcast to Public Feed</span>
              </button>
            </div>

            <div className="space-y-3">
              {mcqs.slice(0, 5).map((q) => (
                <div key={q.id} className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2 text-slate-500 text-[11px] mb-1">
                      <span className="font-bold text-emerald-800 font-mono">Verified Academy Item</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.examTarget}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.subTopic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700">{q.difficulty}</span>
                    </div>
                    <p className="font-medium text-slate-900 line-clamp-2">
                      {q.questionText}
                    </p>
                  </div>

                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {q.stats.totalAttempts} Peer Solves
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Create Mock Test Series */}
      {isCreateTestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Publish New Mock Test Series</h3>
              </div>
              <button
                onClick={() => setIsCreateTestOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTestSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Test Title</label>
                <input
                  type="text"
                  placeholder="e.g. UPSC CSE Prelims Full-Length Test #5 (GS Paper 1)"
                  value={newTestForm.title}
                  onChange={(e) => setNewTestForm({ ...newTestForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Exam</label>
                  <input
                    type="text"
                    value={newTestForm.examTarget}
                    onChange={(e) => setNewTestForm({ ...newTestForm, examTarget: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stream Track</label>
                  <select
                    value={newTestForm.stream}
                    onChange={(e) => setNewTestForm({ ...newTestForm, stream: e.target.value as ExamStream })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="govt">Civil Services & Govt</option>
                    <option value="tech">Tech & CS (GATE)</option>
                    <option value="medical">Medical (NEET PG)</option>
                    <option value="engineering">Engineering (JEE)</option>
                    <option value="business">Business & Quant (CAT)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Questions</label>
                  <input
                    type="number"
                    value={newTestForm.questionCount}
                    onChange={(e) => setNewTestForm({ ...newTestForm, questionCount: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    value={newTestForm.durationMinutes}
                    onChange={(e) => setNewTestForm({ ...newTestForm, durationMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={newTestForm.totalMarks}
                    onChange={(e) => setNewTestForm({ ...newTestForm, totalMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateTestOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Publish Test
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Cohort Batch */}
      {isCreateBatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Create New Cohort Batch</h3>
              </div>
              <button
                onClick={() => setIsCreateBatchOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBatchSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Batch Name</label>
                <input
                  type="text"
                  placeholder="e.g. UPSC CSE 2026 Weekend Mains & Prelims"
                  value={newBatchForm.name}
                  onChange={(e) => setNewBatchForm({ ...newBatchForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Code</label>
                  <input
                    type="text"
                    placeholder="e.g. UPSC-26-BETA"
                    value={newBatchForm.code}
                    onChange={(e) => setNewBatchForm({ ...newBatchForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Capacity</label>
                  <input
                    type="number"
                    value={newBatchForm.studentCount}
                    onChange={(e) => setNewBatchForm({ ...newBatchForm, studentCount: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Faculty Lead</label>
                <input
                  type="text"
                  value={newBatchForm.facultyLead}
                  onChange={(e) => setNewBatchForm({ ...newBatchForm, facultyLead: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateBatchOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Register Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
