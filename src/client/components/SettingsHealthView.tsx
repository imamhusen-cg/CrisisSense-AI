import { Cpu, Database, Server, Shield } from "lucide-react";
import type { PromptSpecSummary } from "../../server/prompts/registry.ts";

export interface SystemStatusSnapshot {
  geminiConfigured: boolean;
  geminiModel: string;
  dbMode: "postgres_prisma" | "demo_memory";
  dbConnected: boolean;
  databaseUrlConfigured: boolean;
  dbNote: string;
  prompts: PromptSpecSummary[];
  limits: {
    maxBodySize: string;
    maxBatchRows: number;
    rateLimitWindowMs: number;
    rateLimitMaxRequests: number;
  };
  errorLogs: Array<{
    id: string;
    timestamp: string;
    component: string;
    message: string;
  }>;
}

interface SettingsHealthViewProps {
  status: SystemStatusSnapshot | null;
}

export function SettingsHealthView({ status }: SettingsHealthViewProps) {
  if (!status) {
    return (
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-6 text-xs text-[#A7B4C8]">
        Loading system status...
      </div>
    );
  }

  return (
    <section aria-label="Settings and System Health" className="flex flex-col gap-5">
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <h1 className="text-base font-semibold text-[#F4F7FC]">
          Settings & System Health
        </h1>
        <p className="mt-0.5 text-xs text-[#A7B4C8]">
          Provider connectivity, database status, active versioned prompts, and sanitized error logs. API keys and connection strings are never exposed.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
            <Cpu className="h-4 w-4 text-[#38BDF8]" />
            <span>AI Provider (Server-Side)</span>
          </div>
          <p className="mt-2 text-[#A7B4C8]">
            Status:{" "}
            <strong
              className={
                status.geminiConfigured ? "text-[#34D399]" : "text-[#FACC15]"
              }
            >
              {status.geminiConfigured
                ? "Server API key configured"
                : "Not configured (Demo Rule Engine)"}
            </strong>
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#A7B4C8]">
            Model: {status.geminiModel}
          </p>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
            <Database className="h-4 w-4 text-[#2DD4BF]" />
            <span>PostgreSQL / Prisma</span>
          </div>
          <p className="mt-2 text-[#A7B4C8]">
            Mode:{" "}
            <strong
              className={
                status.dbConnected ? "text-[#34D399]" : "text-[#FACC15]"
              }
            >
              {status.dbMode}
            </strong>
          </p>
          <p className="mt-1 text-[11px] text-[#A7B4C8]">{status.dbNote}</p>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
            <Server className="h-4 w-4 text-[#C084FC]" />
            <span>Processing & Rate Limits</span>
          </div>
          <ul className="mt-2 flex flex-col gap-1 font-mono text-[11px] text-[#A7B4C8]">
            <li>Max JSON payload: {status.limits.maxBodySize}</li>
            <li>Max batch/CSV rows: {status.limits.maxBatchRows}</li>
            <li>
              Rate limit: {status.limits.rateLimitMaxRequests} req /{" "}
              {Math.round(status.limits.rateLimitWindowMs / 1000)}s
            </li>
          </ul>
        </div>
      </div>

      {/* Modular Versioned Prompt Registry */}
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
          <Shield className="h-4 w-4 text-[#38BDF8]" />
          <span>Active Versioned Prompt Modules</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {status.prompts.map((p) => (
            <div
              key={p.version}
              className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#F4F7FC]">{p.agent}</span>
                <span className="rounded border border-[#38BDF8]/30 bg-[#151F33] px-2 py-0.5 font-mono text-[11px] text-[#38BDF8]">
                  {p.version}
                </span>
              </div>
              <p className="mt-1 text-[#A7B4C8]">{p.responsibility}</p>
              <p className="mt-1 text-[11px] text-[#2DD4BF]">
                Guardrail: {p.guardrail}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-[11px] text-[#A7B4C8] hover:text-[#F4F7FC]">
                  Inspect system prompt
                </summary>
                <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap rounded border border-[#2B3950] bg-[#10182B] p-2 font-mono text-[11px] text-[#A7B4C8]">
                  {p.systemPromptPreview}
                </pre>
              </details>
            </div>
          ))}
        </div>
      </div>

      {/* Sanitized Error Log */}
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <h2 className="text-sm font-semibold text-[#F4F7FC]">
          Sanitized Service Error Log
        </h2>
        {status.errorLogs.length === 0 ? (
          <p className="mt-2 text-xs text-[#34D399]">
            No service or API errors recorded in this session.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5 text-xs">
            {status.errorLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap justify-between gap-2 rounded border border-[#F87171]/30 bg-[#0B1020] px-3 py-2"
              >
                <span className="text-[#F87171]">
                  [{log.component}] {log.message}
                </span>
                <span className="tabular-nums font-mono text-[11px] text-[#A7B4C8]">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
