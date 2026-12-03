"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { FinancialProjection } from "@/types/finance";
import { formatCurrency, formatDate } from "@/lib/utils";

interface Props {
  baseline: FinancialProjection;
  scenario?: FinancialProjection;
}

function formatAxisDollars(value: number) {
  return Math.abs(value) >= 1000 ? `$${Math.round(value / 100) / 10}k` : `$${Math.round(value)}`;
}

export function CashFlowChart({ baseline, scenario }: Props) {
  const data = baseline.timeline.map((point, index) => ({
    date: point.date,
    baseline: point.balance,
    scenario: scenario?.timeline[index]?.balance
  }));

  return (
    <div className="h-[310px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="baselineFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="rgb(var(--sage))" stopOpacity={0.32} />
              <stop offset="95%" stopColor="rgb(var(--sage))" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="scenarioFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="rgb(var(--coral))" stopOpacity={0.26} />
              <stop offset="95%" stopColor="rgb(var(--coral))" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={formatDate} minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={formatAxisDollars} />
          <Tooltip
            formatter={(value: number) => formatCurrency(value)}
            labelFormatter={(date: string) => formatDate(date)}
            contentStyle={{ borderRadius: 8, border: "1px solid rgb(var(--line))", background: "rgb(var(--panel))", color: "rgb(var(--ink))" }}
          />
          {scenario ? <Legend /> : null}
          <Area
            type="monotone"
            dataKey="baseline"
            name={scenario ? "Your plan" : "Projected balance"}
            stroke="rgb(var(--moss))"
            strokeWidth={3}
            fill="url(#baselineFill)"
          />
          {scenario ? (
            <Area
              type="monotone"
              dataKey="scenario"
              name="With this change"
              stroke="rgb(var(--coral))"
              strokeWidth={3}
              fill="url(#scenarioFill)"
            />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
