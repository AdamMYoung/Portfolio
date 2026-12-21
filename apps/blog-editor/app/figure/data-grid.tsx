"use client";

import { type Chart, SERIES_COLORS, type Series } from "@portfolio/blog/figure";
import { type ClipboardEvent, type KeyboardEvent, useRef } from "react";
import { parseCells, toNumber } from "@/lib/figure-ops";
import { NumberInput } from "./fields";

const MAX_ROWS = 60;
const MAX_SERIES = 5;

/** A chart's numbers as a small spreadsheet. A range copied from a real one
 *  can be pasted into any cell. */
export function DataGrid({
  chart,
  onChange,
}: {
  chart: Chart;
  onChange: (p: Partial<Chart>) => void;
}) {
  const ref = useRef<HTMLTableElement>(null);
  const single = chart.kind === "donut" || chart.kind === "progress";
  const shown = single ? chart.series.slice(0, 1) : chart.series;

  const setSeries = (i: number, p: Partial<Series>) =>
    onChange({ series: chart.series.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  const addRow = () =>
    onChange({
      labels: [...chart.labels, `Item ${chart.labels.length + 1}`],
      series: chart.series.map((s) => ({ ...s, values: [...s.values, 0] })),
    });
  const dropRow = (r: number) =>
    onChange({
      labels: chart.labels.filter((_, i) => i !== r),
      series: chart.series.map((s) => ({ ...s, values: s.values.filter((_, i) => i !== r) })),
    });
  const addSeries = () => {
    const used = chart.series.map((s) => s.color);
    onChange({
      series: [
        ...chart.series,
        {
          name: `Series ${chart.series.length + 1}`,
          color: SERIES_COLORS.find((c) => !used.includes(c)) ?? "dim",
          values: chart.labels.map(() => 0),
        },
      ],
    });
  };

  /** `row`/`col` is the cell pasted into; column 0 is the labels. */
  const onPaste = (e: ClipboardEvent, row: number, col: number) => {
    const text = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(text.trim()) && !(col === 0 && text.includes(","))) return;
    e.preventDefault();
    let cells = parseCells(text);
    const labels = [...chart.labels];
    const series = chart.series.map((s) => ({ ...s, values: [...s.values] }));
    // A first row with no numbers in it is a header: it names the series.
    const head = cells[0] ?? [];
    const names = head.slice(col === 0 ? 1 : 0);
    if (cells.length > 1 && names.some(Boolean) && names.every((c) => toNumber(c) === null)) {
      names.slice(0, MAX_SERIES).forEach((name, i) => {
        const k = i + Math.max(0, col - 1);
        if (k >= MAX_SERIES) return;
        series[k] = {
          color: series[k]?.color ?? SERIES_COLORS[k] ?? "dim",
          values: series[k]?.values ?? labels.map(() => 0),
          name: name || `Series ${k + 1}`,
        };
      });
      cells = cells.slice(1);
    }
    // Pasting whole rows into the first cell replaces the table.
    if (row === 0 && col === 0) labels.length = Math.min(cells.length, MAX_ROWS);
    cells.forEach((line, i) => {
      const r = row + i;
      if (r >= MAX_ROWS) return;
      labels[r] ??= `Item ${r + 1}`;
      line.forEach((c, j) => {
        const k = col + j - 1;
        if (k < 0) labels[r] = c;
        else if (k < MAX_SERIES) {
          series[k] ??= { name: `Series ${k + 1}`, color: SERIES_COLORS[k] ?? "dim", values: [] };
          (series[k] as Series).values[r] = toNumber(c) ?? 0;
        }
      });
    });
    onChange({
      labels,
      series: series.map((s) => ({ ...s, values: labels.map((_, i) => s.values[i] ?? 0) })),
    });
  };

  // Enter goes down a row, adding one at the end.
  const onKeyDown = (e: KeyboardEvent, row: number, col: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (row === chart.labels.length - 1 && row + 1 < MAX_ROWS) addRow();
    requestAnimationFrame(() =>
      ref.current?.querySelector<HTMLInputElement>(`[data-cell="${row + 1}-${col}"] input`)?.focus()
    );
  };

  return (
    <div className="fb-grid">
      <table ref={ref}>
        <thead>
          <tr>
            <th scope="col">{single ? "Name" : ""}</th>
            {shown.map((s, i) => (
              <th key={i} scope="col">
                {single ? (
                  "Value"
                ) : (
                  <span className="fb-grid__series">
                    <button
                      type="button"
                      className="fb-grid__dot"
                      style={{ background: `var(--fig-${s.color})` }}
                      title="Next colour"
                      aria-label={`${s.name}: ${s.color}. Change colour`}
                      onClick={() =>
                        setSeries(i, {
                          color:
                            SERIES_COLORS[
                              (SERIES_COLORS.indexOf(s.color) + 1) % SERIES_COLORS.length
                            ] ?? "cyan",
                        })
                      }
                    />
                    <input
                      type="text"
                      aria-label={`Name of series ${i + 1}`}
                      value={s.name}
                      onChange={(e) => setSeries(i, { name: e.target.value })}
                    />
                    {chart.series.length > 1 ? (
                      <button
                        type="button"
                        className="fb-grid__x"
                        aria-label={`Remove ${s.name}`}
                        onClick={() => onChange({ series: chart.series.filter((_, k) => k !== i) })}
                      >
                        ×
                      </button>
                    ) : null}
                  </span>
                )}
              </th>
            ))}
            <th aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {chart.labels.map((l, r) => (
            <tr key={r}>
              <td
                data-cell={`${r}-0`}
                onPaste={(e) => onPaste(e, r, 0)}
                onKeyDown={(e) => onKeyDown(e, r, 0)}
              >
                <input
                  type="text"
                  aria-label={`Label of row ${r + 1}`}
                  value={l}
                  onChange={(e) =>
                    onChange({ labels: chart.labels.map((x, i) => (i === r ? e.target.value : x)) })
                  }
                />
              </td>
              {shown.map((s, k) => (
                <td
                  key={k}
                  data-cell={`${r}-${k + 1}`}
                  onPaste={(e) => onPaste(e, r, k + 1)}
                  onKeyDown={(e) => onKeyDown(e, r, k + 1)}
                >
                  <NumberInput
                    label={`${l || `Row ${r + 1}`}, ${s.name}`}
                    value={s.values[r] ?? 0}
                    onChange={(v) =>
                      setSeries(k, { values: s.values.map((x, i) => (i === r ? v : x)) })
                    }
                  />
                </td>
              ))}
              <td>
                <button
                  type="button"
                  className="fb-grid__x"
                  aria-label={`Remove ${l || `row ${r + 1}`}`}
                  disabled={chart.labels.length < 2}
                  onClick={() => dropRow(r)}
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fb-row">
        <button
          type="button"
          className="ed__btn"
          onClick={addRow}
          disabled={chart.labels.length >= MAX_ROWS}
        >
          + Row
        </button>
        {single ? null : (
          <button
            type="button"
            className="ed__btn"
            onClick={addSeries}
            disabled={chart.series.length >= MAX_SERIES}
          >
            + Series
          </button>
        )}
      </div>
      <p className="fb-hint">Paste a range from a spreadsheet or CSV into any cell.</p>
    </div>
  );
}
