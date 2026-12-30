import { useState } from "react";
import { SearchWindow } from "@/lib/generated";

const choices = Object.values(SearchWindow);
export const endKey = (id: string) => "end-" + id;

export function useReportWindow(id: string) {
  const storage = "range-" + id;
  const [days, setDays] = useState(
    () =>
      choices.find((n) => String(n) === localStorage.getItem(storage)) ??
      SearchWindow.NUMBER_28,
  );
  const [end, setEnd] = useState(
    () => localStorage.getItem(endKey(id)) ?? undefined,
  );
  function changeEnd(date?: string) {
    if (date) localStorage.setItem(endKey(id), date);
    else localStorage.removeItem(endKey(id));
    setEnd(date);
  }
  function changeDays(value: number) {
    const next = choices.find((n) => n === value);
    if (next) {
      localStorage.setItem(storage, String(next));
      setDays(next);
      changeEnd();
    }
  }
  return { days, end, changeEnd, changeDays, choices };
}
