import { LoginForm } from "./LoginForm";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto max-w-sm px-5 py-12">
      <h1 className="text-3xl font-black">Sign in</h1>
      <p className="mt-2 text-zinc-400">One tap with Google, or we&apos;ll email you a link. No password.</p>
      <LoginForm next={next ?? "/"} />
    </main>
  );
}
