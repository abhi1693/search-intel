import type { Key, ReactNode } from "react";

type Column<T> = {
  label: string;
  shortLabel?: string;
  render: (row: T) => ReactNode;
};

export function DataTable<T>({
  label,
  rows,
  rowKey,
  heading,
  columns,
}: {
  label: string;
  rows: readonly T[];
  rowKey: (row: T) => Key;
  heading: Column<T>;
  columns: readonly Column<T>[];
}) {
  return (
    <div className="scroll">
      <table aria-label={label}>
        <thead>
          <tr>
            {[heading, ...columns].map((column) => (
              <th key={column.label} scope="col" aria-label={column.label}>
                {column.shortLabel ? (
                  <>
                    <span className="wide">{column.label}</span>
                    <span className="short">{column.shortLabel}</span>
                  </>
                ) : (
                  column.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              <th scope="row">{heading.render(row)}</th>
              {columns.map((column) => (
                <td key={column.label}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
