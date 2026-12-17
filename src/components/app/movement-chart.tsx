"use client";

import { useI18n } from "@/i18n/client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function MovementChart({ data }: { data: { day: string; in: number; out: number }[] }) {
	const { t, f } = useI18n();
	return (
		<div className="h-72 w-full">
			<ResponsiveContainer>
				<BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2}>
					<CartesianGrid vertical={false} stroke="var(--color-border)" />
					<XAxis
						dataKey="day"
						tickFormatter={f.day}
						tickLine={false}
						axisLine={false}
						fontSize={11}
						interval="preserveStartEnd"
						minTickGap={24}
						stroke="var(--color-muted-foreground)"
					/>
					<YAxis tickLine={false} axisLine={false} fontSize={11} stroke="var(--color-muted-foreground)" />
					<Tooltip
						cursor={{ fill: "var(--color-muted)", opacity: 0.6 }}
						labelFormatter={(d) => f.day(String(d))}
						formatter={(v) => f.number(Number(v))}
						contentStyle={{ borderRadius: 10, border: "1px solid var(--color-border)", fontSize: 12 }}
					/>
					<Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
					<Bar dataKey="in" name={t.dashboard.chartIn} fill="var(--color-emerald-500)" radius={[3, 3, 0, 0]} maxBarSize={14} />
					<Bar dataKey="out" name={t.dashboard.chartOut} fill="var(--color-orange-400)" radius={[3, 3, 0, 0]} maxBarSize={14} />
				</BarChart>
			</ResponsiveContainer>
		</div>
	);
}
