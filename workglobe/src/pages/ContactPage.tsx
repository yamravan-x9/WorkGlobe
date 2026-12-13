import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { BackendSetupNotice } from '../components/BackendSetupNotice.tsx';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to send message');
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Contact WORKGLOBE"
        description="Contact WORKGLOBE employer partnerships, candidate support, or trust and safety moderation teams."
      />

      <section className="bg-navy-900 text-white border-b border-navy-800 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-violet-300">Support &amp; Partnerships</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">Contact Us</h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-xl">
            Reach our global operations team for employer verification, compliance questions, or account support.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <BackendSetupNotice compact />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-violet-700 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-navy-900">Marketplace Support</h2>
                  <p className="mt-1 text-sm text-slate-600">support@workglobe.io</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-4 border-t border-slate-100">
                <MapPin className="h-5 w-5 text-violet-700 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-navy-900">International Operations</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Serving distributed talent and employers across North America, Europe, Middle East, and Asia-Pacific.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-8">
            {sent ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h2 className="text-xl font-bold text-navy-900">Message Received</h2>
                <p className="text-sm text-slate-600">
                  Thank you for contacting WORKGLOBE. Our team has recorded your inquiry.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-xl font-bold text-navy-900">Send a Direct Message</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
                  <textarea
                    rows={5}
                    required
                    minLength={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                  />
                </div>
                {error && <p className="text-xs text-rose-600">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                >
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
