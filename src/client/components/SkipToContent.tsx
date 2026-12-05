/**
 * Accessible keyboard skip landmark allowing screen-reader and keyboard users
 * to jump directly over navigation chrome into the primary operations workspace.
 */
export function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[#38BDF8] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#0B1020]"
    >
      Skip to main content
    </a>
  );
}
