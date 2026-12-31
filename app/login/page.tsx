import Link from "next/link";
import { redirect } from "next/navigation";
import { currentHost } from "@/lib/auth";
import { AuthForm } from "../client";
import { Nav } from "../nav";
export default async function Login({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  if (await currentHost()) redirect("/dashboard");
  const signup = !!(await searchParams).new;
  return <><Nav inside={false} /><main className="narrow"><h1>{signup ? "Create your account" : "Log in"}</h1>
    <AuthForm key={String(signup)} mode={signup ? "signup" : "login"} />
    <p>{signup ? <Link href="/login">I already have an account</Link> : <Link href="/login?new=1">Create an account</Link>}</p></main></>;
}
