import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ComposedChart,
  Cell
} from 'recharts';
import { 
  TrendingUp, 
  BarChart3, 
  Users, 
  Target, 
  AlertTriangle, 
  CheckCircle2, 
  Download, 
  Calendar, 
  Filter, 
  Sparkles,
  ArrowUpRight,
  Clock,
  Layers,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const AcademyInsights: React.FC = () => {
  const { academyProfile, batches, mockTests, students } = useMCQ();
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [timeframe, setTimeframe] = useState<'14d' | '30d' | 'all'>('30d');
  const [activeMetricTab, setActiveMetricTab] = useState<'accuracy' | 'topics' | 'distribution' | 'efficiency'>('accuracy');

  // Multi-week performance trend data
  const trendData = useMemo(() => {
    // Multipliers for batch variation
    const mult = selectedBatchId === 'b-gate-1' ? 1.05 : selectedBatchId === 'b-neet-1' ? 0.98 : 1.0;
    
    return [
      { week: 'W1 (Aug 15)', avgAccuracy: Math.round(58.4 * mult), submissions: 320, passRate: 52, topPercentile: 82 },
      { week: 'W2 (Aug 22)', avgAccuracy: Math.round(62.1 * mult), submissions: 480, passRate: 58, topPercentile: 84 },
      { week: 'W3 (Aug 29)', avgAccuracy: Math.round(64.8 * mult), submissions: 610, passRate: 63, topPercentile: 87 },
      { week: 'W4 (Sep 05)', avgAccuracy: Math.round(69.2 * mult), submissions: 750, passRate: 69, topPercentile: 89 },
      { week: 'W5 (Sep 12)', avgAccuracy: Math.round(71.5 * mult), submissions: 890, passRate: 74, topPercentile: 91 },
      { week: 'W6 (Sep 19)', avgAccuracy: Math.round(73.8 * mult), submissions: 1040, passRate: 78, topPercentile: 93 },
      { week: 'Current (Sep 26)', avgAccuracy: Math.round(76.2 * mult), submissions: 1220, passRate: 81, topPercentile: 95 },
    ];
  }, [selectedBatchId]);

  // Topic mastery diagnostics
  const topicMasteryData = useMemo(() => {
    return [
      { topic: 'Polity & Writs', cohortAvg: 78, benchmark: 70, studentsTested: 680, trapRate: 22 },
      { topic: 'OS & Deadlocks', cohortAvg: 74, benchmark: 70, studentsTested: 420, trapRate: 26 },
      { topic: 'Pharma & Toxicology', cohortAvg: 69, benchmark: 70, studentsTested: 350, trapRate: 31 },
      { topic: 'Modern Indian History', cohortAvg: 72, benchmark: 68, studentsTested: 610, trapRate: 28 },
      { topic: 'Quant & Number Theory', cohortAvg: 83, benchmark: 75, studentsTested: 530, trapRate: 17 },
      { topic: 'Rotational Dynamics', cohortAvg: 62, benchmark: 68, studentsTested: 460, trapRate: 38 },
      { topic: 'Microbiology & Culture', cohortAvg: 76, benchmark: 70, studentsTested: 310, trapRate: 24 },
    ];
  }, []);

  // Score distribution across cohort
  const scoreDistributionData = useMemo(() => {
    return [
      { range: '0 - 40%', count: 85, label: 'Remedial Needed', color: '#F43F5E' },
      { range: '41 - 60%', count: 280, label: 'Developing', color: '#F59E0B' },
      { range: '61 - 75%', count: 560, label: 'Target Benchmark', color: '#10B981' },
      { range: '76 - 90%', count: 395, label: 'Rank Candidates', color: '#6366F1' },
      { range: '91 - 100%', count: 100, label: 'Top 1% Deciders', color: '#8B5CF6' },
    ];
  }, []);

  // Shared Question Sets efficiency and negative marks loss
  const testEfficiencyData = useMemo(() => {
    return mockTests.map((test, idx) => ({
      title: test.title.length > 22 ? `${test.title.slice(0, 22)}...` : test.title,
      fullTitle: test.title,
      attempts: test.completedAttempts || (210 + idx * 45),
      avgScore: Math.round(test.avgScore) || 72,
      penaltyLoss: Math.round(14 - idx * 1.5), // Average negative penalty percentage
    }));
  }, [mockTests]);

  // Selected batch info
  const currentBatch = batches.find((b) => b.id === selectedBatchId);

  return (
    <div className="space-y-6">
      {/* Top Filter and Controls Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-base font-bold text-slate-900">
                Academy Performance & Cohort Insights
              </h2>
              <span className="text-xs font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60 font-semibold">
                Live Aggregates
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Multi-batch aggregated learning curves, diagnostic retention, and question set completion across enrolled students.
            </p>
          </div>

          {/* Filters & Export */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Batch Selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="all">All Enrolled Batches (1,420 Aspirants)</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.studentCount} students)
                  </option>
                ))}
              </select>
            </div>

            {/* Timeframe selector */}
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                onClick={() => setTimeframe('14d')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  timeframe === '14d' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                }`}
              >
                14 Days
              </button>
              <button
                onClick={() => setTimeframe('30d')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  timeframe === '30d' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                }`}
              >
                30 Days
              </button>
              <button
                onClick={() => setTimeframe('all')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  timeframe === 'all' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                }`}
              >
                Full Cycle
              </button>
            </div>

            {/* Export Report CTA */}
            <button
              onClick={() => {
                alert('Exporting aggregated cohort performance data as CSV...');
              }}
              title="Export CSV Report"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>

        {/* Aggregated KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100 text-center">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Cohort Mean Accuracy</span>
            <div className="flex items-center justify-center gap-1 mt-0.5">
              <span className="text-xl font-bold font-mono text-emerald-600 tabular-nums">76.2%</span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-1 py-0.2 rounded flex items-center">
                <ArrowUpRight className="w-3 h-3" /> +4.7%
              </span>
            </div>
            <span className="block text-[10px] text-slate-400 mt-0.5">vs. qualifying target (70%)</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Total Exam Submissions</span>
            <div className="flex items-center justify-center gap-1 mt-0.5">
              <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">1,220</span>
              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-100/70 px-1 py-0.2 rounded">
                DPP & Tests
              </span>
            </div>
            <span className="block text-[10px] text-slate-400 mt-0.5">86% active participation rate</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Negative Penalty Impact</span>
            <div className="flex items-center justify-center gap-1 mt-0.5">
              <span className="text-xl font-bold font-mono text-amber-600 tabular-nums">-8.4%</span>
              <span className="text-[10px] text-emerald-700 font-medium">Reduced by 3.2%</span>
            </div>
            <span className="block text-[10px] text-slate-400 mt-0.5">Guesswork deterrence effective</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[11px] text-slate-500 font-medium">Top Rank Readies</span>
            <div className="flex items-center justify-center gap-1 mt-0.5">
              <span className="text-xl font-bold font-mono text-indigo-600 tabular-nums">495</span>
              <span className="text-[10px] text-slate-500 font-medium">students &gt;75%</span>
            </div>
            <span className="block text-[10px] text-slate-400 mt-0.5">Strong rank conversion potential</span>
          </div>
        </div>
      </div>

      {/* Primary Chart View: Aggregated Trends */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Multi-Week Cohort Accuracy & Participation Progression</span>
            </h3>
            <p className="text-xs text-slate-500">
              Correlating student accuracy gains alongside total weekly practice volume.
            </p>
          </div>

          {/* Metric Sub-Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-medium self-start sm:self-auto">
            <button
              onClick={() => setActiveMetricTab('accuracy')}
              className={`px-3 py-1 rounded-md transition-colors ${
                activeMetricTab === 'accuracy' ? 'bg-white text-emerald-700 shadow-xs font-semibold' : 'text-slate-600'
              }`}
            >
              Accuracy & Volume
            </button>
            <button
              onClick={() => setActiveMetricTab('topics')}
              className={`px-3 py-1 rounded-md transition-colors ${
                activeMetricTab === 'topics' ? 'bg-white text-emerald-700 shadow-xs font-semibold' : 'text-slate-600'
              }`}
            >
              Topic Breakdown
            </button>
            <button
              onClick={() => setActiveMetricTab('distribution')}
              className={`px-3 py-1 rounded-md transition-colors ${
                activeMetricTab === 'distribution' ? 'bg-white text-emerald-700 shadow-xs font-semibold' : 'text-slate-600'
              }`}
            >
              Cohort Bell Curve
            </button>
            <button
              onClick={() => setActiveMetricTab('efficiency')}
              className={`px-3 py-1 rounded-md transition-colors ${
                activeMetricTab === 'efficiency' ? 'bg-white text-emerald-700 shadow-xs font-semibold' : 'text-slate-600'
              }`}
            >
              Question Sets
            </button>
          </div>
        </div>

        {/* 1. ACCURACY & VOLUME PROGRESSION (Area + Line Composed) */}
        {activeMetricTab === 'accuracy' && (
          <div className="space-y-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="accuracyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis 
                    dataKey="week" 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis 
                    yAxisId="left" 
                    domain={[40, 100]} 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                    unit="%"
                  />
                  <YAxis 
                    yAxisId="right" 
                    orientation="right" 
                    domain={[0, 1500]} 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(value: any, name: any) => {
                      if (name === 'Cohort Accuracy') return [`${value}%`, name];
                      if (name === 'Top 10% Deciders') return [`${value}%`, name];
                      return [`${value} papers`, name];
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} 
                  />
                  <ReferenceLine 
                    yAxisId="left" 
                    y={70} 
                    stroke="#EF4444" 
                    strokeDasharray="4 4" 
                    label={{ value: 'Target Cutoff (70%)', position: 'insideTopRight', fill: '#EF4444', fontSize: 10 }} 
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="avgAccuracy"
                    name="Cohort Accuracy"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#accuracyGrad)"
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="topPercentile"
                    name="Top 10% Deciders"
                    stroke="#6366F1"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Bar 
                    yAxisId="right" 
                    dataKey="submissions" 
                    name="Student Submissions" 
                    fill="#CBD5E1" 
                    opacity={0.5} 
                    radius={[4, 4, 0, 0]} 
                    barSize={20}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-100 flex items-start gap-2.5 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-900">Key Pedagogical Observation:</span>{' '}
                Cohort accuracy has improved continuously from <strong>58.4%</strong> in Week 1 to <strong>76.2%</strong> in the current week, comfortably surpassing the 70% target qualifying benchmark. Submissions have grown 3.8x as faculty published targeted DPP sets.
              </div>
            </div>
          </div>
        )}

        {/* 2. TOPIC MASTERY BREAKDOWN (Bar Chart) */}
        {activeMetricTab === 'topics' && (
          <div className="space-y-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicMasteryData} margin={{ top: 10, right: 20, left: 10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis 
                    dataKey="topic" 
                    tick={{ fontSize: 10, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis 
                    domain={[40, 100]} 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(val: any, name: any) => [`${val}%`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <ReferenceLine y={70} stroke="#94A3B8" strokeDasharray="3 3" label={{ value: 'Passing Threshold', fill: '#64748B', fontSize: 10 }} />
                  <Bar dataKey="cohortAvg" name="Cohort Average" fill="#10B981" radius={[4, 4, 0, 0]} barSize={24}>
                    {topicMasteryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.cohortAvg >= 70 ? '#10B981' : '#F59E0B'} />
                    ))}
                  </Bar>
                  <Bar dataKey="benchmark" name="Target Benchmark" fill="#94A3B8" radius={[4, 4, 0, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="p-3 bg-amber-50/70 rounded-lg border border-amber-200/70 flex items-start gap-2.5 text-xs text-slate-700">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-900">Trap Alert for Faculty:</span>{' '}
                <strong>Rotational Dynamics (62%)</strong> and <strong>Pharmacotherapy & Toxicology (69%)</strong> are lagging behind target cutoffs. Distractor analysis shows students consistently falling for sign-convention traps in physics and metabolic pathways.
              </div>
            </div>
          </div>
        )}

        {/* 3. COHORT SCORE BELL CURVE (Bar Chart) */}
        {activeMetricTab === 'distribution' && (
          <div className="space-y-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreDistributionData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis 
                    dataKey="range" 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                    label={{ value: 'Number of Students', angle: -90, position: 'insideLeft', fill: '#64748B', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(val: any, name: any, item: any) => [`${val} students (${item.payload.label})`, 'Aspirant Count']}
                  />
                  <Bar dataKey="count" name="Aspirants in Tier" radius={[6, 6, 0, 0]} barSize={42}>
                    {scoreDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              {scoreDistributionData.map((d, i) => (
                <div key={i} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="block font-bold text-slate-800 font-mono">{d.range}</span>
                  <span className="text-sm font-bold" style={{ color: d.color }}>{d.count} students</span>
                  <span className="block text-[10px] text-slate-500 truncate">{d.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. SHARED QUESTION SETS EFFICIENCY (Composed Chart) */}
        {activeMetricTab === 'efficiency' && (
          <div className="space-y-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={testEfficiencyData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis 
                    dataKey="title" 
                    tick={{ fontSize: 10, fill: '#64748B' }} 
                    axisLine={{ stroke: '#CBD5E1' }}
                  />
                  <YAxis 
                    yAxisId="score" 
                    domain={[0, 100]} 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                    unit="%"
                  />
                  <YAxis 
                    yAxisId="attempts" 
                    orientation="right" 
                    tick={{ fontSize: 11, fill: '#64748B' }} 
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(val: any, name: any) => {
                      if (name === 'Average Accuracy') return [`${val}%`, name];
                      if (name === 'Negative Penalty Loss') return [`-${val}%`, name];
                      return [`${val} test takers`, name];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar yAxisId="score" dataKey="avgScore" name="Average Accuracy" fill="#10B981" radius={[4, 4, 0, 0]} barSize={24} />
                  <Bar yAxisId="score" dataKey="penaltyLoss" name="Negative Penalty Loss" fill="#F43F5E" radius={[4, 4, 0, 0]} barSize={14} />
                  <Line yAxisId="attempts" type="monotone" dataKey="attempts" name="Total Submissions" stroke="#6366F1" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <p className="text-xs text-slate-500">
              Comparing student average score vs. points lost due to negative marking penalty across active test series papers.
            </p>
          </div>
        )}
      </div>

      {/* Actionable Recommendations for Academy Operators */}
      <div className="bg-slate-900 text-white rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Automated Academy Pedagogical Directives
            </h4>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 font-semibold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
            High Priority
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700/80 space-y-1">
            <span className="font-bold text-emerald-400">1. Deploy Remedial Writs DPP</span>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              64% of UPSC Batch A students misidentified Quo-Warranto standing. Recommend pushing a 10-question focused drill.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700/80 space-y-1">
            <span className="font-bold text-indigo-400">2. Recognize GATE Top Performers</span>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              12 aspirants scored &gt;92% in OS Deadlocks. Nominate them for peer mentoring privileges in discussion threads.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700/80 space-y-1">
            <span className="font-bold text-amber-400">3. Calibrate Negative Marking</span>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Rotational Mechanics had 38% blind guesses. Enable negative marking reminders prior to test launch.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
