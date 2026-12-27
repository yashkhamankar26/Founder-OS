export const employeeTone = {
  blue: "[--accent:#88c0ff] [--chart:#3887e8] [--tint:#15212d]",
  purple: "[--accent:#c6a7ff] [--chart:#885de9] [--tint:#211d2d]",
  amber: "[--accent:#f3d49c] [--chart:#e7a41d] [--tint:#2a2317]",
  red: "[--accent:#f599a7] [--chart:#de576f] [--tint:#301c21]",
  mint: "[--accent:#7cd7b5] [--chart:#28bf92] [--tint:#142b25]",
} as const;

export const toneIconClass = "grid shrink-0 place-items-center text-(--accent) [background:color-mix(in_srgb,var(--chart)_46%,var(--tint))]";
export const employeeLinkClass = "text-[11px] text-white hover:underline";
export const employeeSelectClass = "block min-h-[29px] w-full cursor-pointer appearance-none truncate rounded-[7px] border border-[#373d40] bg-[#1e2225] py-[3px] pr-[25px] text-white";
export const employeeChevronClass = "pointer-events-none absolute top-1/2 right-[9px] -translate-y-1/2 text-[#bec6c7]";
