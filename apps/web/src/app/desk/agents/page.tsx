"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";
import type { AgentInfo, Run } from "@/lib/types";

export default function AgentsPage() {
  const { brandId } = useDesk();
  const [builtin, setBuiltin] = useState<AgentInfo[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [idea, setIdea] = useState("A short note on the new winter drink, barley and orange.");
  const [goal, setGoal] = useState("Fill five weekday slots without sounding like an ad.");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function load() {
    api<{ builtin: AgentInfo[] }>("/v1/agents").then((data) => setBuiltin(data.builtin)).catch((reason: Error) => setError(reason.message));
    api<Run[]>("/v1/agent-runs").then(setRuns).catch(() => setRuns([]));
  }
  useEffect(load, []);

  async function run(key: string, payload: Record<string, string>) {
    setError("");
    setMessage("");
    try {
      const result = await api<Run>(`/v1/agents/${key}/run`, {
        method: "POST",
        body: JSON.stringify({ brandId, payload }),
      });
      setMessage(`${result.agentKey} ${result.status.toLowerCase()}.`);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The desk could not run that agent");
    }
  }

  return (
    <div>
      <h1 className="page-title">The desk</h1>
      <p className="muted">Agents file copy. You decide what ships. Trend scout cannot publish on its own.</p>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <div className="roster">
        {builtin.map((agent) => (
          <article key={agent.key} className="agent">
            <div className="kicker">{agent.status}</div>
            <h3 style={{ fontFamily: "var(--serif)", margin: "0.2rem 0" }}>{agent.name}</h3>
            <p>{agent.job}</p>
            <div className="hash">{agent.scopes.join(" · ")}</div>
            {agent.key === "creator" && (
              <label className="field">
                <span>Assignment</span>
                <textarea value={idea} onChange={(event) => setIdea(event.target.value)} />
              </label>
            )}
            {agent.key === "coordinator" && (
              <label className="field">
                <span>Goal</span>
                <textarea value={goal} onChange={(event) => setGoal(event.target.value)} />
              </label>
            )}
            <button
              className="btn small"
              onClick={() =>
                void run(agent.key, agent.key === "coordinator" || agent.key === "planner" ? { goal } : { idea })
              }
            >
              Run {agent.name}
            </button>
          </article>
        ))}
      </div>
      <h2 className="page-title" style={{ fontSize: "1.6rem", marginTop: "1.4rem" }}>
        The record
      </h2>
      <div className="list">
        {runs.map((run) => (
          <article key={run.id} className="item">
            <strong>{run.agentKey}</strong> · {run.status.toLowerCase()} · {run.model}
            <div className="hash">{new Date(run.startedAt).toLocaleString()}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
