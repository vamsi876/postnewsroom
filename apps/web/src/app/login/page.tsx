"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { api } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("ava@northwind.studio");
  const [password, setPassword] = useState("pilot-demo");
  const [error, setError] = useState("");

  async function demo() {
    setError("");
    try {
      await api("/v1/auth/demo", { method: "POST" });
      router.push("/desk");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Demo login failed");
    }
  }

  useEffect(() => {
    if (params.get("demo") === "1") void demo();
  }, [params]);

  return (
    <main className="auth">
      <Logo height={40} />
      <img className="mascot" src="/mascots/scoop.svg" alt="" style={{ marginTop: "1rem" }} />
      <h1 className="page-title">Take the chair.</h1>
      <p className="muted">You are the editor-in-chief. The desk does not publish until you say so.</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          try {
            await api("/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
            router.push("/desk");
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Could not sign in");
          }
        }}
      >
        <label className="field">
          <span>Email</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="btn" type="submit">
            Sign in
          </button>
          <button className="btn ghost" type="button" onClick={() => void demo()}>
            Open the demo desk
          </button>
        </div>
      </form>
      <p>
        <Link href="/register">Create an account</Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
