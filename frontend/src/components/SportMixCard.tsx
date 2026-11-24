import { motion } from "framer-motion";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { SportBreakdownItem } from "../types";
import { SPORT_META, formatDuration } from "../utils";
import { SportIcon } from "./SportIcon";

interface SportMixCardProps {
  items: SportBreakdownItem[];
  totalSeconds: number;
}

export function SportMixCard({ items, totalSeconds }: SportMixCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.18 }}
      className="glass-card rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      <div>
        <h2 className="text-base font-bold text-white">Sport Distribution</h2>
        <p className="mt-1 text-xs text-sky-200/65">
          Weekly time split across disciplines
        </p>
      </div>

      {items.length === 0 ? (
        <div className="py-14 text-center text-xs text-sky-200/60">
          No activities recorded for this filter.
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="relative h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="seconds"
                  nameKey="label"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={3}
                  stroke="none"
                >
                  {items.map((item) => (
                    <Cell
                      key={item.sport_type}
                      fill={SPORT_META[item.sport_type]?.color ?? "#38BDF8"}
                    />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as SportBreakdownItem;
                    return (
                      <div className="rounded-xl bg-[#071326]/95 border border-sky-400/35 px-3 py-2 text-xs shadow-xl">
                        <div className="font-bold text-white">{item.label}</div>
                        <div className="font-mono text-sky-300">
                          {formatDuration(item.seconds)} ({item.percentage}%)
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] uppercase tracking-widest text-sky-200/60">
                Total
              </span>
              <span className="font-mono text-base font-bold text-white">
                {formatDuration(totalSeconds, true)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {items.map((item) => {
              const meta = SPORT_META[item.sport_type];
              return (
                <div
                  key={item.sport_type}
                  className="flex items-center justify-between rounded-xl bg-[#071326]/65 px-3 py-2 border border-sky-400/10 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${meta.color}22`,
                        color: meta.color,
                      }}
                    >
                      <SportIcon sport={item.sport_type} className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">{item.label}</span>
                      <span className="ml-1.5 text-[11px] text-sky-200/55">
                        ({item.count})
                      </span>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-right">
                    <span className="font-semibold text-sky-100">
                      {formatDuration(item.seconds, true)}
                    </span>
                    <span className="ml-2 text-sky-300/80">{item.percentage}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
