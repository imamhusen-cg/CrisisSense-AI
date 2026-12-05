import { ShieldAlert } from "lucide-react";

interface DisclaimerBannerProps {
  text: string;
}

export function DisclaimerBanner({ text }: DisclaimerBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#FB923C]/40 bg-[#1C2940] px-4 py-2 text-xs text-[#F4F7FC]"
    >
      <div className="flex items-center gap-2">
        <ShieldAlert
          className="h-4 w-4 shrink-0 text-[#FB923C]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="leading-snug font-medium">{text}</span>
      </div>
    </div>
  );
}
