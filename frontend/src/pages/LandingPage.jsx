import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Shield,
  ArrowRight,
  Activity,
  FileSearch,
  Scale,
  Building2,
  HeartPulse,
  Lock,
  CheckCircle2,
  Sparkles,
  Sun,
  Moon,
  TrendingUp,
  Layers,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'

export default function LandingPage() {
  const { darkMode, setDarkMode, loginWithRole } = useApp()
  const navigate = useNavigate()

  const handleExploreDemo = () => {
    loginWithRole('insurance_manager')
    navigate('/insurance')
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1220] dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1220]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#10B981] text-slate-950 shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                MediGuard AI
              </span>
              <span className="ml-2 hidden rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#14B8A6] sm:inline-block">
                Payment Integrity
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-[#94A3B8] md:flex">
            <a href="#home" className="hover:text-slate-900 dark:hover:text-white">Home</a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">Features</a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white">How It Works</a>
            <a href="#about" className="hover:text-slate-900 dark:hover:text-white">About</a>
            <Link to="/patient" className="text-[#14B8A6] hover:underline">Patient Portal</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111C2E] dark:text-slate-300"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login" className="mg-btn-secondary hidden sm:inline-flex">
              Login
            </Link>
            <Link to="/login" className="mg-btn-primary">
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-[#14B8A6]/15 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-72 w-72 rounded-full bg-[#10B981]/10 blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-[#14B8A6]">
              <Sparkles className="h-3.5 w-3.5" />
              CMS 45 CFR §180.50 MRF Intelligence
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl leading-[1.12]">
              Smarter Healthcare Pricing.{' '}
              <span className="bg-gradient-to-r from-[#14B8A6] to-[#10B981] bg-clip-text text-transparent">
                Stronger Payment Integrity.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
              Transform hospital pricing data into actionable intelligence through anomaly detection,
              transparent benchmarking and intelligent investigation.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/login" className="mg-btn-primary px-5 py-3 text-sm">
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <button onClick={handleExploreDemo} className="mg-btn-secondary px-5 py-3 text-sm">
                Explore Dashboard
              </button>
              <Link
                to="/patient"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#14B8A6] hover:underline"
              >
                Patient Price Lookup →
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
              <div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">482K+</div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8]">MRF Records Audited</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#14B8A6]">96.4%</div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8]">Schema Precision</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#10B981]">$4.82M</div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8]">Variance Identified</div>
              </div>
            </div>
          </div>

          {/* Right Healthcare Analytics Visual */}
          <div className="relative lg:col-span-6">
            <div className="mg-card relative overflow-hidden p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
                    Live Integrity Snapshot
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    MS-DRG 470 · Peer Variance Monitor
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-[#10B981]">
                  CMS v3.0 Ready
                </span>
              </div>

              {/* Visual bars */}
              <div className="mt-5 space-y-3.5">
                {[
                  { name: 'Northstar Medical Center', val: '$38,900', pct: 88, tone: 'bg-[#EF4444]', badge: '+61.4% vs Peer' },
                  { name: 'Susquehanna Heart & Spine', val: '$34,200', pct: 76, tone: 'bg-[#F59E0B]', badge: '+41.9% vs Peer' },
                  { name: 'Lakeside University Hosp.', val: '$28,100', pct: 62, tone: 'bg-[#14B8A6]', badge: '+16.6% vs Peer' },
                  { name: 'Keystone Valley Regional', val: '$24,200', pct: 53, tone: 'bg-[#10B981]', badge: 'Peer Median' },
                ].map((bar) => (
                  <div key={bar.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{bar.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{bar.badge}</span>
                        <span className="font-bold text-slate-900 dark:text-white">{bar.val}</span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${bar.tone}`} style={{ width: `${bar.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom summary */}
              <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-[#0B1220]">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Medicare IPPS Ref</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">$13,560</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Severity Inversions</div>
                  <div className="text-base font-bold text-[#EF4444]">19 Critical Leads</div>
                </div>
              </div>
            </div>

            {/* Floating Anomaly Cards */}
            <div className="animate-float-slow absolute -bottom-4 -left-3 hidden rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-[#111C2E] sm:block">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/10 text-[#EF4444]">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Severity Inversion</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">DRG 291 &lt; 292 (-44.8%)</div>
                </div>
              </div>
            </div>

            <div className="animate-float-slow absolute -top-4 right-4 hidden rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-[#111C2E] sm:block">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-[#10B981]">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Multi-Format Parser</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">CSV Tall · Wide · JSON v3</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Capabilities */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">Platform Capabilities</div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            End-to-end payment integrity from raw MRF ingestion to collaborative resolution
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Layers,
              title: 'Multi-Layout MRF Normalization',
              desc: 'Ingests CMS v2.x & v3.0 CSV Tall, CSV Wide, and streaming JSON files while isolating APR-DRGs and rejecting sentinels.',
            },
            {
              icon: Activity,
              title: 'Multi-Signal Anomaly Engine',
              desc: 'Combines robust log-MAD z-scores, IQR fences, Medicare IPPS ratios, severity inversions, and payer spread.',
            },
            {
              icon: FileSearch,
              title: 'Structured Case Management',
              desc: 'Track anomalies from triage through two-way hospital responses, evidence attachments, and compliance reporting.',
            },
            {
              icon: Scale,
              title: 'Wage-Adjusted Peer Benchmarks',
              desc: 'Fairly compare hospitals within state, teaching, and bed-size peer cohorts using median-per-hospital rollups.',
            },
            {
              icon: Sparkles,
              title: 'Ask MediGuard AI Assistant',
              desc: 'Query flagged hospitals, inspect DRG variances, and summarize pending investigations in plain English.',
            },
            {
              icon: HeartPulse,
              title: 'Patient Price Transparency Portal',
              desc: 'Separate, accessible consumer portal enabling patients to compare cash and insured ranges without jargon.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="mg-card p-6 hover:border-[#14B8A6]/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-[#14B8A6]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-[#111C2E]/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">How It Works</div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Four verifiable stages from MRF file to audit outcome
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-4">
            {[
              { step: '01', title: 'Ingest & Validate', desc: 'Upload CSV or JSON MRFs; validate schema fields, duplicates, and code types.' },
              { step: '02', title: 'Normalize & Benchmark', desc: 'Convert per-diem and %-of-charge rules cleanly against Medicare IPPS & peers.' },
              { step: '03', title: 'Detect & Explain', desc: 'Surface multi-signal price outliers and severity inversions with source row links.' },
              { step: '04', title: 'Collaborate & Resolve', desc: 'Engage hospital compliance officers in a tracked two-way resolution workflow.' },
            ].map((item) => (
              <div key={item.step} className="mg-card p-5">
                <div className="font-mono text-xs font-bold text-[#14B8A6]">STEP {item.step}</div>
                <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits: Insurers, Hospitals, Patients */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="mg-card p-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
              <Shield className="h-4 w-4" /> For Insurance Companies
            </div>
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Contract & Payment Integrity</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              <li>• Pinpoint commercial rates exceeding peer medians by 50%+</li>
              <li>• Catch severity inversions before claims adjudication</li>
              <li>• Quantify portfolio exposure with scenario simulation</li>
            </ul>
          </div>

          <div className="mg-card p-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#10B981]">
              <Building2 className="h-4 w-4" /> For Hospitals
            </div>
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">CMS Compliance & Revenue Accuracy</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              <li>• Pre-flight CMS 45 CFR §180.50 MRF validation scores</li>
              <li>• Identify broken percentage-in-dollar mappings early</li>
              <li>• Respond to payer inquiries in a unified audit trail</li>
            </ul>
          </div>

          <div className="mg-card p-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F59E0B]">
              <HeartPulse className="h-4 w-4" /> For Patients
            </div>
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Clear Price Transparency</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              <li>• Plain-language search across common procedures</li>
              <li>• Side-by-side cash & insured price range comparisons</li>
              <li>• Clear disclaimers with zero confusing billing jargon</li>
            </ul>
          </div>
        </div>

        {/* Security & Trust Banner */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-[#0B1220] p-7 text-white dark:border dark:border-slate-800 dark:bg-[#111C2E]">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#14B8A6]/15 text-[#14B8A6]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Enterprise Security & Audit Governance</h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
                Role-based access separation isolates payer SIU investigations, hospital compliance workflows,
                and public patient price lookups. Every flag is framed as a lead to verify — never an automated fraud claim.
              </p>
            </div>
          </div>
          <Link to="/login" className="mg-btn-primary">
            Launch Workspace <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-[#0B1220]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 dark:text-[#94A3B8] sm:px-6">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#14B8A6]" />
            <span className="font-semibold text-slate-900 dark:text-white">MediGuard AI</span>
            <span>· Hospital MRF Payment Integrity & Intelligence Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Portal Login</Link>
            <Link to="/patient" className="hover:text-slate-900 dark:hover:text-white">Patient Transparency</Link>
            <span>UI/UX Interactive Demo</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
