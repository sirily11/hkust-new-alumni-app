import Link from "next/link"
import type { MDXComponents } from "mdx/types"

const components: MDXComponents = {
  a: ({ href = "", ...props }) => href.startsWith("/") ? <Link href={href} {...props} /> : <a href={href} {...props} />,
}

export function useMDXComponents() {
  return components
}
