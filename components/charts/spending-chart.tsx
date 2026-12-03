"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCurrency } from "@/lib/utils";

const ROW_HEIGHT = 36;

export function SpendingChart({ data }: { data: Array<{ category: string; amount: number }> }) {
  // Horizontal bars keep long category names readable; the chart grows with the number of categories.
  const height = Math.max(160, data.length * ROW_HEIGHT + 32);

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
          <YAxis type="category" dataKey="category" tickLine={false} axisLine={false} width={112} interval={0} />
          <Tooltip formatter={(value: number) => [formatCurrency(value, 2), "Spent"]} contentStyle={{ borderRadius: 8, border: "1px solid rgb(var(--line))", background: "rgb(var(--panel))", color: "rgb(var(--ink))" }}
            cursor={{ fill: "rgb(var(--line) / 0.4)" }}
          />
          <Bar dataKey="amount" fill="rgb(var(--blue))" radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
