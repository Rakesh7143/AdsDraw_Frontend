// Builds the self-contained HTML page for one mini game (engine + game code + config),
// loaded into a WebView. Keep in sync with page() in games/build.js.
import {
  GAME_CODE, GAME_CODE_3D, GAME_CSS, GAME_ENGINE, GAME_KIT3D, GAME_ROAD, GAME_SHELL, GAME_THREE, GAME_USES_ROAD,
} from './bundle.generated';

export type CoinToken = { id: number; at: number; value: number };

export type GameConfig = {
  name: string;
  goal: string;
  stage: number;
  sound: boolean;
  /** bonus coin tokens chosen by the server for this play */
  plan: CoinToken[];
  map?: string;
  /** status-bar height so the HUD clears the notch */
  topInset?: number;
  /** 3D quality: simple = the player's "Simple graphics" switch (locks Low);
   *  tier = last tier the FPS monitor settled on for this phone (0 Low, 1 Medium, 2 High) */
  gfx?: { simple: boolean; tier?: number };
};

const put = (s: string, key: string, value: string) => s.split(key).join(value);

/** JSON that is safe to place inside a <script> tag (and inside injected JavaScript). */
const BS = String.fromCharCode(92); // backslash
const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).split('<').join(BS + 'u003c').split(LS).join(BS + 'u2028').split(PS).join(BS + 'u2029');

export function hasGame(slug: string) {
  return typeof GAME_CODE[slug] === 'string';
}

export function buildGameHtml(slug: string, config: GameConfig): string {
  let html = GAME_SHELL;
  html = put(html, '/*CSS*/', GAME_CSS);
  html = put(html, '/*CONFIG*/', scriptJson(config));
  html = put(html, '/*ENGINE*/', GAME_ENGINE);
  html = put(html, '/*ROAD*/', GAME_USES_ROAD.includes(slug) ? GAME_ROAD : '');
  // 3D version first (three.js + toolkit + game). If WebGL is missing on the phone it does
  // nothing, and the 2D game below starts instead.
  const code3d = GAME_CODE_3D[slug];
  html = put(html, '/*THREE*/', code3d ? GAME_THREE : '');
  html = put(html, '/*KIT*/', code3d ? GAME_KIT3D : '');
  html = put(html, '/*GAME3D*/', code3d ?? '');
  html = put(html, '/*GAME*/', GAME_CODE[slug] ?? '');
  return html;
}
