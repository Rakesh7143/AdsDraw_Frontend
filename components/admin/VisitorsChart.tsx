// Daily visitors line/area chart. D3 computes scales, ticks and paths;
// react-native-svg draws them (D3's DOM helpers don't exist in React Native).
//
// Design rules (dataviz method):
//  - one y-axis: both series are counts of people
//  - indigo = visitors (solid line + soft area), green = new sign-ups (dashed line)
//    palette validated on white: CVD ΔE 21, contrast >= 3:1; the low tritan gap
//    (4.9) is covered by the dash, the legend and the end labels
//  - 2px lines, 8px markers with a 2px white ring, recessive grid, text in ink colors
//  - touch/drag shows a crosshair + tooltip; a table view lists every value
import { max, ticks as d3ticks } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { area, curveMonotoneX, line } from 'd3-shape';
import React, { useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { A } from './ui';

export type VisitorPoint = { date: string; visitors: number; new_users: number; opens: number };

const C = {
  visitors: '#5E72E4',
  newUsers: '#1A8F63',
  grid: '#EEF0F4',
  axis: '#8898AA',
  ink: '#172B4D',
  ring: '#FFFFFF',
};

const HEIGHT = 220;
const PAD = { top: 16, right: 58, bottom: 26, left: 34 };

const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayLabel = (s: string) => parseDay(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const longDay = (s: string) =>
  parseDay(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmt = (n: number) => Number(n || 0).toLocaleString('en-IN');

export default function VisitorsChart({ data }: { data: VisitorPoint[] }) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<'chart' | 'table'>('chart');

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const geo = useMemo(() => {
    if (!data.length || plotW <= 0) return null;
    const x = scaleLinear().domain([0, Math.max(1, data.length - 1)]).range([0, plotW]);
    const yMax = Math.max(4, max(data, (d) => Math.max(d.visitors, d.new_users)) ?? 0);
    const y = scaleLinear().domain([0, yMax]).nice(4).range([plotH, 0]);

    const visitorsLine = line<VisitorPoint>()
      .x((_, i) => x(i))
      .y((d) => y(d.visitors))
      .curve(curveMonotoneX)(data) || '';
    const visitorsArea = area<VisitorPoint>()
      .x((_, i) => x(i))
      .y0(plotH)
      .y1((d) => y(d.visitors))
      .curve(curveMonotoneX)(data) || '';
    const newLine = line<VisitorPoint>()
      .x((_, i) => x(i))
      .y((d) => y(d.new_users))
      .curve(curveMonotoneX)(data) || '';

    const yTicks = y.ticks(4).filter((t) => Number.isInteger(t));
    // ~1 date label per 64px, always integer day indexes
    const xCount = Math.max(2, Math.floor(plotW / 64));
    const xTicks = data.length === 1 ? [0] : d3ticks(0, data.length - 1, xCount).filter((t) => Number.isInteger(t));

    return { x, y, visitorsLine, visitorsArea, newLine, yTicks, xTicks };
  }, [data, plotW, plotH]);

  // touch → nearest day
  const pick = (e: GestureResponderEvent) => {
    if (!geo || !data.length) return;
    const px = e.nativeEvent.locationX - PAD.left;
    const i = Math.round(geo.x.invert(Math.min(plotW, Math.max(0, px))));
    setSelected(Math.min(data.length - 1, Math.max(0, i)));
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (e) => pickRef.current(e),
        onPanResponderMove: (e) => pickRef.current(e),
        onPanResponderTerminationRequest: () => true, // let the page scroll vertically
      }),
    []
  );

  const allZero = data.every((d) => !d.visitors && !d.new_users);
  const last = data.length - 1;
  const sel = selected !== null && selected <= last ? selected : null;

  // end-of-line direct labels, nudged apart when the lines finish close together
  const endLabels = useMemo(() => {
    if (!geo || last < 0) return null;
    let vy = geo.y(data[last].visitors);
    let ny = geo.y(data[last].new_users);
    if (Math.abs(vy - ny) < 14) {
      const mid = (vy + ny) / 2;
      const up = data[last].visitors >= data[last].new_users;
      vy = mid + (up ? -7 : 7);
      ny = mid + (up ? 7 : -7);
    }
    return { vy, ny };
  }, [geo, data, last]);

  return (
    <View>
      {/* legend: always present for 2 series */}
      <View style={s.legendRow}>
        <View style={s.legendItem}>
          <View style={[s.legendSwatch, { backgroundColor: C.visitors }]} />
          <Text style={s.legendText}>Visitors</Text>
        </View>
        <View style={s.legendItem}>
          <View style={s.legendDash}>
            <View style={[s.legendDashSeg, { backgroundColor: C.newUsers }]} />
            <View style={[s.legendDashSeg, { backgroundColor: C.newUsers }]} />
          </View>
          <Text style={s.legendText}>New sign-ups</Text>
        </View>
        <View style={{ flex: 1 }} />
        <View style={s.viewToggle}>
          {(['chart', 'table'] as const).map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[s.viewBtn, view === v && s.viewBtnOn]} hitSlop={6}>
              <Text style={[s.viewText, view === v && s.viewTextOn]}>{v === 'chart' ? 'Chart' : 'Table'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {view === 'table' ? (
        <View style={s.table}>
          <View style={[s.tr, s.thRow]}>
            <Text style={[s.th, { flex: 1.4 }]}>Day</Text>
            <Text style={s.th}>Visitors</Text>
            <Text style={s.th}>New</Text>
            <Text style={s.th}>Opens</Text>
          </View>
          {[...data].reverse().map((d) => (
            <View key={d.date} style={s.tr}>
              <Text style={[s.td, { flex: 1.4, textAlign: 'left' }]}>{dayLabel(d.date)}</Text>
              <Text style={[s.td, s.tdStrong]}>{fmt(d.visitors)}</Text>
              <Text style={s.td}>{fmt(d.new_users)}</Text>
              <Text style={s.td}>{fmt(d.opens)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }} {...responder.panHandlers}>
          {geo ? (
            <Svg width={width} height={HEIGHT}>
              <Defs>
                <LinearGradient id="visitorsFill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={C.visitors} stopOpacity={0.22} />
                  <Stop offset="1" stopColor={C.visitors} stopOpacity={0.02} />
                </LinearGradient>
              </Defs>
              <G x={PAD.left} y={PAD.top}>
                {/* recessive grid + y labels */}
                {geo.yTicks.map((t) => (
                  <G key={`y${t}`}>
                    <Line x1={0} x2={plotW} y1={geo.y(t)} y2={geo.y(t)} stroke={C.grid} strokeWidth={1} />
                    <SvgText x={-8} y={geo.y(t) + 3.5} fontSize={10} fill={C.axis} textAnchor="end">
                      {fmt(t)}
                    </SvgText>
                  </G>
                ))}
                {/* x labels */}
                {geo.xTicks.map((i) => (
                  <SvgText key={`x${i}`} x={geo.x(i)} y={plotH + 17} fontSize={10} fill={C.axis} textAnchor="middle">
                    {dayLabel(data[i].date)}
                  </SvgText>
                ))}

                {!allZero && (
                  <>
                    <Path d={geo.visitorsArea} fill="url(#visitorsFill)" />
                    <Path d={geo.newLine} fill="none" stroke={C.newUsers} strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
                    <Path d={geo.visitorsLine} fill="none" stroke={C.visitors} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

                    {/* end markers + direct labels (series name only; values live in the tooltip) */}
                    {sel === null && endLabels && (
                      <>
                        <Circle cx={geo.x(last)} cy={geo.y(data[last].new_users)} r={4} fill={C.newUsers} stroke={C.ring} strokeWidth={2} />
                        <Circle cx={geo.x(last)} cy={geo.y(data[last].visitors)} r={4} fill={C.visitors} stroke={C.ring} strokeWidth={2} />
                        <SvgText x={plotW + 8} y={endLabels.vy + 3.5} fontSize={10.5} fontWeight="700" fill={C.ink}>
                          Visitors
                        </SvgText>
                        <SvgText x={plotW + 8} y={endLabels.ny + 3.5} fontSize={10.5} fill={A.text}>
                          New
                        </SvgText>
                      </>
                    )}
                  </>
                )}

                {/* crosshair */}
                {sel !== null && (
                  <G>
                    <Line x1={geo.x(sel)} x2={geo.x(sel)} y1={0} y2={plotH} stroke={C.axis} strokeWidth={1} strokeDasharray="3 3" />
                    <Circle cx={geo.x(sel)} cy={geo.y(data[sel].new_users)} r={4} fill={C.newUsers} stroke={C.ring} strokeWidth={2} />
                    <Circle cx={geo.x(sel)} cy={geo.y(data[sel].visitors)} r={5} fill={C.visitors} stroke={C.ring} strokeWidth={2} />
                  </G>
                )}
              </G>
            </Svg>
          ) : null}

          {allZero && geo ? (
            <View style={s.emptyOverlay} pointerEvents="none">
              <Text style={s.emptyText}>No visits recorded in this period yet</Text>
            </View>
          ) : null}

          {/* tooltip */}
          {sel !== null && geo ? (
            <View
              pointerEvents="none"
              style={[
                s.tooltip,
                (() => {
                  const cx = PAD.left + geo.x(sel);
                  const w = 150;
                  // sit beside the crosshair (not on it), on the side with more room
                  const want = cx > width / 2 ? cx - w - 10 : cx + 10;
                  const left = Math.min(Math.max(4, want), Math.max(4, width - w - 4));
                  return { left, width: w };
                })(),
              ]}>
              <Text style={s.tipDate}>{longDay(data[sel].date)}</Text>
              <View style={s.tipRow}>
                <View style={[s.tipKey, { backgroundColor: C.visitors }]} />
                <Text style={s.tipLabel}>Visitors</Text>
                <Text style={s.tipValue}>{fmt(data[sel].visitors)}</Text>
              </View>
              <View style={s.tipRow}>
                <View style={[s.tipKey, { backgroundColor: C.newUsers }]} />
                <Text style={s.tipLabel}>New sign-ups</Text>
                <Text style={s.tipValue}>{fmt(data[sel].new_users)}</Text>
              </View>
              <View style={s.tipRow}>
                <View style={[s.tipKey, { backgroundColor: 'transparent' }]} />
                <Text style={s.tipLabel}>App opens</Text>
                <Text style={s.tipValue}>{fmt(data[sel].opens)}</Text>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {view === 'chart' && (
        <Text style={s.hint}>
          {sel !== null ? (
            <Text onPress={() => setSelected(null)} style={{ color: A.indigo, fontWeight: '700' }}>
              Clear selection
            </Text>
          ) : (
            'Touch or drag across the chart to see each day'
          )}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 14, height: 3, borderRadius: 2 },
  legendDash: { flexDirection: 'row', gap: 2, width: 14 },
  legendDashSeg: { width: 6, height: 3, borderRadius: 2 },
  legendText: { color: A.text, fontSize: 12, fontWeight: '600' },
  viewToggle: { flexDirection: 'row', backgroundColor: A.soft, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: A.border },
  viewBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  viewBtnOn: { backgroundColor: A.card, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  viewText: { fontSize: 11.5, color: A.muted, fontWeight: '700' },
  viewTextOn: { color: A.title },

  emptyOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingBottom: PAD.bottom },
  emptyText: { color: A.muted, fontSize: 12.5, fontWeight: '600', backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },

  tooltip: {
    position: 'absolute',
    top: 0,
    backgroundColor: A.card,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: A.border,
    shadowColor: '#172B4D',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    gap: 3,
  },
  tipDate: { color: A.title, fontSize: 11.5, fontWeight: '800', marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipKey: { width: 8, height: 8, borderRadius: 4 },
  tipLabel: { flex: 1, color: A.text, fontSize: 11.5 },
  tipValue: { color: A.title, fontSize: 12, fontWeight: '800' },

  hint: { color: A.muted, fontSize: 11, textAlign: 'center', marginTop: 4 },

  table: { borderWidth: 1, borderColor: A.border, borderRadius: 10, overflow: 'hidden' },
  tr: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: A.divider },
  thRow: { backgroundColor: A.soft },
  th: { flex: 1, color: A.muted, fontSize: 11, fontWeight: '800', textAlign: 'right', textTransform: 'uppercase' },
  td: { flex: 1, color: A.text, fontSize: 12.5, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tdStrong: { color: A.title, fontWeight: '800' },
});
