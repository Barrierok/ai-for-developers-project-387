"use client";

import type { DaySlots } from "@/contract/schemas";
import { formatPlaces, formatShortDay } from "@/lib/format";
import { cn } from "@/lib/utils";

type AvailabilityCalendarProps = {
  days: DaySlots[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
};

export function AvailabilityCalendar({
  days,
  selectedDate,
  onSelectDate,
}: AvailabilityCalendarProps) {
  return (
    <div className="@container">
      <fieldset
        className={cn(
          // Узкий экран: горизонтальная лента; колонка — по ширине контента карточки.
          // min-w-0 снимает UA min-inline-size: min-content у fieldset, иначе лента распирает страницу.
          "grid min-w-0 auto-cols-max grid-flow-col gap-1.5 overflow-x-auto border-0 p-0",
          // Сетке нужно 7×62px плюс 6 зазоров по 6px — от 466px контейнера карточка
          // вмещает самый длинный счётчик и остаётся не уже 48px.
          "@min-[466px]:grid-flow-row @min-[466px]:grid-cols-7 @min-[466px]:overflow-x-visible",
        )}
      >
        <legend className="sr-only">Дни окна записи</legend>
        {days.map((day) => {
          const isSelected = day.date === selectedDate;
          const isEmpty = day.slots.length === 0;

          return (
            <button
              key={day.date}
              type="button"
              disabled={isEmpty}
              aria-pressed={isSelected}
              onClick={() => onSelectDate(day.date)}
              className={cn(
                "flex min-h-20 min-w-12 flex-col items-center justify-center gap-1 border px-0.5 py-2 text-center transition-colors",
                "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none",
                "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent",
                isSelected && "border-foreground bg-foreground text-background hover:bg-foreground",
              )}
            >
              <span className="text-xs font-semibold tracking-wide uppercase">
                {formatShortDay(day.date)}
              </span>
              <span className="text-[0.65rem] leading-tight tracking-wide uppercase">
                {formatPlaces(day.slots.length)}
              </span>
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
