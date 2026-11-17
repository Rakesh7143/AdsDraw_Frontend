// Original icon art for the 7 mini games, drawn in code (react-native-svg): no image files.
// Each icon is a rounded "app icon" tile with a tiny scene from the game, on a 64 x 64 grid.
import React from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

type Art = { sky: [string, string]; scene: React.ReactNode };

const INK = '#1B1D26';

const ART: Record<string, Art> = {
  // buggy on a dune under a low sun
  'dune-drift-derby': {
    sky: ['#2FB4FF', '#FFE7A8'],
    scene: (
      <>
        <Circle cx={49} cy={15} r={7} fill="#FFF6C2" />
        <Path d="M0 43 Q16 33 32 41 T64 37 V64 H0Z" fill="#F7C25A" />
        <Path d="M0 53 Q20 46 40 52 T64 50 V64 H0Z" fill="#E59A2F" />
        <Path d="M25 33 L28 22 H40 L42 33" stroke="#2B2F3A" strokeWidth={2.6} strokeLinejoin="round" fill="none" />
        <Circle cx={34} cy={28} r={3.6} fill="#FFFFFF" />
        <Path d="M13 42 L20 32 H41 L51 38 V44 H13Z" fill="#FF5A1F" />
        <Path d="M20 32 H41 L45 35 H18Z" fill="#FF8A3D" />
        <Rect x={10} y={29} width={8} height={2.6} rx={1.3} fill="#FFD54A" />
        <Circle cx={21} cy={47} r={7.5} fill={INK} />
        <Circle cx={21} cy={47} r={3} fill="#C9CED9" />
        <Circle cx={45} cy={47} r={7.5} fill={INK} />
        <Circle cx={45} cy={47} r={3} fill="#C9CED9" />
        <Path d="M4 50 H10 M2 55 H9" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" />
      </>
    ),
  },
  // motorbike and rider at speed on a night road
  'throttle-trail': {
    sky: ['#FF5E7E', '#6A1B9A'],
    scene: (
      <>
        <Rect x={0} y={50} width={64} height={14} fill="#2A2440" />
        <Path d="M6 57 H16 M28 57 H38 M50 57 H60" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" />
        <Path d="M3 26 H15 M1 33 H11 M5 40 H13" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={21} cy={45} r={7.5} fill="none" stroke={INK} strokeWidth={4} />
        <Circle cx={47} cy={45} r={7.5} fill="none" stroke={INK} strokeWidth={4} />
        <Path d="M21 45 L29 34 H41 L47 45" stroke="#FFD54A" strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <Path d="M27 35 Q34 28 43 34 L41 37 H28Z" fill="#35F0FF" />
        <Path d="M29 33 L35 21 L42 25 L37 34Z" fill="#232A3B" />
        <Path d="M38 26 L46 31" stroke="#232A3B" strokeWidth={3.4} strokeLinecap="round" />
        <Circle cx={38} cy={18} r={5.4} fill="#FFD54A" />
        <Path d="M38.5 16.5 H43.4 V19.5 H38.5Z" fill="#1B1340" />
      </>
    ),
  },
  // bat striking a ball
  'sixer-storm': {
    sky: ['#2BB35A', '#0B4F6C'],
    scene: (
      <>
        <Path d="M0 50 H64 V64 H0Z" fill="#0A3F57" fillOpacity={0.55} />
        <G rotation={38} originX={30} originY={34}>
          <Rect x={25} y={8} width={11} height={32} rx={4} fill="#F4C987" />
          <Rect x={25} y={8} width={4} height={32} rx={2} fill="#FFE2B0" />
          <Rect x={28.5} y={39} width={4} height={16} rx={2} fill="#7A4F24" />
          <Rect x={27.5} y={50} width={6} height={5} rx={2} fill="#4A2E12" />
        </G>
        <Circle cx={47} cy={18} r={8} fill="#E5382D" />
        <Path d="M41 14 Q47 19 53 14 M41 22 Q47 17 53 22" stroke="#FFFFFF" strokeWidth={1.5} fill="none" />
        <Path d="M33 12 L35 7 M38 20 L33 22 M40 8 L42 4" stroke="#FFD54A" strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  // round bird gliding between clouds
  'feather-glide': {
    sky: ['#1E8CFF', '#C9EEFF'],
    scene: (
      <>
        <Ellipse cx={14} cy={16} rx={10} ry={4.5} fill="#FFFFFF" fillOpacity={0.9} />
        <Ellipse cx={50} cy={50} rx={13} ry={5} fill="#FFFFFF" fillOpacity={0.85} />
        <Path d="M0 64 L6 44 L14 64Z M52 0 L58 16 L64 0Z" fill="#5B6B86" />
        <Path d="M19 36 L8 30 L11 40Z" fill="#FF8A1E" />
        <Circle cx={31} cy={34} r={13.5} fill="#FFB400" />
        <Ellipse cx={31} cy={40} rx={8.5} ry={6} fill="#FFE49A" />
        <Path d="M22 33 Q14 20 30 25 Q35 31 27 36Z" fill="#FF7A1A" />
        <Circle cx={37} cy={29} r={4.8} fill="#FFFFFF" />
        <Circle cx={38.4} cy={29} r={2.2} fill="#1B1340" />
        <Path d="M43 32 L54 35.5 L43 39Z" fill="#FF4D2E" />
      </>
    ),
  },
  // ball dropping into a hoop
  'hoop-blitz': {
    sky: ['#FF8A2B', '#5B21B6'],
    scene: (
      <>
        <Rect x={16} y={7} width={32} height={22} rx={3.5} fill="#FFFFFF" />
        <Rect x={25} y={14} width={14} height={11} rx={1.5} fill="none" stroke="#E5382D" strokeWidth={2} />
        <Path d="M22 31 L26 44 H38 L42 31 M27 31 L29 44 M32 31 V44 M37 31 L35 44 M24 37 H40" stroke="#FFFFFF" strokeWidth={1.5} fill="none" />
        <Ellipse cx={32} cy={31} rx={11.5} ry={3.2} fill="none" stroke="#FF3D2E" strokeWidth={3} />
        <Circle cx={45} cy={49} r={10} fill="#FF8A1E" />
        <Path d="M35 49 H55 M45 39 V59 M38 42 Q45 49 38 56 M52 42 Q45 49 52 56" stroke="#7A3A0A" strokeWidth={1.5} fill="none" />
        <Path d="M12 50 L17 46 M10 57 L16 56" stroke="#FFD54A" strokeWidth={2.2} strokeLinecap="round" />
      </>
    ),
  },
  // tower of blocks with one more dropping in
  'block-summit': {
    sky: ['#3ACBFF', '#3550D6'],
    scene: (
      <>
        <Rect x={12} y={46} width={38} height={11} rx={3} fill="#FFD54A" />
        <Rect x={12} y={46} width={38} height={3.4} rx={1.7} fill="#FFFFFF" fillOpacity={0.45} />
        <Rect x={17} y={34} width={33} height={11} rx={3} fill="#FF6FA3" />
        <Rect x={17} y={34} width={33} height={3.4} rx={1.7} fill="#FFFFFF" fillOpacity={0.45} />
        <Rect x={22} y={22} width={28} height={11} rx={3} fill="#7BDB5A" />
        <Rect x={22} y={22} width={28} height={3.4} rx={1.7} fill="#FFFFFF" fillOpacity={0.45} />
        <Rect x={27} y={6} width={25} height={10} rx={3} fill="#FFFFFF" />
        <Path d="M31 18 V20 M39.5 18 V20 M48 18 V20" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={2} strokeLinecap="round" />
        <Rect x={6} y={57} width={52} height={3} rx={1.5} fill="#1B2A6B" fillOpacity={0.6} />
      </>
    ),
  },
  // rocket ship among the stars
  'star-sweep': {
    sky: ['#8B45F5', '#0B1038'],
    scene: (
      <>
        <Circle cx={10} cy={12} r={1.4} fill="#FFFFFF" />
        <Circle cx={54} cy={10} r={1.8} fill="#FFFFFF" />
        <Circle cx={8} cy={40} r={1.2} fill="#FFFFFF" />
        <Circle cx={56} cy={34} r={1.2} fill="#FFFFFF" />
        <Circle cx={20} cy={24} r={1} fill="#FFFFFF" />
        <Circle cx={52} cy={54} r={9} fill="#35C2FF" fillOpacity={0.85} />
        <Ellipse cx={52} cy={54} rx={14} ry={3.2} fill="none" stroke="#BFE9FF" strokeWidth={1.6} />
        <G rotation={-20} originX={30} originY={32}>
          <Path d="M26 42 L30 57 L34 42Z" fill="#FFB02E" />
          <Path d="M28 42 L30 51 L32 42Z" fill="#FFF3A0" />
          <Path d="M23 35 L14 46 L24 43Z M37 35 L46 46 L36 43Z" fill="#FF4D6D" />
          <Path d="M30 9 Q39 22 37 42 H23 Q21 22 30 9Z" fill="#F4F6FB" />
          <Path d="M30 9 Q34.5 15 36 21 H24 Q25.5 15 30 9Z" fill="#FF4D6D" />
          <Circle cx={30} cy={29} r={4.2} fill="#35C2FF" stroke="#2B2F3A" strokeWidth={1.4} />
        </G>
      </>
    ),
  },
};

type Props = { slug: string; size?: number };

/** Icon tile for a game. Unknown slugs get a plain gradient tile. */
export default function GameIcon({ slug, size = 56 }: Props) {
  const art = ART[slug];
  const sky = art?.sky ?? ['#5E72E4', '#2B3F8A'];
  const id = `gi-${slug}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky[0]} />
          <Stop offset="1" stopColor={sky[1]} />
        </LinearGradient>
        <ClipPath id={`${id}-clip`}>
          <Rect x={0} y={0} width={64} height={64} rx={15} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id}-clip)`}>
        <Rect x={0} y={0} width={64} height={64} fill={`url(#${id}-sky)`} />
        {art?.scene}
        {/* glossy top light */}
        <Path d="M0 0 H64 V20 Q32 30 0 20Z" fill="#FFFFFF" fillOpacity={0.12} />
      </G>
      <Rect x={1} y={1} width={62} height={62} rx={14.5} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2} />
    </Svg>
  );
}
