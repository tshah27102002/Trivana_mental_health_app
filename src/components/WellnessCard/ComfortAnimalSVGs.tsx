/**
 * Comfort Animal SVGs for Wellness Cards
 * 5 cute, calming animals mapped to card types.
 * Uses react-native-svg with soft pastel palettes and bold outlines.
 */

import React from 'react';
import Svg, {
  Path,
  Circle,
  Ellipse,
  G,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Rect,
} from 'react-native-svg';

export type ComfortAnimalType = 'bear' | 'cat' | 'owl' | 'deer' | 'turtle' | 'bunny' | 'elephant' | 'butterfly' | 'fox' | 'puppy';

const S = 2;
const OUTLINE = '#3D3D50';

// ─── Hugging Bear — grounding ──────────────────────────────────────────────
export const HuggingBear = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="bear_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FDE8D0" />
        <Stop offset="1" stopColor="#F5C89A" />
      </SvgLinearGradient>
      <SvgLinearGradient id="bear_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#C4956A" />
        <Stop offset="1" stopColor="#A87B52" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#bear_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Round ears */}
    <Circle cx="30" cy="28" r="12" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="30" cy="28" r="6" fill="#E8C4A0" />
    <Circle cx="90" cy="28" r="12" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="90" cy="28" r="6" fill="#E8C4A0" />
    {/* Head */}
    <Ellipse cx="60" cy="48" rx="28" ry="24" fill="url(#bear_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Muzzle */}
    <Ellipse cx="60" cy="54" rx="14" ry="10" fill="#E8C4A0" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Nose */}
    <Ellipse cx="60" cy="51" rx="4" ry="3" fill="#3D3D50" />
    {/* Eyes — closed, happy */}
    <Path d="M46 42 Q50 46 54 42" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M66 42 Q70 46 74 42" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="42" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="78" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Smile */}
    <Path d="M53 57 Q60 63 67 57" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Body */}
    <Ellipse cx="60" cy="82" rx="24" ry="20" fill="url(#bear_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly patch */}
    <Ellipse cx="60" cy="84" rx="14" ry="12" fill="#E8C4A0" />
    {/* Hugging arms */}
    <Path d="M36 74 Q28 82 34 94 Q38 98 42 92" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    <Path d="M84 74 Q92 82 86 94 Q82 98 78 92" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Heart between paws */}
    <Path d="M55 88 Q55 84 58 84 Q60 84 60 87 Q60 84 62 84 Q65 84 65 88 Q65 92 60 96 Q55 92 55 88Z"
      fill="#FF8A8A" stroke={OUTLINE} strokeWidth={1.2} />
    {/* Feet */}
    <Ellipse cx="48" cy="100" rx="8" ry="5" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="72" cy="100" rx="8" ry="5" fill="#B8845A" stroke={OUTLINE} strokeWidth={S} />
  </Svg>
);

// ─── Meditating Cat — breathing ────────────────────────────────────────────
export const MeditatingCat = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="cat_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E0E7FF" />
        <Stop offset="1" stopColor="#C7D2FE" />
      </SvgLinearGradient>
      <SvgLinearGradient id="cat_fur" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#9CA3C2" />
        <Stop offset="1" stopColor="#7B82A8" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#cat_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Pointed ears */}
    <Path d="M32 30 L24 10 L44 24 Z" fill="#9CA3C2" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M34 28 L28 14 L42 26 Z" fill="#E8B4C8" />
    <Path d="M88 30 L96 10 L76 24 Z" fill="#9CA3C2" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M86 28 L92 14 L78 26 Z" fill="#E8B4C8" />
    {/* Head */}
    <Ellipse cx="60" cy="40" rx="28" ry="22" fill="url(#cat_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — serene, closed */}
    <Path d="M44 38 Q48 42 52 38" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M68 38 Q72 42 76 38" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Nose */}
    <Path d="M58 44 L60 47 L62 44 Z" fill="#E8A0B8" stroke={OUTLINE} strokeWidth={1} />
    {/* Whiskers */}
    <Path d="M20 42 L42 44" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M18 48 L42 47" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M100 42 L78 44" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M102 48 L78 47" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    {/* Smile */}
    <Path d="M55 48 Q60 52 65 48" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    {/* Body — sitting cross-legged */}
    <Ellipse cx="60" cy="78" rx="26" ry="22" fill="url(#cat_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly */}
    <Ellipse cx="60" cy="80" rx="16" ry="14" fill="#D0D5E8" />
    {/* Paws — folded in meditation pose */}
    <Ellipse cx="44" cy="88" rx="8" ry="5" fill="#9CA3C2" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="76" cy="88" rx="8" ry="5" fill="#9CA3C2" stroke={OUTLINE} strokeWidth={S} />
    {/* Sparkles around — zen */}
    <Path d="M22 60 L24 56 L26 60 L24 64 Z" fill="#FFD700" opacity={0.6} />
    <Path d="M94 56 L96 52 L98 56 L96 60 Z" fill="#FFD700" opacity={0.6} />
    <Path d="M58 14 L60 10 L62 14 L60 18 Z" fill="#FFD700" opacity={0.6} />
    {/* Tail curled */}
    <Path d="M86 80 Q98 74 96 88 Q94 98 86 96" fill="none" stroke="#7B82A8" strokeWidth={3.5} strokeLinecap="round" />
  </Svg>
);

// ─── Journaling Owl — gratitude ────────────────────────────────────────────
export const JournalingOwl = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="owl_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FEF3C7" />
        <Stop offset="1" stopColor="#FDE68A" />
      </SvgLinearGradient>
      <SvgLinearGradient id="owl_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#92714A" />
        <Stop offset="1" stopColor="#7A5C38" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#owl_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Ear tufts */}
    <Path d="M34 26 L28 8 L42 22 Z" fill="#92714A" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M86 26 L92 8 L78 22 Z" fill="#92714A" stroke={OUTLINE} strokeWidth={S} />
    {/* Body */}
    <Ellipse cx="60" cy="68" rx="30" ry="32" fill="url(#owl_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly feather pattern */}
    <Ellipse cx="60" cy="72" rx="18" ry="22" fill="#C4A370" />
    <Path d="M50 64 Q60 58 70 64" stroke="#A88B58" strokeWidth={1} fill="none" />
    <Path d="M48 72 Q60 66 72 72" stroke="#A88B58" strokeWidth={1} fill="none" />
    <Path d="M50 80 Q60 74 70 80" stroke="#A88B58" strokeWidth={1} fill="none" />
    {/* Face disc */}
    <Ellipse cx="60" cy="42" rx="28" ry="22" fill="#C4A370" stroke={OUTLINE} strokeWidth={S} />
    {/* Eye rings */}
    <Circle cx="48" cy="40" r="10" fill="#FFF8E7" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="72" cy="40" r="10" fill="#FFF8E7" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — one winking */}
    <Circle cx="48" cy="40" r="4" fill={OUTLINE} />
    <Circle cx="48" cy="38" r="1.5" fill="white" />
    <Path d="M66 40 Q72 44 78 40" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Beak */}
    <Path d="M57 46 L60 52 L63 46 Z" fill="#E8944A" stroke={OUTLINE} strokeWidth={1.2} />
    {/* Wing holding pencil */}
    <Path d="M30 62 Q22 70 28 82 Q32 88 36 80" fill="#7A5C38" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Pencil */}
    <Rect x="20" y="72" width="18" height="4" rx="1" fill="#FFD54F" stroke={OUTLINE} strokeWidth={1}
      transform="rotate(-30 29 74)" />
    <Path d="M18 78 L16 82 L22 80 Z" fill="#F48FB1" stroke={OUTLINE} strokeWidth={0.8}
      transform="rotate(-30 19 80)" />
    {/* Other wing */}
    <Path d="M90 62 Q98 70 92 82 Q88 88 84 80" fill="#7A5C38" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Feet */}
    <Path d="M48 98 L44 104 M48 98 L48 104 M48 98 L52 104" stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" />
    <Path d="M72 98 L68 104 M72 98 L72 104 M72 98 L76 104" stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

// ─── Cheerful Deer — affirmation ───────────────────────────────────────────
export const CheerfulDeer = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="deer_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FCE4EC" />
        <Stop offset="1" stopColor="#F8BBD0" />
      </SvgLinearGradient>
      <SvgLinearGradient id="deer_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D4A574" />
        <Stop offset="1" stopColor="#B8865A" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#deer_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Antlers */}
    <Path d="M38 28 L34 12 M34 12 L28 8 M34 12 L30 4" stroke="#8B6B4A" strokeWidth={3} fill="none" strokeLinecap="round" />
    <Path d="M82 28 L86 12 M86 12 L92 8 M86 12 L90 4" stroke="#8B6B4A" strokeWidth={3} fill="none" strokeLinecap="round" />
    {/* Ears */}
    <Ellipse cx="30" cy="34" rx="8" ry="12" fill="#D4A574" stroke={OUTLINE} strokeWidth={S} transform="rotate(-15 30 34)" />
    <Ellipse cx="30" cy="34" rx="4" ry="8" fill="#F0C8A8" transform="rotate(-15 30 34)" />
    <Ellipse cx="90" cy="34" rx="8" ry="12" fill="#D4A574" stroke={OUTLINE} strokeWidth={S} transform="rotate(15 90 34)" />
    <Ellipse cx="90" cy="34" rx="4" ry="8" fill="#F0C8A8" transform="rotate(15 90 34)" />
    {/* Head */}
    <Ellipse cx="60" cy="44" rx="24" ry="20" fill="url(#deer_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Face patch */}
    <Ellipse cx="60" cy="50" rx="12" ry="10" fill="#F0D4B8" />
    {/* Eyes — big, sparkly */}
    <Circle cx="48" cy="42" r="6" fill={OUTLINE} />
    <Circle cx="48" cy="40" r="2.5" fill="white" />
    <Circle cx="50" cy="43" r="1" fill="white" />
    <Circle cx="72" cy="42" r="6" fill={OUTLINE} />
    <Circle cx="72" cy="40" r="2.5" fill="white" />
    <Circle cx="74" cy="43" r="1" fill="white" />
    {/* Nose */}
    <Ellipse cx="60" cy="52" rx="4" ry="3" fill="#3D3D50" />
    {/* Smile */}
    <Path d="M53 56 Q60 62 67 56" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="40" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="80" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Body */}
    <Ellipse cx="60" cy="82" rx="24" ry="20" fill="url(#deer_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Spots */}
    <Circle cx="50" cy="76" r="3" fill="#F0D4B8" opacity={0.6} />
    <Circle cx="70" cy="78" r="2.5" fill="#F0D4B8" opacity={0.6} />
    <Circle cx="56" cy="86" r="2" fill="#F0D4B8" opacity={0.6} />
    {/* Legs */}
    <Rect x="44" y="96" width="6" height="12" rx="3" fill="#B8865A" stroke={OUTLINE} strokeWidth={S} />
    <Rect x="70" y="96" width="6" height="12" rx="3" fill="#B8865A" stroke={OUTLINE} strokeWidth={S} />
    {/* Flower */}
    <Circle cx="94" cy="70" r="4" fill="#FF9EB1" />
    <Circle cx="90" cy="66" r="3" fill="#FFB3C1" />
    <Circle cx="98" cy="66" r="3" fill="#FFB3C1" />
    <Circle cx="94" cy="62" r="3" fill="#FFB3C1" />
    <Circle cx="94" cy="67" r="2" fill="#FFE082" />
  </Svg>
);

// ─── Curious Turtle — educational ──────────────────────────────────────────
export const CuriousTurtle = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="turtle_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D1FAE5" />
        <Stop offset="1" stopColor="#A7F3D0" />
      </SvgLinearGradient>
      <SvgLinearGradient id="shell" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#6DBF8B" />
        <Stop offset="1" stopColor="#4A9968" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#turtle_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Shell */}
    <Ellipse cx="60" cy="68" rx="32" ry="26" fill="url(#shell)" stroke={OUTLINE} strokeWidth={S} />
    {/* Shell pattern */}
    <Path d="M60 42 L60 94" stroke="#3D8B5A" strokeWidth={1.5} opacity={0.4} />
    <Path d="M28 68 L92 68" stroke="#3D8B5A" strokeWidth={1.5} opacity={0.4} />
    <Path d="M36 50 L84 86" stroke="#3D8B5A" strokeWidth={1.2} opacity={0.3} />
    <Path d="M36 86 L84 50" stroke="#3D8B5A" strokeWidth={1.2} opacity={0.3} />
    {/* Shell highlight */}
    <Ellipse cx="52" cy="58" rx="8" ry="6" fill="#88D4A4" opacity={0.5} />
    <Ellipse cx="68" cy="78" rx="7" ry="5" fill="#88D4A4" opacity={0.5} />
    {/* Head */}
    <Ellipse cx="60" cy="36" rx="16" ry="14" fill="#7EC89A" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — curious, wide */}
    <Circle cx="52" cy="34" r="5" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="53" cy="33" r="2.5" fill={OUTLINE} />
    <Circle cx="54" cy="32" r="1" fill="white" />
    <Circle cx="68" cy="34" r="5" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="69" cy="33" r="2.5" fill={OUTLINE} />
    <Circle cx="70" cy="32" r="1" fill="white" />
    {/* Smile */}
    <Path d="M54 40 Q60 45 66 40" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="46" cy="38" rx="4" ry="2.5" fill="#F5A5A5" opacity={0.4} />
    <Ellipse cx="74" cy="38" rx="4" ry="2.5" fill="#F5A5A5" opacity={0.4} />
    {/* Front legs */}
    <Ellipse cx="34" cy="82" rx="8" ry="6" fill="#7EC89A" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="86" cy="82" rx="8" ry="6" fill="#7EC89A" stroke={OUTLINE} strokeWidth={S} />
    {/* Back legs */}
    <Ellipse cx="38" cy="92" rx="6" ry="5" fill="#7EC89A" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="82" cy="92" rx="6" ry="5" fill="#7EC89A" stroke={OUTLINE} strokeWidth={S} />
    {/* Tail */}
    <Path d="M60 94 Q58 100 62 98" fill="#7EC89A" stroke={OUTLINE} strokeWidth={1.5} strokeLinecap="round" />
    {/* Book */}
    <Rect x="42" y="18" width="16" height="12" rx="1" fill="#FFF8E1" stroke={OUTLINE} strokeWidth={1.2} transform="rotate(-8 50 24)" />
    <Path d="M50 19 L50 29" stroke={OUTLINE} strokeWidth={0.8} transform="rotate(-8 50 24)" />
    <Path d="M44 22 L48 22 M52 22 L56 22 M44 25 L48 25 M52 25 L56 25" stroke="#999" strokeWidth={0.6} transform="rotate(-8 50 24)" />
    {/* Question mark — curious */}
    <Path d="M86 24 Q90 18 86 14 Q82 10 78 14" stroke="#FFB74D" strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Circle cx="78" cy="18" r="1.5" fill="#FFB74D" />
  </Svg>
);

// ─── Cozy Bunny — comfort ───────────────────────────────────────────────────
export const CozyBunny = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="bunny_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#EDE7F6" />
        <Stop offset="1" stopColor="#D1C4E9" />
      </SvgLinearGradient>
      <SvgLinearGradient id="bunny_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#F3E5F5" />
        <Stop offset="1" stopColor="#E1BEE7" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#bunny_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Left ear */}
    <Ellipse cx="42" cy="22" rx="9" ry="20" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="42" cy="22" rx="5" ry="14" fill="#F8BBD0" />
    {/* Right ear */}
    <Ellipse cx="78" cy="22" rx="9" ry="20" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="78" cy="22" rx="5" ry="14" fill="#F8BBD0" />
    {/* Head */}
    <Ellipse cx="60" cy="48" rx="26" ry="22" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — closed happy arcs */}
    <Path d="M46 44 Q50 48 54 44" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M66 44 Q70 48 74 44" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Nose */}
    <Ellipse cx="60" cy="53" rx="3" ry="2" fill="#F48FB1" />
    {/* Blush */}
    <Ellipse cx="44" cy="52" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="76" cy="52" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Smile */}
    <Path d="M54 57 Q60 62 66 57" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Body — round, hunched/cozy */}
    <Ellipse cx="60" cy="82" rx="26" ry="22" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly */}
    <Ellipse cx="60" cy="85" rx="16" ry="14" fill="#EDE7F6" />
    {/* Tiny paws */}
    <Ellipse cx="40" cy="88" rx="7" ry="5" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="80" cy="88" rx="7" ry="5" fill="url(#bunny_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Cotton tail */}
    <Circle cx="84" cy="95" r="6" fill="white" stroke={OUTLINE} strokeWidth={1} />
    {/* Small heart decoration */}
    <Path d="M56 76 Q56 73 58 73 Q60 73 60 75 Q60 73 62 73 Q64 73 64 76 Q64 79 60 82 Q56 79 56 76Z"
      fill="#CE93D8" stroke={OUTLINE} strokeWidth={1} />
    {/* Sparkle */}
    <Path d="M24 38 L26 34 L28 38 L26 42 Z" fill="#CE93D8" opacity={0.7} />
    <Path d="M90 28 L92 24 L94 28 L92 32 Z" fill="#CE93D8" opacity={0.7} />
  </Svg>
);

// ─── Baby Elephant — gentle ─────────────────────────────────────────────────
export const BabyElephant = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="elephant_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E3F2FD" />
        <Stop offset="1" stopColor="#BBDEFB" />
      </SvgLinearGradient>
      <SvgLinearGradient id="elephant_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#B0BEC5" />
        <Stop offset="1" stopColor="#90A4AE" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#elephant_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Large round left ear */}
    <Ellipse cx="28" cy="52" rx="18" ry="20" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="28" cy="52" rx="12" ry="14" fill="#CFD8DC" />
    {/* Large round right ear */}
    <Ellipse cx="92" cy="52" rx="18" ry="20" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="92" cy="52" rx="12" ry="14" fill="#CFD8DC" />
    {/* Body — chunky, sitting */}
    <Ellipse cx="60" cy="80" rx="28" ry="24" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Head */}
    <Ellipse cx="60" cy="46" rx="24" ry="22" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Trunk — curled up */}
    <Path d="M60 60 Q68 68 72 62 Q76 56 70 50" fill="none" stroke="#90A4AE" strokeWidth={6} strokeLinecap="round" />
    <Path d="M60 60 Q68 68 72 62 Q76 56 70 50" fill="none" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Eyes — big sparkly */}
    <Circle cx="46" cy="42" r="7" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="47" cy="42" r="3.5" fill={OUTLINE} />
    <Circle cx="48" cy="40" r="1.5" fill="white" />
    <Circle cx="74" cy="42" r="7" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="75" cy="42" r="3.5" fill={OUTLINE} />
    <Circle cx="76" cy="40" r="1.5" fill="white" />
    {/* Blush */}
    <Ellipse cx="36" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="84" cy="50" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Stubby legs */}
    <Ellipse cx="44" cy="100" rx="10" ry="7" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="76" cy="100" rx="10" ry="7" fill="url(#elephant_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Small tail */}
    <Path d="M88 80 Q96 76 94 86" fill="none" stroke="#90A4AE" strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

// ─── Glowing Butterfly — transformation ────────────────────────────────────
export const GlowingButterfly = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="butterfly_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E0F2F1" />
        <Stop offset="1" stopColor="#B2DFDB" />
      </SvgLinearGradient>
      <SvgLinearGradient id="butterfly_wing" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#B39DDB" />
        <Stop offset="1" stopColor="#80CBC4" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#butterfly_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Upper left wing */}
    <Ellipse cx="36" cy="48" rx="22" ry="18" fill="url(#butterfly_wing)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-20 36 48)" />
    <Ellipse cx="36" cy="48" rx="14" ry="11" fill="#CE93D8" opacity={0.4} transform="rotate(-20 36 48)" />
    {/* Upper right wing */}
    <Ellipse cx="84" cy="48" rx="22" ry="18" fill="url(#butterfly_wing)" stroke={OUTLINE} strokeWidth={S} transform="rotate(20 84 48)" />
    <Ellipse cx="84" cy="48" rx="14" ry="11" fill="#CE93D8" opacity={0.4} transform="rotate(20 84 48)" />
    {/* Lower left wing */}
    <Ellipse cx="38" cy="70" rx="16" ry="12" fill="url(#butterfly_wing)" stroke={OUTLINE} strokeWidth={S} transform="rotate(15 38 70)" />
    <Ellipse cx="38" cy="70" rx="10" ry="7" fill="#80CBC4" opacity={0.4} transform="rotate(15 38 70)" />
    {/* Lower right wing */}
    <Ellipse cx="82" cy="70" rx="16" ry="12" fill="url(#butterfly_wing)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-15 82 70)" />
    <Ellipse cx="82" cy="70" rx="10" ry="7" fill="#80CBC4" opacity={0.4} transform="rotate(-15 82 70)" />
    {/* Body */}
    <Ellipse cx="60" cy="58" rx="5" ry="16" fill="#7E57C2" stroke={OUTLINE} strokeWidth={S} />
    {/* Head */}
    <Circle cx="60" cy="40" r="7" fill="#7E57C2" stroke={OUTLINE} strokeWidth={S} />
    {/* Face — tiny eyes and smile */}
    <Circle cx="57" cy="39" r="1.5" fill="white" />
    <Circle cx="63" cy="39" r="1.5" fill="white" />
    <Path d="M57 43 Q60 46 63 43" stroke="white" strokeWidth={1.2} fill="none" strokeLinecap="round" />
    {/* Antennae */}
    <Path d="M57 34 Q52 26 48 22" fill="none" stroke={OUTLINE} strokeWidth={1.8} strokeLinecap="round" />
    <Circle cx="48" cy="22" r="2.5" fill="#CE93D8" stroke={OUTLINE} strokeWidth={1} />
    <Path d="M63 34 Q68 26 72 22" fill="none" stroke={OUTLINE} strokeWidth={1.8} strokeLinecap="round" />
    <Circle cx="72" cy="22" r="2.5" fill="#CE93D8" stroke={OUTLINE} strokeWidth={1} />
    {/* Sparkles scattered around wings */}
    <Path d="M18 44 L20 40 L22 44 L20 48 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M96 38 L98 34 L100 38 L98 42 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M22 72 L24 68 L26 72 L24 76 Z" fill="#B39DDB" opacity={0.8} />
    <Path d="M94 68 L96 64 L98 68 L96 72 Z" fill="#B39DDB" opacity={0.8} />
    <Path d="M50 18 L52 14 L54 18 L52 22 Z" fill="#80CBC4" opacity={0.8} />
    <Path d="M66 16 L68 12 L70 16 L68 20 Z" fill="#80CBC4" opacity={0.8} />
  </Svg>
);

// ─── Spirit Fox — whimsical ─────────────────────────────────────────────────
export const SpiritFox = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="fox_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF3E0" />
        <Stop offset="1" stopColor="#FFE0B2" />
      </SvgLinearGradient>
      <SvgLinearGradient id="fox_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFCC80" />
        <Stop offset="1" stopColor="#FFA726" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#fox_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Fluffy tail */}
    <Path d="M82 80 Q100 70 104 88 Q108 104 92 102 Q80 100 82 90" fill="#FFCC80" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    <Ellipse cx="96" cy="98" rx="8" ry="6" fill="white" stroke={OUTLINE} strokeWidth={1} />
    {/* Body */}
    <Ellipse cx="60" cy="80" rx="24" ry="20" fill="url(#fox_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Neck ruff */}
    <Ellipse cx="60" cy="66" rx="18" ry="10" fill="#FFF8E1" stroke={OUTLINE} strokeWidth={S} />
    {/* Head */}
    <Ellipse cx="60" cy="46" rx="24" ry="20" fill="url(#fox_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Left pointed ear */}
    <Path d="M38 30 L30 10 L50 26 Z" fill="#FFA726" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M40 28 L34 14 L48 26 Z" fill="white" />
    {/* Right pointed ear */}
    <Path d="M82 30 L90 10 L70 26 Z" fill="#FFA726" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M80 28 L86 14 L72 26 Z" fill="white" />
    {/* Anime-style eyes */}
    <Circle cx="46" cy="44" r="8" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="47" cy="45" r="5" fill="#F57F17" />
    <Circle cx="47" cy="45" r="3" fill={OUTLINE} />
    <Circle cx="45" cy="42" r="1.8" fill="white" />
    <Circle cx="74" cy="44" r="8" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="75" cy="45" r="5" fill="#F57F17" />
    <Circle cx="75" cy="45" r="3" fill={OUTLINE} />
    <Circle cx="73" cy="42" r="1.8" fill="white" />
    {/* Nose */}
    <Ellipse cx="60" cy="53" rx="4" ry="3" fill="#E91E63" stroke={OUTLINE} strokeWidth={1} />
    {/* Smile */}
    <Path d="M53 57 Q60 62 67 57" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="36" cy="52" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="84" cy="52" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Sparkles */}
    <Path d="M18 40 L20 36 L22 40 L20 44 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M96 24 L98 20 L100 24 L98 28 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M22 68 L24 64 L26 68 L24 72 Z" fill="#FFD700" opacity={0.7} />
    <Path d="M100 56 L102 52 L104 56 L102 60 Z" fill="#FFD700" opacity={0.7} />
    <Path d="M40 104 L42 100 L44 104 L42 108 Z" fill="#FFD700" opacity={0.6} />
    {/* Crescent moon above head */}
    <Path d="M58 16 Q52 12 52 8 Q52 4 58 6 Q54 6 54 10 Q54 14 60 14 Z" fill="#FFD700" />
  </Svg>
);

// ─── Sleepy Puppy — rest ────────────────────────────────────────────────────
export const SleepyPuppy = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="puppy_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF8E1" />
        <Stop offset="1" stopColor="#FFECB3" />
      </SvgLinearGradient>
      <SvgLinearGradient id="puppy_body" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFCC80" />
        <Stop offset="1" stopColor="#FFB74D" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#puppy_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Floppy left ear */}
    <Ellipse cx="32" cy="56" rx="12" ry="18" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-10 32 56)" />
    <Ellipse cx="32" cy="56" rx="7" ry="12" fill="#FFA726" transform="rotate(-10 32 56)" />
    {/* Floppy right ear */}
    <Ellipse cx="88" cy="56" rx="12" ry="18" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} transform="rotate(10 88 56)" />
    <Ellipse cx="88" cy="56" rx="7" ry="12" fill="#FFA726" transform="rotate(10 88 56)" />
    {/* Body */}
    <Ellipse cx="60" cy="84" rx="26" ry="20" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Head */}
    <Ellipse cx="60" cy="50" rx="26" ry="22" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Muzzle */}
    <Ellipse cx="60" cy="57" rx="14" ry="10" fill="#FFE0B2" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Droopy half-open left eye */}
    <Circle cx="46" cy="46" r="6" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="46" cy="47" r="3" fill={OUTLINE} />
    <Circle cx="45" cy="45" r="1.2" fill="white" />
    <Path d="M40 44 Q46 41 52 44" fill="#FFCC80" stroke={OUTLINE} strokeWidth={1.5} strokeLinecap="round" />
    {/* Droopy half-open right eye */}
    <Circle cx="74" cy="46" r="6" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="74" cy="47" r="3" fill={OUTLINE} />
    <Circle cx="73" cy="45" r="1.2" fill="white" />
    <Path d="M68 44 Q74 41 80 44" fill="#FFCC80" stroke={OUTLINE} strokeWidth={1.5} strokeLinecap="round" />
    {/* Nose */}
    <Ellipse cx="60" cy="55" rx="5" ry="3.5" fill="#E91E63" stroke={OUTLINE} strokeWidth={1} />
    {/* Mouth with tiny tongue */}
    <Path d="M54 61 Q60 65 66 61" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    <Ellipse cx="60" cy="64" rx="3.5" ry="2.5" fill="#F48FB1" stroke={OUTLINE} strokeWidth={0.8} />
    {/* Blush */}
    <Ellipse cx="42" cy="56" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="78" cy="56" rx="5" ry="3" fill="#F5A5A5" opacity={0.5} />
    {/* Paws curled */}
    <Ellipse cx="44" cy="98" rx="10" ry="6" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="76" cy="98" rx="10" ry="6" fill="url(#puppy_body)" stroke={OUTLINE} strokeWidth={S} />
    {/* Zzz paths above head */}
    <Path d="M72 24 L78 24 L72 18 L78 18" fill="none" stroke="#B0BEC5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M80 18 L84 18 L80 14 L84 14" fill="none" stroke="#B0BEC5" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M86 14 L89 14 L86 11 L89 11" fill="none" stroke="#B0BEC5" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

// ─── Lookup map ────────────────────────────────────────────────────────────
export const COMFORT_ANIMALS: Record<ComfortAnimalType, {
  Component: React.FC<{ size?: number }>;
  label: string;
}> = {
  bear:      { Component: HuggingBear,      label: 'Hugging Bear' },
  cat:       { Component: MeditatingCat,    label: 'Meditating Cat' },
  owl:       { Component: JournalingOwl,    label: 'Journaling Owl' },
  deer:      { Component: CheerfulDeer,     label: 'Cheerful Deer' },
  turtle:    { Component: CuriousTurtle,    label: 'Curious Turtle' },
  bunny:     { Component: CozyBunny,        label: 'Cozy Bunny' },
  elephant:  { Component: BabyElephant,     label: 'Baby Elephant' },
  butterfly: { Component: GlowingButterfly, label: 'Glowing Butterfly' },
  fox:       { Component: SpiritFox,        label: 'Spirit Fox' },
  puppy:     { Component: SleepyPuppy,      label: 'Sleepy Puppy' },
};

export const getComfortAnimal = (type: ComfortAnimalType) => COMFORT_ANIMALS[type];
