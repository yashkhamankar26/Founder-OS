"use client";

import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { control, panel, useHr } from "../../hr-shell";
import ShiftForm from "../shift-form";

export default function EditShift() {
  const { data, base } = useHr();
  const router = useRouter();
  const id = useSearchParams().get("id");
  const shifts = data.shifts ?? [];
  const shift = id ? shifts.find((s) => s.id === id) : shifts[0];
  if (!shift)
    return (
      <section className={panel + " space-y-4 p-6"}>
        <h1 className="text-3xl font-bold">Edit Shift</h1>
        <p>{id ? "Shift not found." : "Create a shift before editing."}</p>
        <Link href={base + "shifts"} className={control}>
          Back to shifts
        </Link>
      </section>
    );
  return (
    <>
      {shifts.length > 1 && (
        <select
          className={control + " mb-4"}
          aria-label="Select shift"
          value={shift.id}
          onChange={(e) =>
            router.replace(base + "shifts/edit?id=" + e.target.value)
          }
        >
          {shifts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
      )}
      <ShiftForm key={shift.id} shift={shift} />
    </>
  );
}
