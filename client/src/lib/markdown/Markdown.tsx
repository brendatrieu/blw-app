import { Link } from "react-router-dom";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { OptionalLabel } from "../../components/ui/Field.js";
import { darkMediaQuery } from "../../theme.js";

// Shared renderer for markdown content authored in `content/` (currently the
// safety library; the plan's ask-anything chat cites the same articles
// later). Styled to the app's CSS-variable theme so it tracks light/dark
// automatically: readable measure, blockquotes as amber warning/emergency
// callouts, internal `/`-prefixed links routed client-side instead of full
// page loads, and wide tables scrolling inside their own container instead
// of the page.

const components: Components = {
  // Item 736: a guide step heading's trailing "(optional)" gets the app's one
  // quiet treatment, the same as a form label's.
  h2: ({ node: _node, children, ...props }) => (
    <h2 className="font-h2 mt-2 text-[var(--color-text)]" {...props}>
      <OptionalLabel label={children} />
    </h2>
  ),
  h3: ({ node: _node, ...props }) => (
    <h3 className="mt-1 text-base font-semibold text-[var(--color-text)]" {...props} />
  ),
  p: ({ node: _node, ...props }) => <p className="text-[var(--color-text)]" {...props} />,
  ul: ({ node: _node, ...props }) => (
    <ul className="flex flex-col gap-1 pl-5 text-[var(--color-text)] list-disc" {...props} />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol className="flex flex-col gap-1 pl-5 text-[var(--color-text)] list-decimal" {...props} />
  ),
  li: ({ node: _node, ...props }) => <li className="pl-1 [&>p]:inline" {...props} />,
  // Item 741: so does a bold UI name in guide prose, like **Notes (optional)**.
  strong: ({ node: _node, children, ...props }) => (
    <strong className="font-medium text-[var(--color-text)]" {...props}>
      <OptionalLabel label={children} />
    </strong>
  ),
  hr: () => <hr className="border-[var(--color-border)]" />,
  a: ({ node: _node, href, children, ...rest }) => {
    if (href?.startsWith("/")) {
      return (
        <Link to={href} className="font-medium text-[var(--color-accent)] underline">
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-[var(--color-accent)] underline"
        {...rest}
      >
        {children}
      </a>
    );
  },
  // Images are the how-to guides' screenshots (item 601): same-origin paths
  // only (served from client/public, cached for offline by the PWA's image
  // runtime cache), and never without alt text. Anything else renders nothing.
  // Eager, not lazy: the cache only keeps images that were fetched, so a guide
  // opened once must fetch every step's screenshot to be readable offline.
  //
  // Item 727: every /guides/<name>.webp has a <name>-dark.webp twin, and the
  // reader sees the one matching the app's resolved theme. The MDX names the
  // light file. The browser fetches only the <source> that matches, and the
  // <img> src is already that same file (resolved here, before it reaches the
  // DOM), so no engine can fetch the other one first or flash it. In "system"
  // mode the media query keeps tracking the OS live.
  img: ({ node: _node, src, alt }) => {
    if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//") || !alt?.trim()) return null;
    const dark = /^\/guides\/[a-z0-9-]+\.webp$/.test(src) ? src.replace(/\.webp$/, "-dark.webp") : null;
    const media = darkMediaQuery();
    const image = (
      <img
        src={dark && typeof matchMedia === "function" && matchMedia(media).matches ? dark : src}
        alt={alt}
        loading="eager"
        className="block w-full max-w-[390px] rounded-lg border border-[var(--color-divider)]"
      />
    );
    if (!dark) return image;
    return (
      <picture className="block">
        <source srcSet={dark} media={media} />
        <source srcSet={src} />
        {image}
      </picture>
    );
  },
  blockquote: ({ node: _node, children }) => (
    <div
      role="note"
      className="flex gap-2 rounded-lg border border-[var(--color-callout-border)] bg-[var(--color-callout-bg)] p-3 [&_p]:m-0 [&_p]:text-[var(--color-text)]"
    >
      <span aria-hidden="true" className="text-base leading-none text-[var(--color-callout-icon)]">
        {"⚠️"}
      </span>
      <div className="flex flex-1 flex-col gap-1 text-sm">{children}</div>
    </div>
  ),
  table: ({ node: _node, children }) => (
    <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className="border-b border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-2 py-1.5 font-medium text-[var(--color-text)]"
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td className="border-b border-[var(--color-border)] px-2 py-1.5 text-[var(--color-text)]" {...props} />
  ),
};

interface MarkdownProps {
  content: string;
}

export function Markdown({ content }: MarkdownProps) {
  return (
    <div className="flex max-w-[65ch] flex-col gap-4 text-[15px] leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
