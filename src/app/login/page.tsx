import { LoginForm } from "./LoginForm";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="sky flex min-h-dvh flex-col justify-center px-6">
      <div className="mx-auto w-full max-w-sm">
        <p className="font-serif text-[24px]">SleepScores</p>
        <h1 className="display mt-10 text-[56px]">Welcome<br />back</h1>
        <p className="mt-3 text-[16px] text-ink-soft">No password. Continue with Google or get a link by email.</p>
        <LoginForm next={next ?? "/"} />
      </div>
    </main>
  );
}
