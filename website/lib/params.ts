import { notFound } from "next/navigation"
import { languages, type Lang } from "./locale"

export type PageProps = { params: Promise<{ lang: string }> }

export async function routeParams<T extends { lang: string }>(params: Promise<T>) {
  const { lang, ...rest } = await params
  if (!Object.hasOwn(languages, lang)) notFound()
  return { ...rest, lang: lang as Lang }
}
