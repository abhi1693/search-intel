import { CalendarDays } from "lucide-react";
import { Combobox } from "./combobox";

export function RangePicker({
  days,
  choices,
  change,
  historical,
}: {
  historical: boolean;
  days: number;
  choices: readonly number[];
  change: (value: number) => void;
}) {
  return (
    <div className="range">
      <Combobox
        label="Date range"
        leading={<CalendarDays size={17} />}
        value={days}
        options={choices.map((value) => ({
          value,
          label: (historical ? "" : "Last ") + value + " days",
        }))}
        onChange={change}
      />
    </div>
  );
}
