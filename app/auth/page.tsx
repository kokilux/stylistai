import AuthForm from "./auth-form"

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>
}) {
  const params = await searchParams
  return (
    <AuthForm
      initialMode={params.mode === "signup" ? "signup" : "signin"}
      callbackError={params.error === "callback"}
    />
  )
}
