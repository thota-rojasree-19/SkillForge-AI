import React, { useState, useEffect } from 'react';
import { useApp, API_BASE } from '../context/AppContext';
import { ShieldCheck, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { formatLocalDateTime, formatLocalTime } from '../utils/date';

export const RuntimeApprovalQueue = () => {
  const { user } = useApp();
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchApprovals = async () => {
    try {
      const response = await fetch(`${API_BASE}/runtime-approvals`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('aggroso_token') || localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setApprovals(Array.isArray(data) ? data : []);
        setError('');
      } else {
        const status = response.status;
        if (status === 401 || status === 403) {
          setError(`Access Denied (HTTP ${status}): Administrator permissions required.`);
        } else if (status === 404) {
          setError(`Endpoint Not Found (HTTP 404): Runtime approval endpoint is unavailable.`);
        } else if (status === 400) {
          setError(`Invalid Request (HTTP 400): Unable to fetch runtime approval queue.`);
        } else if (status === 500) {
          setError(`Internal Server Error (HTTP 500).`);
        } else {
          setError(`HTTP Error ${status}`);
        }
      }
    } catch (err) {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
    // Poll every 3 seconds to get live approval requests if there is no current error
    const interval = setInterval(() => {
      fetchApprovals();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setError('');
    fetchApprovals();
  };

  const handleDecision = async (id, decision) => {
    try {
      const response = await fetch(`${API_BASE}/runtime-approvals/${id}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('aggroso_token') || localStorage.getItem('token')}`
        },
        body: JSON.stringify({ decision })
      });
      if (response.ok) {
        fetchApprovals();
      } else {
        const data = await response.json();
        alert(data.detail || 'Error saving decision');
      }
    } catch (err) {
      alert('Network error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center space-x-2.5">
          <ShieldCheck className="w-6 h-6 text-indigo-400 animate-pulse" />
          <span>Runtime Approvals Queue</span>
        </h1>
        <p className="text-sm sm:text-base text-white/50 mt-1">Review, approve, or reject live write action execution requests triggered by agents.</p>
      </div>

      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center flex flex-col items-center justify-center space-y-3">
            <Clock className="w-8 h-8 text-indigo-400 animate-spin" />
            <p className="text-sm text-white/50 font-medium">Loading approvals queue...</p>
          </div>
        ) : error ? (
          <div className="p-12 text-center flex flex-col items-center justify-center space-y-4">
            <XCircle className="w-10 h-10 text-rose-500" />
            <div>
              <p className="text-sm text-rose-400 font-semibold">{error}</p>
              <p className="text-xs text-white/30 mt-1">Please ensure the backend server is running and try again.</p>
            </div>
            <button
              onClick={handleRetry}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-600/10 min-h-[44px]"
            >
              Retry Connection
            </button>
          </div>
        ) : approvals.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-white/10 mx-auto" />
            <p className="text-sm font-bold text-white/60">No runtime approval requests are pending.</p>
            <p className="text-xs text-white/30">Write actions like Create Task will pause and list here for admin verification.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {approvals.map(app => (
              <div key={app.id} className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:bg-white/[0.01] transition-all">
                <div className="space-y-2.5 max-w-full">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs sm:text-sm font-semibold px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
                      {app.action_type}
                    </span>
                    <span className={`inline-flex items-center space-x-1.5 px-2 py-1 rounded text-xs uppercase font-bold font-mono border ${
                      app.status === 'pending'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : app.status === 'approved' || app.status === 'used'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    }`}>
                      {app.status === 'pending' && <Clock className="w-3 h-3" />}
                      {app.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                      {app.status === 'used' && <CheckCircle2 className="w-3 h-3" />}
                      {app.status === 'rejected' && <XCircle className="w-3 h-3" />}
                      <span>{app.status}</span>
                    </span>
                    <span className="text-xs text-white/30 font-mono">
                      {formatLocalDateTime(app.created_at)}
                    </span>
                  </div>
                  <div className="bg-black/30 p-3.5 rounded-xl border border-white/5 text-xs sm:text-sm font-mono text-white/80 max-w-full overflow-x-auto">
                    <div className="text-xs text-white/40 uppercase font-semibold mb-1">Payload Arguments:</div>
                    <pre className="whitespace-pre-wrap break-all leading-relaxed">{app.arguments}</pre>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  {app.status === 'pending' ? (
                    user?.role === 'admin' ? (
                      <>
                        <button
                          onClick={() => handleDecision(app.id, 'approved')}
                          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-emerald-600/10 flex-1 sm:flex-initial text-center min-h-[44px]"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(app.id, 'rejected')}
                          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-rose-600/10 flex-1 sm:flex-initial text-center min-h-[44px]"
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-white/40 italic">Requires Admin Role to approve/reject</span>
                    )
                  ) : (
                    <span className="text-xs text-white/40 font-mono italic">
                      Reviewed: {app.reviewed_at ? formatLocalTime(app.reviewed_at) : 'N/A'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
