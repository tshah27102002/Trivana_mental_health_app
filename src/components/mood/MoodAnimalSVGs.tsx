/**
 * Cute Animal SVG Mood Icons — Kawaii Edition
 * Bold, vibrant, highly visible at all sizes.
 * Each animal has a thick outline, expressive face, and mood-matching color palette.
 * Theme: Positivity + Cute Animal Features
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

interface MoodAnimalIconProps {
  moodValue: number;
  size?: number;
}

// ─── Animal metadata ────────────────────────────────────────────────────────
const MOOD_ANIMALS: Record<number, { animal: string; label: string }> = {
  1:  { animal: 'puppy',     label: 'Sad Puppy' },
  2:  { animal: 'kitten',    label: 'Worried Kitten' },
  3:  { animal: 'koala',     label: 'Sleepy Koala' },
  4:  { animal: 'hedgehog',  label: 'Unsure Hedgehog' },
  5:  { animal: 'bunny',     label: 'Calm Bunny' },
  6:  { animal: 'panda',     label: 'Content Panda' },
  7:  { animal: 'otter',     label: 'Happy Otter' },
  8:  { animal: 'fox',       label: 'Cheerful Fox' },
  9:  { animal: 'penguin',   label: 'Dancing Penguin' },
  10: { animal: 'owl',       label: 'Starry Owl' },
};

export const getMoodAnimal = (value: number) =>
  MOOD_ANIMALS[value] || { animal: 'bunny', label: 'Calm Bunny' };

// Shared stroke width for bold outlines
const S = 2;
const OUTLINE = '#2D2D3F';

// ─── 1: Sad Puppy — droopy ears, teary eyes, warm brown ─────────────────────
const SadPuppy = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="puppy_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FECACA" />
        <Stop offset="1" stopColor="#FCA5A5" />
      </SvgLinearGradient>
    </Defs>
    {/* Background circle */}
    <Circle cx="40" cy="40" r="38" fill="url(#puppy_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Droopy left ear */}
    <Ellipse cx="20" cy="30" rx="10" ry="16" fill="#C68B59" stroke={OUTLINE} strokeWidth={S}
      transform="rotate(-15 20 30)" />
    {/* Droopy right ear */}
    <Ellipse cx="60" cy="30" rx="10" ry="16" fill="#C68B59" stroke={OUTLINE} strokeWidth={S}
      transform="rotate(15 60 30)" />
    {/* Face */}
    <Circle cx="40" cy="42" r="22" fill="#E8C49A" stroke={OUTLINE} strokeWidth={S} />
    {/* Inner face / muzzle */}
    <Ellipse cx="40" cy="48" rx="14" ry="10" fill="#F5E0C3" />
    {/* Eyes — big, round, sad */}
    <Ellipse cx="32" cy="38" rx="5" ry="6" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="48" cy="38" rx="5" ry="6" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="33" cy="40" r="3" fill="#5D4037" />
    <Circle cx="49" cy="40" r="3" fill="#5D4037" />
    <Circle cx="34" cy="38" r="1.2" fill="#FFFFFF" />
    <Circle cx="50" cy="38" r="1.2" fill="#FFFFFF" />
    {/* Sad brows */}
    <Path d="M26 33 Q30 30 35 33" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    <Path d="M45 33 Q50 30 54 33" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Nose */}
    <Ellipse cx="40" cy="46" rx="4" ry="3" fill="#8D6E63" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Sad mouth */}
    <Path d="M34 52 Q40 48 46 52" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Tear drops */}
    <Path d="M28 42 Q27 48 29 50" stroke="#60A5FA" strokeWidth={2} fill="#93C5FD" strokeLinecap="round" />
    <Path d="M52 42 Q51 48 53 50" stroke="#60A5FA" strokeWidth={2} fill="#93C5FD" strokeLinecap="round" />
  </Svg>
);

// ─── 2: Worried Kitten — curled, big scared eyes, grey-pink ─────────────────
const WorriedKitten = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="kitten_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FED7AA" />
        <Stop offset="1" stopColor="#FDBA74" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#kitten_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Pointy left ear */}
    <Path d="M18 28 L10 8 L28 22 Z" fill="#B0BEC5" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    <Path d="M19 26 L14 12 L26 22 Z" fill="#F8BBD0" />
    {/* Pointy right ear */}
    <Path d="M62 28 L70 8 L52 22 Z" fill="#B0BEC5" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    <Path d="M61 26 L66 12 L54 22 Z" fill="#F8BBD0" />
    {/* Face */}
    <Circle cx="40" cy="42" r="22" fill="#CFD8DC" stroke={OUTLINE} strokeWidth={S} />
    {/* Muzzle */}
    <Ellipse cx="40" cy="48" rx="12" ry="8" fill="#ECEFF1" />
    {/* HUGE worried eyes */}
    <Ellipse cx="31" cy="38" rx="7" ry="8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="49" cy="38" rx="7" ry="8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="33" cy="40" r="4" fill="#455A64" />
    <Circle cx="51" cy="40" r="4" fill="#455A64" />
    <Circle cx="34" cy="38" r="1.5" fill="#FFFFFF" />
    <Circle cx="52" cy="38" r="1.5" fill="#FFFFFF" />
    {/* Worried brows */}
    <Path d="M24 30 L33 33" stroke={OUTLINE} strokeWidth={2.5} strokeLinecap="round" />
    <Path d="M56 30 L47 33" stroke={OUTLINE} strokeWidth={2.5} strokeLinecap="round" />
    {/* Tiny pink nose */}
    <Ellipse cx="40" cy="46" rx="3" ry="2.5" fill="#F48FB1" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Tiny worried mouth */}
    <Path d="M36 52 Q40 50 44 52" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Whiskers */}
    <Path d="M16 42 L28 44" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M16 48 L28 47" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M64 42 L52 44" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M64 48 L52 47" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
  </Svg>
);

// ─── 3: Sleepy Koala — heavy lids, Z's, cozy grey ──────────────────────────
const SleepyKoala = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="koala_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FEF08A" />
        <Stop offset="1" stopColor="#FDE047" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#koala_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Round fluffy ears */}
    <Circle cx="16" cy="28" r="12" fill="#9E9E9E" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="16" cy="28" r="7" fill="#E0E0E0" />
    <Circle cx="64" cy="28" r="12" fill="#9E9E9E" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="64" cy="28" r="7" fill="#E0E0E0" />
    {/* Face */}
    <Circle cx="40" cy="42" r="22" fill="#BDBDBD" stroke={OUTLINE} strokeWidth={S} />
    {/* Dark eye patches */}
    <Ellipse cx="32" cy="38" rx="8" ry="7" fill="#9E9E9E" />
    <Ellipse cx="48" cy="38" rx="8" ry="7" fill="#9E9E9E" />
    {/* Closed sleepy eyes — happy curves */}
    <Path d="M27 39 Q32 42 37 39" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M43 39 Q48 42 53 39" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Big oval nose */}
    <Ellipse cx="40" cy="48" rx="6" ry="4.5" fill="#616161" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Sleepy smile */}
    <Path d="M36 54 Q40 57 44 54" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    {/* Z's floating */}
    <G opacity={0.9}>
      <Path d="M56 16 L62 16 L56 22 L62 22" stroke="#F59E0B" strokeWidth={2.5} fill="none"
        strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M64 8 L69 8 L64 13 L69 13" stroke="#F59E0B" strokeWidth={2} fill="none"
        strokeLinecap="round" strokeLinejoin="round" />
    </G>
    {/* Blush */}
    <Circle cx="26" cy="48" r="4" fill="#F8BBD0" opacity={0.5} />
    <Circle cx="54" cy="48" r="4" fill="#F8BBD0" opacity={0.5} />
  </Svg>
);

// ─── 4: Unsure Hedgehog — cautious, squiggly mouth ─────────────────────────
const UnsureHedgehog = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="hedge_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D4D4D8" />
        <Stop offset="1" stopColor="#A1A1AA" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#hedge_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Spikes — bold triangles radiating from top */}
    <G>
      <Path d="M18 34 L8 18 L24 28 Z" fill="#8D6E63" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M26 28 L18 10 L32 22 Z" fill="#A1887F" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M34 24 L30 4 L40 18 Z" fill="#8D6E63" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M42 24 L40 2 L48 18 Z" fill="#A1887F" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M50 24 L52 6 L56 20 Z" fill="#8D6E63" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M56 28 L62 10 L62 26 Z" fill="#A1887F" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M60 34 L72 18 L64 32 Z" fill="#8D6E63" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
    </G>
    {/* Face / belly — cream colored */}
    <Ellipse cx="40" cy="46" rx="22" ry="20" fill="#EFEBE9" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — slightly worried */}
    <Ellipse cx="32" cy="40" rx="5" ry="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="48" cy="40" rx="5" ry="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="33" cy="41" r="3" fill="#4E342E" />
    <Circle cx="49" cy="41" r="3" fill="#4E342E" />
    <Circle cx="34" cy="39.5" r="1.2" fill="#FFFFFF" />
    <Circle cx="50" cy="39.5" r="1.2" fill="#FFFFFF" />
    {/* One brow raised */}
    <Path d="M27 34 L34 35" stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" />
    <Path d="M46 36 L53 34" stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" />
    {/* Nose */}
    <Circle cx="40" cy="47" r="3.5" fill="#5D4037" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Unsure squiggly mouth */}
    <Path d="M32 54 Q36 52 40 54 Q44 56 48 54" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
  </Svg>
);

// ─── 5: Calm Bunny — neutral, sitting, soft white-pink ──────────────────────
const CalmBunny = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="bunny_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D1FAE5" />
        <Stop offset="1" stopColor="#A7F3D0" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#bunny_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Long ears */}
    <Ellipse cx="28" cy="14" rx="7" ry="18" fill="#F5F5F5" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="28" cy="14" rx="4" ry="14" fill="#FFB6C1" />
    <Ellipse cx="52" cy="14" rx="7" ry="18" fill="#F5F5F5" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="52" cy="14" rx="4" ry="14" fill="#FFB6C1" />
    {/* Face */}
    <Circle cx="40" cy="44" r="22" fill="#FAFAFA" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — calm, gentle */}
    <Ellipse cx="33" cy="40" rx="4.5" ry="5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="47" cy="40" rx="4.5" ry="5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="34" cy="41" r="2.8" fill="#424242" />
    <Circle cx="48" cy="41" r="2.8" fill="#424242" />
    <Circle cx="35" cy="39.5" r="1.2" fill="#FFFFFF" />
    <Circle cx="49" cy="39.5" r="1.2" fill="#FFFFFF" />
    {/* Nose */}
    <Ellipse cx="40" cy="48" rx="3" ry="2.5" fill="#F48FB1" stroke={OUTLINE} strokeWidth={1.2} />
    {/* Neutral smile — Y mouth */}
    <Path d="M40 50.5 L40 53" stroke={OUTLINE} strokeWidth={1.5} strokeLinecap="round" />
    <Path d="M36 55 Q40 57 44 55" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    {/* Whiskers */}
    <Path d="M14 44 L28 46" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M14 50 L28 49" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M66 44 L52 46" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    <Path d="M66 50 L52 49" stroke={OUTLINE} strokeWidth={1.2} strokeLinecap="round" />
    {/* Blush */}
    <Circle cx="24" cy="50" r="4" fill="#FBBF24" opacity={0.3} />
    <Circle cx="56" cy="50" r="4" fill="#FBBF24" opacity={0.3} />
  </Svg>
);

// ─── 6: Content Panda — gentle smile, bamboo, green accent ──────────────────
const ContentPanda = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="panda_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#BBF7D0" />
        <Stop offset="1" stopColor="#86EFAC" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#panda_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Ears — black */}
    <Circle cx="18" cy="22" r="10" fill="#1A1A2E" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="62" cy="22" r="10" fill="#1A1A2E" stroke={OUTLINE} strokeWidth={S} />
    {/* Face */}
    <Circle cx="40" cy="42" r="23" fill="#FAFAFA" stroke={OUTLINE} strokeWidth={S} />
    {/* Eye patches — bold black */}
    <Ellipse cx="30" cy="38" rx="9" ry="8" fill="#1A1A2E" />
    <Ellipse cx="50" cy="38" rx="9" ry="8" fill="#1A1A2E" />
    {/* Eyes inside patches */}
    <Ellipse cx="30" cy="38" rx="4.5" ry="5" fill="#FFFFFF" />
    <Ellipse cx="50" cy="38" rx="4.5" ry="5" fill="#FFFFFF" />
    <Circle cx="31" cy="39" r="2.5" fill="#1A1A2E" />
    <Circle cx="51" cy="39" r="2.5" fill="#1A1A2E" />
    <Circle cx="32" cy="37.5" r="1" fill="#FFFFFF" />
    <Circle cx="52" cy="37.5" r="1" fill="#FFFFFF" />
    {/* Nose */}
    <Ellipse cx="40" cy="47" rx="4" ry="3" fill="#424242" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Content smile */}
    <Path d="M34 52 Q40 58 46 52" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Circle cx="22" cy="48" r="4.5" fill="#F9A8D4" opacity={0.5} />
    <Circle cx="58" cy="48" r="4.5" fill="#F9A8D4" opacity={0.5} />
    {/* Tiny bamboo leaf */}
    <G transform="translate(58, 56)">
      <Rect x="0" y="0" width="4" height="14" rx="2" fill="#22C55E" stroke={OUTLINE} strokeWidth={1} />
      <Ellipse cx="8" cy="4" rx="6" ry="3" fill="#4ADE80" stroke={OUTLINE} strokeWidth={0.8}
        transform="rotate(-20 8 4)" />
    </G>
  </Svg>
);

// ─── 7: Happy Otter — floating, grinning, water theme ───────────────────────
const HappyOtter = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="otter_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#BFDBFE" />
        <Stop offset="1" stopColor="#93C5FD" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#otter_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Water waves at bottom */}
    <Path d="M2 62 Q12 56 22 62 Q32 68 42 62 Q52 56 62 62 Q72 68 78 62"
      stroke="#60A5FA" strokeWidth={2.5} fill="none" strokeLinecap="round" opacity={0.6} />
    {/* Round ears */}
    <Circle cx="20" cy="28" r="7" fill="#A1887F" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="20" cy="28" r="4" fill="#D7CCC8" />
    <Circle cx="60" cy="28" r="7" fill="#A1887F" stroke={OUTLINE} strokeWidth={S} />
    <Circle cx="60" cy="28" r="4" fill="#D7CCC8" />
    {/* Face */}
    <Circle cx="40" cy="40" r="22" fill="#A1887F" stroke={OUTLINE} strokeWidth={S} />
    {/* Cream muzzle area */}
    <Ellipse cx="40" cy="46" rx="14" ry="10" fill="#EFEBE9" />
    {/* Eyes — happy, bright */}
    <Ellipse cx="32" cy="36" rx="5" ry="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="48" cy="36" rx="5" ry="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="33" cy="37" r="3" fill="#3E2723" />
    <Circle cx="49" cy="37" r="3" fill="#3E2723" />
    <Circle cx="34" cy="35.5" r="1.3" fill="#FFFFFF" />
    <Circle cx="50" cy="35.5" r="1.3" fill="#FFFFFF" />
    {/* Nose */}
    <Ellipse cx="40" cy="44" rx="4" ry="3" fill="#5D4037" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Big happy grin */}
    <Path d="M32 50 Q40 58 48 50" stroke={OUTLINE} strokeWidth={2} fill="#F48FB1" strokeLinecap="round" />
    {/* Blush */}
    <Circle cx="24" cy="44" r="4" fill="#FFAB91" opacity={0.5} />
    <Circle cx="56" cy="44" r="4" fill="#FFAB91" opacity={0.5} />
    {/* Raised paws */}
    <Ellipse cx="18" cy="54" rx="5" ry="3.5" fill="#A1887F" stroke={OUTLINE} strokeWidth={1.5}
      transform="rotate(-20 18 54)" />
    <Ellipse cx="62" cy="54" rx="5" ry="3.5" fill="#A1887F" stroke={OUTLINE} strokeWidth={1.5}
      transform="rotate(20 62 54)" />
  </Svg>
);

// ─── 8: Cheerful Fox — bright orange, bushy tail hint ───────────────────────
const CheerfulFox = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="fox_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E9D5FF" />
        <Stop offset="1" stopColor="#D8B4FE" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#fox_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Pointy ears */}
    <Path d="M18 30 L8 6 L30 24 Z" fill="#FF8A65" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    <Path d="M20 28 L12 10 L28 24 Z" fill="#FFE0B2" />
    <Path d="M62 30 L72 6 L50 24 Z" fill="#FF8A65" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    <Path d="M60 28 L68 10 L52 24 Z" fill="#FFE0B2" />
    {/* Face */}
    <Circle cx="40" cy="42" r="22" fill="#FF8A65" stroke={OUTLINE} strokeWidth={S} />
    {/* White face mask / cheeks */}
    <Path d="M40 30 Q22 42 32 56 Q40 62 48 56 Q58 42 40 30 Z" fill="#FFFFFF" />
    {/* Eyes — happy squint */}
    <Ellipse cx="32" cy="38" rx="4.5" ry="5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="48" cy="38" rx="4.5" ry="5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="33" cy="39" r="2.8" fill="#4E342E" />
    <Circle cx="49" cy="39" r="2.8" fill="#4E342E" />
    <Circle cx="34" cy="37.5" r="1.2" fill="#FFFFFF" />
    <Circle cx="50" cy="37.5" r="1.2" fill="#FFFFFF" />
    {/* Nose */}
    <Circle cx="40" cy="46" r="3.5" fill="#212121" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Happy open smile */}
    <Path d="M34 52 Q40 58 46 52" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Happy closed-eye marks */}
    <Path d="M28 35 Q30 34 32 35" stroke={OUTLINE} strokeWidth={1} fill="none" strokeLinecap="round" />
    <Path d="M48 35 Q50 34 52 35" stroke={OUTLINE} strokeWidth={1} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Circle cx="24" cy="46" r="4.5" fill="#FF8A65" opacity={0.5} />
    <Circle cx="56" cy="46" r="4.5" fill="#FF8A65" opacity={0.5} />
    {/* Sparkle stars */}
    <G transform="translate(10, 14)" opacity={0.8}>
      <Path d="M0 4 L2 0 L4 4 L8 2 L4 4 L6 8 L4 4 L0 6 Z" fill="#FBBF24" />
    </G>
    <G transform="translate(62, 14)" opacity={0.8}>
      <Path d="M0 4 L2 0 L4 4 L8 2 L4 4 L6 8 L4 4 L0 6 Z" fill="#FBBF24" />
    </G>
  </Svg>
);

// ─── 9: Dancing Penguin — wings up, jumping, pure joy ───────────────────────
const DancingPenguin = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="penguin_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FBCFE8" />
        <Stop offset="1" stopColor="#F9A8D4" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#penguin_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Body */}
    <Ellipse cx="40" cy="48" rx="18" ry="20" fill="#334155" stroke={OUTLINE} strokeWidth={S} />
    {/* White belly */}
    <Ellipse cx="40" cy="50" rx="12" ry="16" fill="#F1F5F9" />
    {/* Left wing up */}
    <Path d="M22 42 L8 26 L10 32 L6 28 L16 40 Z" fill="#334155" stroke={OUTLINE} strokeWidth={1.5}
      strokeLinejoin="round" />
    {/* Right wing up */}
    <Path d="M58 42 L72 26 L70 32 L74 28 L64 40 Z" fill="#334155" stroke={OUTLINE} strokeWidth={1.5}
      strokeLinejoin="round" />
    {/* Head */}
    <Circle cx="40" cy="28" r="16" fill="#334155" stroke={OUTLINE} strokeWidth={S} />
    {/* White face */}
    <Ellipse cx="40" cy="30" rx="11" ry="10" fill="#F1F5F9" />
    {/* Excited eyes */}
    <Ellipse cx="34" cy="28" rx="4" ry="4.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="46" cy="28" rx="4" ry="4.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="35" cy="28" r="2.5" fill="#1E293B" />
    <Circle cx="47" cy="28" r="2.5" fill="#1E293B" />
    <Circle cx="36" cy="27" r="1" fill="#FFFFFF" />
    <Circle cx="48" cy="27" r="1" fill="#FFFFFF" />
    {/* Orange beak */}
    <Path d="M36 34 L40 40 L44 34 Z" fill="#FB923C" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
    {/* Huge grin */}
    <Path d="M34 38 Q40 43 46 38" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Orange feet */}
    <Path d="M32 66 L28 72 L36 70 Z" fill="#FB923C" stroke={OUTLINE} strokeWidth={1.2} strokeLinejoin="round" />
    <Path d="M48 66 L44 72 L52 70 Z" fill="#FB923C" stroke={OUTLINE} strokeWidth={1.2} strokeLinejoin="round" />
    {/* Sparkles — excitement */}
    <G transform="translate(14, 10)" opacity={0.9}>
      <Path d="M0 3 L1.5 0 L3 3 L6 1.5 L3 3 L4.5 6 L3 3 L0 4.5 Z" fill="#FBBF24" />
    </G>
    <G transform="translate(58, 8)" opacity={0.9}>
      <Path d="M0 3 L1.5 0 L3 3 L6 1.5 L3 3 L4.5 6 L3 3 L0 4.5 Z" fill="#FBBF24" />
    </G>
    <G transform="translate(38, 4)" opacity={0.7}>
      <Path d="M0 2 L1 0 L2 2 L4 1 L2 2 L3 4 L2 2 L0 3 Z" fill="#F472B6" />
    </G>
    {/* Blush */}
    <Circle cx="28" cy="34" r="3.5" fill="#FDA4AF" opacity={0.5} />
    <Circle cx="52" cy="34" r="3.5" fill="#FDA4AF" opacity={0.5} />
  </Svg>
);

// ─── 10: Starry Owl — heart eyes, stars, wings out, magical ─────────────────
const StarryOwl = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <SvgLinearGradient id="owl_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#C4B5FD" />
        <Stop offset="1" stopColor="#A78BFA" />
      </SvgLinearGradient>
    </Defs>
    <Circle cx="40" cy="40" r="38" fill="url(#owl_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Wings spread out */}
    <Path d="M16 44 Q4 32 6 18 Q10 28 14 24 Q8 34 16 40 Z" fill="#7E57C2"
      stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
    <Path d="M64 44 Q76 32 74 18 Q70 28 66 24 Q72 34 64 40 Z" fill="#7E57C2"
      stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
    {/* Ear tufts */}
    <Path d="M24 22 L16 4 L32 18 Z" fill="#9575CD" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    <Path d="M56 22 L64 4 L48 18 Z" fill="#9575CD" stroke={OUTLINE} strokeWidth={S} strokeLinejoin="round" />
    {/* Body */}
    <Ellipse cx="40" cy="48" rx="20" ry="18" fill="#9575CD" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly chevrons */}
    <Path d="M32 42 L40 48 L48 42" stroke="#CE93D8" strokeWidth={1.5} fill="none" strokeLinecap="round" />
    <Path d="M34 48 L40 54 L46 48" stroke="#CE93D8" strokeWidth={1.5} fill="none" strokeLinecap="round" />
    <Path d="M36 54 L40 58 L44 54" stroke="#CE93D8" strokeWidth={1.2} fill="none" strokeLinecap="round" />
    {/* Head */}
    <Circle cx="40" cy="30" r="18" fill="#9575CD" stroke={OUTLINE} strokeWidth={S} />
    {/* Eye circles — big white rings */}
    <Circle cx="31" cy="30" r="10" fill="#EDE7F6" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="49" cy="30" r="10" fill="#EDE7F6" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Heart eyes ❤️ */}
    <Path d="M27 28 Q27 24 31 24 Q35 24 35 28 Q35 32 31 36 Q27 32 27 28 Z"
      fill="#EC407A" stroke={OUTLINE} strokeWidth={1.2} />
    <Path d="M45 28 Q45 24 49 24 Q53 24 53 28 Q53 32 49 36 Q45 32 45 28 Z"
      fill="#EC407A" stroke={OUTLINE} strokeWidth={1.2} />
    {/* Heart eye shines */}
    <Circle cx="30" cy="27" r="1.5" fill="#FFC1CC" opacity={0.7} />
    <Circle cx="48" cy="27" r="1.5" fill="#FFC1CC" opacity={0.7} />
    {/* Beak */}
    <Path d="M36 36 L40 42 L44 36 Z" fill="#FFB74D" stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
    {/* Happy smile */}
    <Path d="M34 42 Q40 46 46 42" stroke={OUTLINE} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Circle cx="22" cy="38" r="4" fill="#F8BBD0" opacity={0.6} />
    <Circle cx="58" cy="38" r="4" fill="#F8BBD0" opacity={0.6} />
    {/* Stars around — magical sparkles */}
    <G transform="translate(4, 8)" opacity={0.9}>
      <Path d="M0 5 L2.5 0 L5 5 L10 2.5 L5 5 L7.5 10 L5 5 L0 7.5 Z" fill="#FBBF24" />
    </G>
    <G transform="translate(66, 6)" opacity={0.9}>
      <Path d="M0 4 L2 0 L4 4 L8 2 L4 4 L6 8 L4 4 L0 6 Z" fill="#FBBF24" />
    </G>
    <G transform="translate(8, 56)" opacity={0.7}>
      <Path d="M0 3 L1.5 0 L3 3 L6 1.5 L3 3 L4.5 6 L3 3 L0 4.5 Z" fill="#FDE68A" />
    </G>
    <G transform="translate(64, 54)" opacity={0.7}>
      <Path d="M0 2 L1 0 L2 2 L4 1 L2 2 L3 4 L2 2 L0 3 Z" fill="#FDE68A" />
    </G>
  </Svg>
);

// ─── Main component ─────────────────────────────────────────────────────────

const ANIMAL_RENDERERS: Record<number, React.FC<{ size: number }>> = {
  1:  SadPuppy,
  2:  WorriedKitten,
  3:  SleepyKoala,
  4:  UnsureHedgehog,
  5:  CalmBunny,
  6:  ContentPanda,
  7:  HappyOtter,
  8:  CheerfulFox,
  9:  DancingPenguin,
  10: StarryOwl,
};

const MoodAnimalIcon: React.FC<MoodAnimalIconProps> = ({ moodValue, size = 40 }) => {
  const Renderer = ANIMAL_RENDERERS[moodValue] || CalmBunny;
  return <Renderer size={size} />;
};

export default MoodAnimalIcon;
