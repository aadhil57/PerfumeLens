import { useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { LineChart as LineChartIcon } from 'lucide-react'
import type { PriceSnapshot, StoreSlot } from '../types/perfume'
import { formatCurrency } from '../lib/validators'

const RANGES = ['30D', '90D', '1Y', 'ALL'] as const
type RangeKey = (typeof RANGES)[number]

export function PriceHistoryChart({
  data,
  stores,
  title = 'Price History',
  subtitle = 'Historical snapshots across your three configured shopping websites.',
}: {
  data: PriceSnapshot[]
  stores: StoreSlot[]
  title?: string
  subtitle?: string
}) {
  const [range, setRange] = useState<RangeKey>('90D')

  const store1Label = stores[0]?.domain || stores[0]?.label || 'Website 1'
  const store2Label = stores[1]?.domain || stores[1]?.label || 'Website 2'
  const store3Label = stores[2]?.domain || stores[2]?.label || 'Website 3'

  const hasData = data.length > 0

  return (
    <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-editorial text-2xl font-medium text-[#2C221B]">{title}</h3>
          <p className="mt-1 text-[13px] text-[#786A5E]">{subtitle}</p>
        </div>
        <div className="inline-flex rounded-full border border-[#E8DFD3] bg-[#FAF8F5] p-1 self-start">
          {RANGES.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                range === key
                  ? 'bg-[#4A382B] text-[#FAF8F5]'
                  : 'text-[#786A5E] hover:text-[#2C221B]'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-5 text-[12px] text-[#786A5E]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#4A382B]" />
          {store1Label}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#8C6F56]" />
          {store2Label}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#BFA890]" />
          {store3Label}
        </span>
        <span className="ml-auto text-[11px] uppercase tracking-[0.12em] text-[#9A8774]">
          Window: {range}
        </span>
      </div>

      <div className="mt-5 h-[260px] w-full">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="#E8DFD3" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: '#786A5E', fontSize: 11 }}
                axisLine={{ stroke: '#E8DFD3' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#786A5E', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={64}
                tickFormatter={(value: number) => `${data[0]?.currency || 'AED'} ${value}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #D6C7B5',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#2C221B',
                }}
                formatter={(value: number) => formatCurrency(value, data[0]?.currency || 'USD')}
              />
              <Line
                type="monotone"
                dataKey="store1Price"
                name={store1Label}
                stroke="#4A382B"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="store2Price"
                name={store2Label}
                stroke="#8C6F56"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="store3Price"
                name={store3Label}
                stroke="#BFA890"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D6C7B5] bg-[#FAF8F5] px-6 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#8C6F56]">
              <LineChartIcon className="h-5 w-5" />
            </div>
            <p className="mt-3.5 text-sm font-medium text-[#2C221B]">
              No verified price snapshots yet
            </p>
            <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[#786A5E]">
              Once the Stage 2 FastAPI backend connects to your authorized retailer APIs or
              affiliate feeds, each scheduled check will plot real historical price curves here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
