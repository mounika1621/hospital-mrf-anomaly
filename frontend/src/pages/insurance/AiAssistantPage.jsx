import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, Send, ArrowRight, Bot, User } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { useApp } from '../../context/AppContext.jsx'
import { HOSPITAL_BENCHMARKS, ANOMALIES } from '../../data/mediguardData.js'
import { fmtUSD } from '../../components/shared/UIPrimitives.jsx'

const SUGGESTED = [
  'Which hospitals have critical anomalies?',
  'Explain this pricing variation',
  'Compare hospitals for DRG 470',
  'Show historical price changes',
  'Summarize pending investigations',
]

function buildAiReply(prompt, cases) {
  const q = prompt.toLowerCase()
  if (q.includes('critical')) {
    const crits = ANOMALIES.filter((a) => a.risk === 'Critical')
    return {
      text: `Found ${crits.length} Critical leads in the active demo cohort requiring verification. Northstar Medical Center triggers both a +61.4% commercial outlier on MS-DRG 470 ($38,900 vs. $24,100 peer median) and a 44.8% severity inversion on MS-DRG 291 ($10,455 vs. $18,940 for DRG 292).`,
      chartData: crits.map((c) => ({ name: `DRG ${c.drgCode}`, published: c.publishedPrice, peer: c.peerBenchmark })),
      refs: ['CASE-2026-409', 'CASE-2026-408'],
    }
  }
  if (q.includes('compare') || q.includes('470') || q.includes('drg')) {
    return {
      text: 'Across MS-DRG 470 (Major Hip & Knee Joint Replacement), published commercial medians span from $20,400 (Cedar Creek Community) up to $38,900 (Northstar Medical Center), compared against an FY2026 Medicare IPPS reference estimate of $13,560.',
      chartData: HOSPITAL_BENCHMARKS.slice(0, 5).map((h) => ({
        name: h.hospital.split(' ')[0],
        published: h.drg470,
        peer: 24100,
      })),
      refs: ['ANM-8841', 'ANM-8828'],
    }
  }
  if (q.includes('pending') || q.includes('summarize') || q.includes('investigation')) {
    const open = cases.filter((c) => !['Resolved', 'Closed'].includes(c.status))
    return {
      text: `There are currently ${open.length} open cases in Investigation Center (${open.map((c) => c.id).join(', ')}). Highest estimated exposure sits on CASE-2026-409 ($442,000 simulated exposure, Awaiting Hospital Response).`,
      chartData: open.map((c) => ({ name: c.id.slice(-3), published: c.publishedPrice, peer: c.peerBenchmark })),
      refs: open.map((c) => c.id),
    }
  }
  if (q.includes('historical') || q.includes('change')) {
    return {
      text: 'Between Q1 2026 and Q4 2026 MRF filings, Northstar Medical Center DRG 470 increased from $29,800 to $38,900 (+30.5%), while DRG 291 dropped abruptly from $17,400 to $10,455 in Q3 due to an outdated base-rate schedule export.',
      chartData: ANOMALIES[0].history.map((h) => ({ name: h.quarter, published: h.hospital, peer: h.peer })),
      refs: ['ANM-8841', 'ANM-8839'],
    }
  }
  return {
    text: 'This pricing variation combines three independent statistical signals: a log-MAD robust z-score above +2.5, exceedance of the peer upper IQR fence, and a >2.5× ratio to the FY2026 Medicare IPPS reference estimate. Always verify implant carve-outs and v3.0 median allowed amounts before concluding an overpayment.',
    chartData: [
      { name: 'Published', published: 38900, peer: 24100 },
      { name: 'Peer Med', published: 24100, peer: 24100 },
      { name: 'Medicare', published: 13560, peer: 24100 },
    ],
    refs: ['ANM-8841', 'CASE-2026-409'],
  }
}

export default function AiAssistantPage() {
  const { cases } = useApp()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([
    {
      id: 'm1',
      sender: 'ai',
      text: 'Hello! I am Ask MediGuard. Ask me about flagged hospitals, DRG peer comparisons, historical MRF shifts, or open investigation cases.',
      chartData: null,
      refs: [],
    },
  ])

  const sendPrompt = (text) => {
    const clean = text.trim()
    if (!clean) return
    const reply = buildAiReply(clean, cases)
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: clean },
      { id: `a-${Date.now() + 1}`, sender: 'ai', ...reply },
    ])
    setInput('')
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
          Interactive Audit Copilot
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Ask MediGuard AI</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Conversational exploration over MRF anomalies, peer benchmarks, and case timelines (simulated UI demo).
        </p>
      </div>

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED.map((q) => (
          <button
            key={q}
            onClick={() => sendPrompt(q)}
            className="rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-[#14B8A6] transition hover:bg-teal-500/20"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="mg-card flex h-[540px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.sender === 'ai' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#14B8A6] text-slate-950">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-[#0B1220] text-white dark:bg-[#14B8A6] dark:text-slate-950 font-medium'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-200'
                }`}
              >
                <p>{m.text}</p>

                {m.chartData && (
                  <div className="mt-3 h-40 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-[#111C2E]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={m.chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                        <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fill: '#94A3B8' }} width={38} />
                        <Tooltip formatter={(v) => fmtUSD(v)} />
                        <Bar dataKey="published" name="Observed" fill="#14B8A6" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="peer" name="Peer Benchmark" fill="#94A3B8" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {m.refs?.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">References:</span>
                    {m.refs.map((ref) => (
                      <button
                        key={ref}
                        onClick={() => navigate(ref.startsWith('CASE') ? '/insurance/investigations' : '/insurance/anomalies')}
                        className="inline-flex items-center gap-1 rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#14B8A6] hover:bg-teal-500/20"
                      >
                        {ref} <ArrowRight className="h-2.5 w-2.5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {m.sender === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendPrompt(input)
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111C2E]"
        >
          <Sparkles className="h-4 w-4 text-[#14B8A6] shrink-0" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask MediGuard AI about anomalies, DRG benchmarks, or open cases…"
            className="mg-input flex-1"
          />
          <button type="submit" className="mg-btn-primary">
            <Send className="h-4 w-4" /> Ask
          </button>
        </form>
      </div>
    </div>
  )
}
