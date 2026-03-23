"use client";

import { useCallback, useRef, useState } from "react";

const DAYS = [
  { short: "Mon", date: "Mar 23" },
  { short: "Tue", date: "Mar 24" },
  { short: "Wed", date: "Mar 25" },
  { short: "Thu", date: "Mar 26" },
  { short: "Fri", date: "Mar 27" },
];

// 9:00 AM to 6:00 PM in 30-min slots = 18 slots
const SLOTS: string[] = [];
for (let h = 9; h < 18; h++) {
  for (const m of [0, 30]) {
    const hour12 = h > 12 ? h - 12 : h;
    const ampm = h >= 12 ? "PM" : "AM";
    const minute = m === 0 ? "00" : "30";
    SLOTS.push(`${hour12}:${minute} ${ampm}`);
  }
}

// Only show labels on the hour
function getTimeLabel(index: number): string {
  if (index % 2 !== 0) return "";
  return SLOTS[index];
}

type CellKey = string; // "day-slot" e.g. "0-3"

function cellKey(day: number, slot: number): CellKey {
  return `${day}-${slot}`;
}

function parseCellKey(key: CellKey): [number, number] {
  const [d, s] = key.split("-").map(Number);
  return [d, s];
}

export default function AvailabilityCalendar() {
  const [selected, setSelected] = useState<Set<CellKey>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<"select" | "deselect">("select");
  const gridRef = useRef<HTMLDivElement>(null);
  const dragStartCell = useRef<CellKey | null>(null);
  const lastCell = useRef<CellKey | null>(null);

  const getCellFromPoint = useCallback(
    (x: number, y: number): CellKey | null => {
      const el = document.elementFromPoint(x, y);
      if (!el) return null;
      const cell = (el as HTMLElement).closest("[data-cell]");
      if (!cell) return null;
      return cell.getAttribute("data-cell");
    },
    []
  );

  const getRectSelection = useCallback(
    (startKey: CellKey, endKey: CellKey): CellKey[] => {
      const [sd, ss] = parseCellKey(startKey);
      const [ed, es] = parseCellKey(endKey);
      const minD = Math.min(sd, ed);
      const maxD = Math.max(sd, ed);
      const minS = Math.min(ss, es);
      const maxS = Math.max(ss, es);
      const keys: CellKey[] = [];
      for (let d = minD; d <= maxD; d++) {
        for (let s = minS; s <= maxS; s++) {
          keys.push(cellKey(d, s));
        }
      }
      return keys;
    },
    []
  );

  // Track cells in current drag for preview
  const [dragCells, setDragCells] = useState<Set<CellKey>>(new Set());

  const handleDragStart = useCallback(
    (key: CellKey) => {
      const mode = selected.has(key) ? "deselect" : "select";
      setDragMode(mode);
      setIsDragging(true);
      dragStartCell.current = key;
      lastCell.current = key;
      setDragCells(new Set([key]));
    },
    [selected]
  );

  const handleDragMove = useCallback(
    (x: number, y: number) => {
      if (!isDragging || !dragStartCell.current) return;
      const key = getCellFromPoint(x, y);
      if (!key || key === lastCell.current) return;
      lastCell.current = key;
      const cells = getRectSelection(dragStartCell.current, key);
      setDragCells(new Set(cells));
    },
    [isDragging, getCellFromPoint, getRectSelection]
  );

  const handleDragEnd = useCallback(() => {
    if (!isDragging) return;
    setSelected((prev) => {
      const next = new Set(prev);
      dragCells.forEach((k) => {
        if (dragMode === "select") {
          next.add(k);
        } else {
          next.delete(k);
        }
      });
      return next;
    });
    setIsDragging(false);
    dragStartCell.current = null;
    lastCell.current = null;
    setDragCells(new Set());
  }, [isDragging, dragCells, dragMode]);

  // Determine visual state of a cell
  const getCellState = useCallback(
    (key: CellKey): "selected" | "preview-select" | "preview-deselect" | "default" => {
      const isSelected = selected.has(key);
      const isInDrag = dragCells.has(key);

      if (isInDrag) {
        return dragMode === "select" ? "preview-select" : "preview-deselect";
      }
      return isSelected ? "selected" : "default";
    },
    [selected, dragCells, dragMode]
  );

  const handleSubmit = () => {
    const entries: string[] = [];
    selected.forEach((key) => {
      const [d, s] = parseCellKey(key);
      entries.push(`${DAYS[d].short} ${DAYS[d].date} @ ${SLOTS[s]}`);
    });
    entries.sort();
    alert(
      entries.length > 0
        ? `Availability submitted!\n\n${entries.join("\n")}`
        : "No time slots selected."
    );
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-white px-2 pt-3 pb-2">
      {/* Header */}
      <h1 className="mb-1.5 text-center text-lg font-bold text-purple-600">
        Find a Time
      </h1>

      {/* Legend */}
      <p className="mb-2 text-center text-[10px] text-gray-400">
        Tap &amp; drag to mark availability
      </p>

      {/* Calendar Grid */}
      <div
        ref={gridRef}
        className="flex-1 select-none overflow-hidden rounded-lg border border-gray-200"
        onMouseLeave={handleDragEnd}
        onMouseUp={handleDragEnd}
        onTouchEnd={handleDragEnd}
        onTouchCancel={handleDragEnd}
      >
        {/* Day headers row */}
        <div
          className="grid border-b border-gray-200 bg-purple-50"
          style={{
            gridTemplateColumns: "40px repeat(5, 1fr)",
          }}
        >
          <div />
          {DAYS.map((day) => (
            <div
              key={day.short}
              className="flex flex-col items-center justify-center py-1.5"
            >
              <span className="text-[11px] font-semibold text-purple-700">
                {day.short}
              </span>
              <span className="text-[9px] text-purple-400">{day.date}</span>
            </div>
          ))}
        </div>

        {/* Time slots */}
        <div
          className="grid h-[calc(100%-40px)]"
          style={{
            gridTemplateColumns: "40px repeat(5, 1fr)",
            gridTemplateRows: `repeat(${SLOTS.length}, 1fr)`,
          }}
          onMouseMove={(e) => handleDragMove(e.clientX, e.clientY)}
          onTouchMove={(e) => {
            e.preventDefault();
            const touch = e.touches[0];
            handleDragMove(touch.clientX, touch.clientY);
          }}
        >
          {SLOTS.map((_, slotIdx) => (
            <div
              key={`label-${slotIdx}`}
              className="flex items-center justify-end pr-1.5 border-b border-gray-100"
              style={{ gridColumn: 1, gridRow: slotIdx + 1 }}
            >
              <span className="text-[9px] leading-none text-gray-400">
                {getTimeLabel(slotIdx)}
              </span>
            </div>
          ))}

          {DAYS.map((_, dayIdx) =>
            SLOTS.map((_, slotIdx) => {
              const key = cellKey(dayIdx, slotIdx);
              const state = getCellState(key);

              let bg = "bg-gray-50 hover:bg-purple-100";
              if (state === "selected") bg = "bg-purple-600";
              if (state === "preview-select") bg = "bg-purple-500";
              if (state === "preview-deselect") bg = "bg-red-200";

              const textColor =
                state === "selected" || state === "preview-select"
                  ? "text-white"
                  : "text-transparent";

              return (
                <div
                  key={key}
                  data-cell={key}
                  className={`${bg} ${textColor} flex items-center justify-center border-b border-r border-gray-100 text-[8px] transition-colors duration-75`}
                  style={{
                    gridColumn: dayIdx + 2,
                    gridRow: slotIdx + 1,
                    minHeight: "28px",
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleDragStart(key);
                  }}
                  onTouchStart={(e) => {
                    handleDragStart(key);
                  }}
                >
                  {(state === "selected" || state === "preview-select") && "✓"}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Submit button */}
      <button
        onClick={handleSubmit}
        className="mt-2 w-full rounded-lg bg-purple-600 py-2.5 text-sm font-semibold text-white active:bg-purple-700 transition-colors"
      >
        Submit
      </button>
    </div>
  );
}
