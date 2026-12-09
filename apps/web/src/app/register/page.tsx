"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  return (
    <main className="auth">
      <h1 className="page-title">Create an account</h1>
      <p className="kicker">Open a newsroom</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            await api("/v1/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
            router.push("/desk");
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Could not register");
          }
        }}
      >
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit">
          Create account
        </button>
      </form>
    </main>
  );
}
