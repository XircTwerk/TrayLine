import { useId } from "react";
import type { DayRollup, WeekTrend } from "../lib/ledger";
import { formatMonthDay, parseISODate, weekdayOf } from "../lib/dates";
import { WEEKDAY_SHORT } from "../lib/dates";
import { formatLb } from "../lib/format";
import { CATEGORY_COLOR, CATEGORY_LABEL, CATEGORY_ORDER, type FoodCategory } from "../types";

function dayTick(iso: string): string {
  const weekday = weekdayOf(iso);
  const day = parseISODate(iso).getDate();
  return weekday ? `${WEEKDAY_SHORT[weekday]} ${day}` : String(day);
}

export function WasteBars({ days }: { days: DayRollup[] }) {
  const descriptionId = useId();
  const sampled = days.flatMap(({ date, categories, waste }) =>
    waste ? [{ date, categories, edibleLb: waste.edibleLb }] : [],
  );
  if (sampled.length === 0) return null;
  const max = Math.max(...sampled.map((day) => day.edibleLb), 1);
  const slot = 48;
  const height = 228;
  const padTop = 16;
  const padBottom = 42;
  const axis = 44;
  const inner = height - padTop - padBottom;
  const width = axis + sampled.length * slot + 8;
  const present = new Set<FoodCategory>();
  for (const day of sampled) {
    for (const category of day.categories) {
      if (category.edibleLb > 0.05) present.add(category.category);
    }
  }

  return (
    <div className="chart-block">
      <div className="chart-scroll">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label="Edible waste in pounds by service day and food category"
          aria-describedby={descriptionId}
        >
          {[0, 0.5, 1].map((step) => {
            const y = padTop + inner - step * inner;
            return (
              <g key={step}>
                <line x1={axis} x2={width - 4} y1={y} y2={y} stroke="#e3d9c8" strokeWidth="1" />
                <text x={axis - 8} y={y + 4} textAnchor="end" fill="#5e584e" fontSize="11">
                  {Math.round(max * step)}
                </text>
              </g>
            );
          })}
          {sampled.map((day, index) => {
            let cursor = padTop + inner;
            const x = axis + index * slot + 10;
            return (
              <g key={day.date}>
                {CATEGORY_ORDER.map((category) => {
                  const found = day.categories.find((item) => item.category === category);
                  const bar = found ? (found.edibleLb / max) * inner : 0;
                  if (bar <= 0) return null;
                  cursor -= bar;
                  return (
                    <rect
                      key={category}
                      x={x}
                      y={cursor}
                      width={26}
                      height={bar}
                      fill={CATEGORY_COLOR[category]}
                      rx={2}
                    >
                      <title>{`${formatMonthDay(day.date)} ${CATEGORY_LABEL[category]} ${formatLb(found?.edibleLb ?? 0)}`}</title>
                    </rect>
                  );
                })}
                <text x={x + 13} y={height - 16} textAnchor="middle" fill="#5e584e" fontSize="11">
                  {dayTick(day.date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="legend">
        {CATEGORY_ORDER.filter((category) => present.has(category)).map((category) => (
          <li key={category}>
            <span className="swatch" style={{ background: CATEGORY_COLOR[category] }} />
            {CATEGORY_LABEL[category]}
          </li>
        ))}
      </ul>
      <p id={descriptionId} className="quiet">
        The chart uses days with logged trays. Pounds are estimated from those trays and the meals served.
        Choose a date to see the breakdown by category.
      </p>
    </div>
  );
}

export function CategoryMeters({ day }: { day: DayRollup }) {
  const max = Math.max(...day.categories.map((category) => category.edibleLb), 0.01);
  if (day.categories.length === 0) {
    return <p className="quiet">No category readings on this date.</p>;
  }
  return (
    <div className="meters">
      {day.categories.map((category) => (
        <div className="meter-row" key={category.category}>
          <span className="swatch" style={{ background: CATEGORY_COLOR[category.category] }} />
          <span className="meter-name">{CATEGORY_LABEL[category.category]}</span>
          <span className="meter-track">
            <span
              className="meter-fill"
              style={{
                width: `${Math.max(4, (category.edibleLb / max) * 100)}%`,
                background: CATEGORY_COLOR[category.category],
              }}
            />
          </span>
          <span className="meter-value">{formatLb(category.edibleLb)}</span>
        </div>
      ))}
    </div>
  );
}

export function TrendLine({
  points,
  label,
  suffix,
  descriptionId,
}: {
  points: Array<{ label: string; value: number }>;
  label: string;
  suffix: string;
  descriptionId: string;
}) {
  if (points.length === 0) return null;
  const width = 640;
  const height = 210;
  const pad = { top: 36, right: 28, bottom: 32, left: 28 };
  const max = Math.max(...points.map((point) => point.value), 0.1);
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const coords = points.map((point, index) => {
    const x = pad.left + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
    const y = pad.top + innerH - (point.value / max) * innerH;
    return { ...point, x, y };
  });
  const path = coords.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");

  return (
    <div className="chart-scroll">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={label} aria-describedby={descriptionId}>
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + innerH}
          y2={pad.top + innerH}
          stroke="#e3d9c8"
        />
        <path d={path} fill="none" stroke="#1b5c3a" strokeWidth="2.5" />
        {coords.map((point) => (
          <g key={point.label}>
            <circle cx={point.x} cy={point.y} r="4.5" fill="#1b5c3a" />
            <text x={point.x} y={20} textAnchor="middle" fill="#1c1915" fontSize="13">
              {point.value.toFixed(2)}
              {suffix}
            </text>
            <text x={point.x} y={height - 8} textAnchor="middle" fill="#5e584e" fontSize="12">
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function DiversionBars({ weeks, descriptionId }: { weeks: WeekTrend[]; descriptionId: string }) {
  if (weeks.length === 0) return null;
  const max = Math.max(...weeks.map((week) => week.divertedLb), 1);
  return (
    <div
      className="div-bars"
      role="img"
      aria-label="Pounds diverted by week, including recovered food and estimated savings from cooking less"
      aria-describedby={descriptionId}
    >
      {weeks.map((week) => (
        <div key={week.start} className="div-col">
          <div className="div-stack">
            <span
              className="div-cook"
              style={{ height: `${(week.cookDownLb / max) * 100}%` }}
              title={`Estimated from cooking less ${formatLb(week.cookDownLb)}`}
            />
            <span
              className="div-recovered"
              style={{ height: `${(week.recoveredLb / max) * 100}%` }}
              title={`Recovered ${formatLb(week.recoveredLb)}`}
            />
          </div>
          <strong>{week.divertedLb.toFixed(1)}</strong>
          <span>{week.label}</span>
        </div>
      ))}
    </div>
  );
}
