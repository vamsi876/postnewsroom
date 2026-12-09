"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Row = { id: string; createdAt: string; actorType: string; actorId: string; action: string; targetType: string; metadata: unknown };

export default function AuditPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    api<Row[]>("/v1/audit").then(setRows).catch(() => setRows([]));
  }, []);
  return (
    <div>
      <h1 className="page-title">Audit</h1>
      <p className="muted">Humans, agents, API keys, and client links. Export is the table itself.</p>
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
