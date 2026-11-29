import React, { useState } from 'react';
import { useAgent } from '../context/AgentContext';
import { sha256Canonical } from '../utils/crypto';
import { formatSimulatedTime } from '../utils/clock';
import { X, ShieldCheck, AlertTriangle, CheckCircle2, ChevronRight, ChevronDown, RefreshCw, Key } from 'lucide-react';

export const AuditDrawer: React.FC = () => {
  const { auditEvents, isAuditDrawerOpen, setIsAuditDrawerOpen } = useAgent();
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null);
  const [verificationResult, setVerificationResult] = useState<{
    verified: boolean;
    brokenAtSeq?: number;
    message: string;
  } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isTampered, setIsTampered] = useState(false);

  if (!isAuditDrawerOpen) return null;

  const toggleExpand = (seq: number) => {
    setExpandedSeq(expandedSeq === seq ? null : seq);
  };

  const handleVerifyChain = async () => {
    setIsVerifying(true);
    try {
      for (let i = 0; i < auditEvents.length; i++) {
        const ev = auditEvents[i];
        let payloadToTest = ev.payload;

        // If simulated tamper is active, deliberately tamper event seq 1
        if (isTampered && ev.seq === 1) {
          payloadToTest = { ...ev.payload, _tamperedByte: 'UNAUTHORIZED_ALTERATION' };
        }

        const toHash = {
          seq: ev.seq,
          at: ev.at,
          type: ev.type,
          payload: payloadToTest,
          prevHash: ev.prevHash,
        };

        const computedHash = await sha256Canonical(toHash);

        if (computedHash !== ev.hash) {
          setVerificationResult({
            verified: false,
            brokenAtSeq: ev.seq,
            message: `Hash chain verification failed at Event #${ev.seq} (${ev.type}). Computed SHA-256 ${computedHash.substring(0, 12)}... does not match recorded ${ev.hash.substring(0, 12)}...! Changing one payload byte broke the cryptographic chain (G3).`,
          });
          setIsVerifying(false);
          return;
        }

        if (i > 0 && ev.prevHash !== auditEvents[i - 1].hash) {
          setVerificationResult({
            verified: false,
            brokenAtSeq: ev.seq,
            message: `PrevHash mismatch at Event #${ev.seq}. Points to invalid predecessor.`,
          });
          setIsVerifying(false);
          return;
        }
      }

      setVerificationResult({
        verified: true,
        message: `Cryptographic verification successful: All ${auditEvents.length} events independently recomputed and verified via Web Crypto SHA-256. Zero tampering.`,
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full">
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center space-x-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-500" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cryptographic Audit Log
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                SHA-256 hash-chained immutable sequence ({auditEvents.length} recorded events)
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsAuditDrawerOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action / Integrity Verification Bar */}
        <div className="p-4 bg-slate-100/60 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleVerifyChain}
              disabled={isVerifying}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
            >
              {isVerifying ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Recomputing SHA-256...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Verify Hash Chain Integrity (G3)</span>
                </>
              )}
            </button>

            {/* Tamper Simulation Toggle */}
            <button
              onClick={() => {
                setIsTampered(!isTampered);
                setVerificationResult(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-all ${
                isTampered
                  ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50'
              }`}
              title="Test G3: Tampering one byte breaks the chain"
            >
              {isTampered ? '⚠️ Tamper Injected (Seq #1)' : 'Simulate Tamper Byte (G3)'}
            </button>
          </div>

          <span className="text-[11px] font-mono text-slate-400">
            Genesis prevHash: 00000000...
          </span>
        </div>

        {/* Verification Alert Banner */}
        {verificationResult && (
          <div
            className={`p-3.5 mx-4 mt-3 rounded-lg border text-xs flex items-start gap-2.5 ${
              verificationResult.verified
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {verificationResult.verified ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 flex-shrink-0" />
            )}
            <div>
              <span className="font-bold block">
                {verificationResult.verified ? 'Chain Verified' : 'Cryptographic Integrity Failure'}
              </span>
              <p className="mt-0.5 text-[11px] leading-relaxed">
                {verificationResult.message}
              </p>
            </div>
          </div>
        )}

        {/* Hash-Chained Events Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {auditEvents.map((ev, idx) => {
            const isExpanded = expandedSeq === ev.seq;
            const isBrokenEvent = verificationResult?.brokenAtSeq === ev.seq;

            return (
              <div
                key={ev.seq}
                className={`rounded-xl border transition-all ${
                  isBrokenEvent
                    ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-500 shadow-sm'
                    : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div
                  onClick={() => toggleExpand(ev.seq)}
                  className="p-3.5 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center space-x-3">
                    <span className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                      #{ev.seq}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {ev.type}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {formatSimulatedTime(ev.at)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-sm">
                        hash: {ev.hash ? ev.hash.substring(0, 16) : 'computing...'}...
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 text-slate-400">
                    <span className="text-[10px] font-mono">
                      prev: {ev.prevHash.substring(0, 8)}...
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-slate-700/60 text-xs space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block">Current SHA-256 Hash:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 break-all select-all">
                          {ev.hash}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Previous Block Hash (prevHash):</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 break-all select-all">
                          {ev.prevHash}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                        Canonical JSON Payload
                      </span>
                      <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 font-mono text-[10px] overflow-x-auto max-h-48">
                        {JSON.stringify(ev.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
