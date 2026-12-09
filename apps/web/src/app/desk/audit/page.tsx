"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageHead } from "@/components/ui";

type Row = { id: string; createdAt: string; actorType: string; actorId: string; action: string; targetType: string; metadata: unknown };

export default function AuditPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    api<Row[]>("/v1/audit").then(setRows).catch(() => setRows([]));
  }, []);
  return (
    <div>
      <PageHead kicker="Audit" title="Activity" action={<button className="btn" onClick={() => api<Row[]>("/v1/audit").then(setRows)}>Refresh</button>} />
      <p className="muted">Who did what. Tokens are not stored in this log.</p>
      {rows.length === 0 && <p className="muted">Nothing has been recorded yet.</p>}
      <table className="data">
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{new Date(row.createdAt).toLocaleString()}</td>
              <td>
                {row.actorType}
                <div className="hash">{row.actorId.slice(0, 16)}</div>
              </td>
              <td>
                {row.action}
                <div className="hash">{row.targetType}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
