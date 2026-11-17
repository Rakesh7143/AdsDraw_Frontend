// Admin › Games: what users play, their scores and coins, full play history and
// every coins-to-wallet conversion. Read-only.
import { Ionicons } from '@expo/vector-icons';
import { max } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, CardHeader, EmptyState, Initials, inr, SearchBar, SectionLabel, Segmented, SkeletonList, StatTile } from './ui';

type Tab = 'overview' | 'players' | 'plays' | 'conversions';
type Sort = 'coins' | 'earned' | 'plays' | 'recent';

const fmt = (n: any) => Number(n || 0).toLocaleString('en-IN');
const dur = (sec: number) => {
  const m = Math.round((sec || 0) / 60);
  if (m < 1) return `${Math.round(sec || 0)}s`;
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`;
};
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

// ── most-played chart: one measure (plays) per game, so one colour and direct labels ──
function MostPlayedChart({ games }: { games: any[] }) {
  const [width, setWidth] = useState(0);
  const ROW = 34, LABEL = 118, RIGHT = 44;
  const top = max(games, (g) => g.plays as number) || 0;
  const x = scaleLinear().domain([0, Math.max(1, top)]).range([0, Math.max(0, width - LABEL - RIGHT)]);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={games.length * ROW}>
          {games.map((g, i) => {
            const w = x(g.plays), y = i * ROW;
            return (
              <React.Fragment key={g.slug}>
                <SvgText x={0} y={y + ROW / 2 + 4} fontSize={12} fontWeight="700" fill={A.title}>{g.name}</SvgText>
                <Rect x={LABEL} y={y + 8} width={Math.max(0, width - LABEL - RIGHT)} height={ROW - 16} rx={4} fill={A.divider} />
                {g.plays > 0 ? <Rect x={LABEL} y={y + 8} width={Math.max(4, w)} height={ROW - 16} rx={4} fill={A.indigo} /> : null}
                <SvgText x={LABEL + Math.max(4, w) + 8} y={y + ROW / 2 + 4} fontSize={12} fontWeight="800" fill={A.title}>{fmt(g.plays)}</SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

function PlayRow({ p, showUser, last }: { p: any; showUser: boolean; last: boolean }) {
  return (
    <View style={[s.row, !last && s.divider]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.title} numberOfLines={1}>{showUser ? p.user?.name : p.game_name}</Text>
        <Text style={s.sub} numberOfLines={1}>
          {showUser ? `${p.game_name} · ` : ''}Stage {p.stage} · {dur(p.duration)} · {when(p.at)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Text style={s.score}>{fmt(p.score)}</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {p.goal_met ? <Badge label="Goal" tone="success" /> : null}
          {p.coins > 0 ? <Badge label={`+${p.coins}`} tone="warning" /> : null}
        </View>
      </View>
    </View>
  );
}

function CoinRow({ c, last }: { c: any; last: boolean }) {
  const out = c.amount < 0;
  return (
    <View style={[s.row, !last && s.divider]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.title} numberOfLines={1}>{c.user ? c.user.name : c.label}</Text>
        <Text style={s.sub} numberOfLines={1}>
          {[c.user ? `@${c.user.username}` : c.game, when(c.at)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[s.score, { color: out ? A.orange : A.greenDark }]}>{out ? '−' : '+'}{fmt(Math.abs(c.amount))}</Text>
        {c.rupees ? <Text style={s.sub}>{inr(c.rupees)} to wallet</Text> : null}
      </View>
    </View>
  );
}

function More({ show, loading, onPress }: { show: boolean; loading: boolean; onPress: () => void }) {
  if (!show) return null;
  return (
    <Pressable onPress={onPress} style={s.more} disabled={loading}>
      {loading ? <ActivityIndicator color={A.indigo} /> : <Text style={s.moreText}>Load more</Text>}
    </Pressable>
  );
}

/** Paged list loader: resets when `url` changes, appends on loadMore. */
function usePaged(api: AdminApi, url: string, key: string) {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({});
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchPage = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const r = await api(`${url}${url.includes('?') ? '&' : '?'}page=${p}`);
        if (r.ok) {
          setRows((old) => (p === 1 ? r.data[key] || [] : [...old, ...(r.data[key] || [])]));
          setMore(!!r.data.has_more);
          setMeta(r.data);
          setPage(p);
        }
      } finally {
        setLoading(false);
      }
    },
    [api, url, key]
  );
  useEffect(() => {
    fetchPage(1);
  }, [fetchPage]);
  return { rows, meta, more, loading, loadMore: () => fetchPage(page + 1) };
}

// ── player detail sheet ───────────────────────────────────
function PlayerSheet({ api, userId, onClose }: { api: AdminApi; userId: number | null; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    setD(null);
    if (userId === null) return;
    let live = true;
    api(`/api/admin/games/players/${userId}/`).then((r) => live && r.ok && setD(r.data));
    return () => {
      live = false;
    };
  }, [api, userId]);

  return (
    <Sheet visible={userId !== null} onClose={onClose} title={d?.user?.name || 'Player'} subtitle={d ? `@${d.user.username}${d.user.email ? ` · ${d.user.email}` : ''}` : 'Loading…'}>
      {!d ? (
        <ActivityIndicator color={A.indigo} style={{ marginTop: 40 }} />
      ) : (
        <>
          <View style={s.grid}>
            <StatTile style={s.cell} label="Coins now" value={fmt(d.wallet.coins)} icon="ellipse" colors={['#F5A524', '#F5C451']} foot={`${fmt(d.wallet.to_next)} to next ₹${fmt(d.wallet.rupees_per_block)}`} />
            <StatTile style={s.cell} label="Coins earned" value={fmt(d.wallet.lifetime_coins)} icon="trending-up" colors={['#2DCE89', '#2DCECC']} foot={`${d.today.earned}/${d.today.cap} today`} />
            <StatTile style={s.cell} label="Converted" value={inr(d.rupees_converted)} icon="cash" colors={['#5E72E4', '#825EE4']} foot={`${fmt(d.wallet.converted_coins)} coins`} />
            <StatTile style={s.cell} label="Plays" value={fmt(d.totals.plays)} icon="game-controller" colors={['#11CDEF', '#1171EF']} foot={`${dur(d.totals.seconds)} played`} />
          </View>
          <Text style={s.note}>
            Money wallet balance {inr(d.money_balance)} · {d.totals.goals_met} goals met · {d.totals.abandoned} plays quit early ·
            play-time bonus {d.today.bonus_claimed ? 'claimed today' : `${Math.floor(d.today.seconds_played / 60)}/${d.today.bonus_minutes} min today`}
          </Text>

          <SectionLabel title="Scores by game" />
          <AdminCard padded={false}>
            <View style={[s.tr, s.thRow]}>
              <Text style={[s.th, { flex: 2, textAlign: 'left' }]}>Game</Text>
              <Text style={s.th}>Plays</Text><Text style={s.th}>Best</Text><Text style={s.th}>Stage</Text><Text style={s.th}>Coins</Text>
            </View>
            {d.games.map((g: any, i: number) => (
              <View key={g.slug} style={[s.tr, i < d.games.length - 1 && s.divider]}>
                <Text style={[s.td, { flex: 2, textAlign: 'left', color: A.title, fontWeight: '700' }]} numberOfLines={1}>{g.name}</Text>
                <Text style={s.td}>{fmt(g.plays)}</Text>
                <Text style={[s.td, { color: A.title, fontWeight: '800' }]}>{fmt(g.best_score)}</Text>
                <Text style={s.td}>{g.stage}</Text>
                <Text style={[s.td, { color: A.gold, fontWeight: '800' }]}>{fmt(g.coins)}</Text>
              </View>
            ))}
          </AdminCard>

          <SectionLabel title={`Conversions (${d.conversions.length})`} />
          <AdminCard padded={false}>
            {d.conversions.length === 0 ? <EmptyState icon="swap-horizontal-outline" title="No conversions yet" text="Shown when this player turns 1000 coins into wallet money." /> :
              d.conversions.map((c: any, i: number) => <CoinRow key={i} c={c} last={i === d.conversions.length - 1} />)}
          </AdminCard>

          <SectionLabel title="Recent plays" />
          <AdminCard padded={false}>
            {d.plays.length === 0 ? <EmptyState icon="game-controller-outline" title="No finished plays" /> :
              d.plays.map((p: any, i: number) => <PlayRow key={p.id} p={p} showUser={false} last={i === d.plays.length - 1} />)}
          </AdminCard>

          <SectionLabel title="Coin history" />
          <AdminCard padded={false}>
            {d.coins.length === 0 ? <EmptyState icon="ellipse-outline" title="No coins yet" /> :
              d.coins.map((c: any, i: number) => <CoinRow key={i} c={c} last={i === d.coins.length - 1} />)}
          </AdminCard>
        </>
      )}
    </Sheet>
  );
}

// ── tabs ─────────────────────────────────────────────────
function Overview({ api, onOpen }: { api: AdminApi; onOpen: (id: number) => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    api('/api/admin/games/').then((r) => r.ok && setD(r.data));
  }, [api]);
  if (!d) return <SkeletonList rows={5} />;
  const sm = d.summary;
  return (
    <>
      <View style={s.grid}>
        <StatTile style={s.cell} label="Total plays" value={fmt(sm.total_plays)} icon="game-controller" colors={['#5E72E4', '#825EE4']} foot={`${fmt(sm.plays_today)} today`} />
        <StatTile style={s.cell} label="Players" value={fmt(sm.players)} icon="people" colors={['#11CDEF', '#1171EF']} foot={`${fmt(sm.players_today)} today`} />
        <StatTile style={s.cell} label="Coins given" value={fmt(sm.coins_issued)} icon="ellipse" colors={['#F5A524', '#F5C451']} foot={`${fmt(sm.coins_issued_today)} today`} />
        <StatTile style={s.cell} label="Paid to wallets" value={inr(sm.rupees_paid)} icon="cash" colors={['#2DCE89', '#2DCECC']} foot={`${fmt(sm.conversions)} conversions`} />
      </View>
      <AdminCard>
        <CardHeader icon="hourglass-outline" tone="warning" title="Coins not converted yet" subtitle="Held by players right now" />
        <Text style={s.big}>{fmt(sm.coins_outstanding)} coins</Text>
        <Text style={s.note}>
          Worth up to {inr(sm.liability_rupees, 2)} if all of it were converted ({fmt(d.rules.coins_per_block)} coins = ₹{fmt(d.rules.rupees_per_block)}).
          Total time played: {dur(sm.seconds_played)}. Daily limit {d.rules.daily_cap} coins per player, plus {d.rules.playtime_bonus_coins} after {d.rules.playtime_bonus_minutes} minutes of play.
        </Text>
      </AdminCard>

      <SectionLabel title="Most played games" />
      <AdminCard>
        {sm.total_plays === 0 ? <EmptyState icon="game-controller-outline" title="No plays yet" text="Games appear here once users start playing." /> : <MostPlayedChart games={d.games} />}
      </AdminCard>

      <SectionLabel title="Game details" />
      <AdminCard padded={false}>
        {d.games.map((g: any, i: number) => (
          <View key={g.slug} style={[s.row, i < d.games.length - 1 && s.divider]}>
            <View style={s.rank}><Text style={s.rankText}>{i + 1}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.title} numberOfLines={1}>{g.name}</Text>
              <Text style={s.sub} numberOfLines={1}>{fmt(g.plays)} plays ({g.share}%) · {fmt(g.players)} players · {dur(g.seconds)}</Text>
              <Text style={s.sub} numberOfLines={1}>
                Avg {fmt(g.avg_score)} · Best {fmt(g.best_score)}{g.best_by ? ` by ${g.best_by.name}` : ''} · {fmt(g.goals_met)} goals
              </Text>
            </View>
            <Badge label={`${fmt(g.coins)} coins`} tone="warning" />
          </View>
        ))}
      </AdminCard>

      <SectionLabel title="Top coin earners" />
      <AdminCard padded={false}>
        {d.top_players.length === 0 ? <EmptyState icon="trophy-outline" title="Nobody has earned coins yet" /> :
          d.top_players.map((p: any, i: number) => (
            <Pressable key={p.id} onPress={() => onOpen(p.id)} style={({ pressed }) => [s.row, i < d.top_players.length - 1 && s.divider, pressed && { backgroundColor: A.soft }]}>
              <Initials name={p.name} size={38} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.title} numberOfLines={1}>{p.name}</Text>
                <Text style={s.sub} numberOfLines={1}>@{p.username} · holds {fmt(p.coins)} · converted {fmt(p.converted_coins)}</Text>
              </View>
              <Text style={[s.score, { color: A.gold }]}>{fmt(p.lifetime_coins)}</Text>
            </Pressable>
          ))}
      </AdminCard>
    </>
  );
}

function useDebounced(value: string) {
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(value.trim()), 350);
    return () => clearTimeout(t);
  }, [value]);
  return q;
}

function Players({ api, onOpen }: { api: AdminApi; onOpen: (id: number) => void }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('coins');
  const q = useDebounced(search);
  const list = usePaged(api, `/api/admin/games/players/?search=${encodeURIComponent(q)}&sort=${sort}`, 'players');
  return (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, username or email" />
      <View style={{ height: 10 }} />
      <Segmented<Sort> value={sort} onChange={setSort} options={[{ key: 'coins', label: 'Coins' }, { key: 'earned', label: 'Earned' }, { key: 'plays', label: 'Plays' }, { key: 'recent', label: 'Recent' }]} />
      <View style={{ height: 12 }} />
      {list.loading && !list.rows.length ? <SkeletonList rows={5} /> : list.rows.length === 0 ? (
        <AdminCard><EmptyState icon="people-outline" title="No players found" text="Users appear here after their first game." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {list.rows.map((p, i) => (
            <Pressable key={p.id} onPress={() => onOpen(p.id)} style={({ pressed }) => [s.row, i < list.rows.length - 1 && s.divider, pressed && { backgroundColor: A.soft }]}>
              <Initials name={p.name} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.title} numberOfLines={1}>{p.name}</Text>
                <Text style={s.sub} numberOfLines={1}>{fmt(p.plays)} plays · {dur(p.seconds)} · last {when(p.last_played)}</Text>
                {p.favourite ? <Text style={s.sub} numberOfLines={1}>Plays most: {p.favourite.name} ({fmt(p.favourite.plays)}×, best {fmt(p.favourite.best_score)})</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 3 }}>
                <Text style={[s.score, { color: A.gold }]}>{fmt(p.coins)}</Text>
                <Text style={s.sub}>{p.converted_coins > 0 ? `${inr(p.rupees_converted)} paid` : `${fmt(p.lifetime_coins)} earned`}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={A.muted} />
            </Pressable>
          ))}
          <More show={list.more} loading={list.loading} onPress={list.loadMore} />
        </AdminCard>
      )}
    </>
  );
}

function Plays({ api, games }: { api: AdminApi; games: { slug: string; name: string }[] }) {
  const [search, setSearch] = useState('');
  const [game, setGame] = useState('');
  const q = useDebounced(search);
  const list = usePaged(api, `/api/admin/games/plays/?search=${encodeURIComponent(q)}&game=${game}`, 'plays');
  return (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by player" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {[{ slug: '', name: 'All games' }, ...games].map((g) => (
          <Pressable key={g.slug || 'all'} onPress={() => setGame(g.slug)} style={[s.chip, game === g.slug && s.chipOn]}>
            <Text style={[s.chipText, game === g.slug && { color: A.indigo }]}>{g.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {list.loading && !list.rows.length ? <SkeletonList rows={6} /> : list.rows.length === 0 ? (
        <AdminCard><EmptyState icon="time-outline" title="No plays found" /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {list.rows.map((p, i) => <PlayRow key={p.id} p={p} showUser last={i === list.rows.length - 1 && !list.more} />)}
          <More show={list.more} loading={list.loading} onPress={list.loadMore} />
        </AdminCard>
      )}
    </>
  );
}

function Conversions({ api }: { api: AdminApi }) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const list = usePaged(api, `/api/admin/games/conversions/?search=${encodeURIComponent(q)}`, 'conversions');
  return (
    <>
      <View style={s.grid}>
        <StatTile style={s.cell} label="Conversions" value={fmt(list.meta.count)} icon="swap-horizontal" colors={['#5E72E4', '#825EE4']} />
        <StatTile style={s.cell} label="Paid to wallets" value={inr(list.meta.total_rupees)} icon="cash" colors={['#2DCE89', '#2DCECC']} foot={`${fmt(list.meta.total_coins)} coins`} />
      </View>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by player" />
      <View style={{ height: 12 }} />
      {list.loading && !list.rows.length ? <SkeletonList rows={4} /> : list.rows.length === 0 ? (
        <AdminCard><EmptyState icon="swap-horizontal-outline" title="No conversions yet" text="Each time a player turns coins into wallet money it is listed here." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {list.rows.map((c, i) => <CoinRow key={i} c={c} last={i === list.rows.length - 1 && !list.more} />)}
          <More show={list.more} loading={list.loading} onPress={list.loadMore} />
        </AdminCard>
      )}
    </>
  );
}

export default function GamesSection({ api }: { api: AdminApi }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [openId, setOpenId] = useState<number | null>(null);
  const [games, setGames] = useState<{ slug: string; name: string }[]>([]);
  useEffect(() => {
    api('/api/admin/games/').then((r) => r.ok && setGames((r.data.games || []).map((g: any) => ({ slug: g.slug, name: g.name }))));
  }, [api]);

  return (
    <>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[{ key: 'overview', label: 'Overview' }, { key: 'players', label: 'Players' }, { key: 'plays', label: 'Plays' }, { key: 'conversions', label: 'Payouts' }]}
      />
      <View style={{ height: 14 }} />
      {tab === 'overview' ? <Overview api={api} onOpen={setOpenId} /> : null}
      {tab === 'players' ? <Players api={api} onOpen={setOpenId} /> : null}
      {tab === 'plays' ? <Plays api={api} games={games} /> : null}
      {tab === 'conversions' ? <Conversions api={api} /> : null}
      <PlayerSheet api={api} userId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  cell: { flexBasis: '47%', flexGrow: 1 },
  big: { color: A.title, fontSize: 26, fontWeight: '900', marginTop: 4 },
  note: { color: A.muted, fontSize: 12, lineHeight: 17, marginTop: 6 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  title: { color: A.title, fontSize: 14, fontWeight: '800' },
  sub: { color: A.muted, fontSize: 12, marginTop: 1 },
  score: { color: A.title, fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: A.soft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: A.border },
  rankText: { color: A.text, fontWeight: '900', fontSize: 12 },

  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  thRow: { backgroundColor: A.soft, borderBottomWidth: 1, borderBottomColor: A.divider },
  th: { flex: 1, color: A.muted, fontSize: 10.5, fontWeight: '800', textAlign: 'right', textTransform: 'uppercase' },
  td: { flex: 1, color: A.text, fontSize: 12.5, textAlign: 'right', fontVariant: ['tabular-nums'] },

  chips: { gap: 8, paddingVertical: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.card, borderWidth: 1, borderColor: A.border },
  chipOn: { borderColor: A.indigo, backgroundColor: '#EEF0FD' },
  chipText: { color: A.text, fontSize: 12, fontWeight: '700' },

  more: { paddingVertical: 13, alignItems: 'center', borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800', fontSize: 13 },
});
