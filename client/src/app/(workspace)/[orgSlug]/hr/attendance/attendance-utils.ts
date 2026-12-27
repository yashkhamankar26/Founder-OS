export const tones: Record<string,string> = {
  Present: "bg-[#0c4026] text-green-300", Absent: "bg-[#432225] text-red-300",
  "On Leave": "bg-[#30284c] text-purple-300", Late: "bg-[#493f12] text-yellow-300",
  "Not Recorded": "bg-white/10 text-white/70",
};
export const primary = "flex items-center gap-2 rounded-[10px] bg-[#00b947] px-4 py-2.5 font-semibold text-white disabled:opacity-50";
export const minutes = (time: string) => Number(time.slice(0,2)) * 60 + Number(time.slice(3));
export const timeLabel = (time?: string) => time ? new Date("2000-01-01T" + time).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "—";
export function hours(start?: string, end?: string) {
  if (!start || !end) return "—";
  const duration = minutes(end) - minutes(start);
  return Math.floor(duration / 60) + "h " + String(duration % 60).padStart(2, "0") + "m";
}

