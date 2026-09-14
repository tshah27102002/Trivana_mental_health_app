# Vana Chat UI Redesign

**Date:** 2026-04-13  
**Screen:** `src/screens/chat/RAGChatScreen.tsx`  
**Status:** Approved — ready for implementation planning

---

## Goal

Bring the Vana chat screen up to a professional, industry-level standard consistent with the rest of the app's indigo/purple brand. The redesign covers every visible layer: header, chat background, message bubbles, input bar, animations, and empty state.

---

## Design Decisions (Visual Companion Session)

| Decision | Chosen | Notes |
|---|---|---|
| Design direction | A — Warm & Light | Clean light background, purple accents, caring tone |
| Header style | C — Frosted Pill | Floating glass pill on soft gradient; premium feel |
| Input bar | A — Floating Pill | Elevated pill with focus glow, quick chips above |
| Message bubbles | B — Tinted Lavender | Lavender AI bubbles, purple gradient user bubbles |

---

## Screen Structure

One file owns all changes: `RAGChatScreen.tsx`. No new screens or navigators are needed. Supporting animation values and layout constants are defined inline within the component (no new service files).

---

## 1. Screen Background

- Color: `#F8F7FF` — near-white with a barely-perceptible purple tint
- Applied as the root container background so the entire screen (behind keyboard, behind header) stays on-brand

---

## 2. Header — Frosted Pill

### Gradient backdrop
- Covers the full header area including the safe-area top inset
- Gradient: `linear(160deg, #EEF2FF 0%, #F5F3FF 100%)`
- Padding: `useSafeAreaInsets().top` so content clears the status bar

### Frosted glass pill (inside backdrop)
- Background: `rgba(255, 255, 255, 0.75)`
- Border: `1px solid rgba(255, 255, 255, 0.9)`
- Border-radius: `16px`
- Shadow: `0 4px 16px rgba(99, 102, 241, 0.12)`
- Blur effect: `@react-native-community/blur` is **not** installed. Use `rgba(255, 255, 255, 0.88)` solid background on both platforms — the gradient backdrop still produces the frosted look without true blur. If blur is added later, it's a drop-in replacement.
- Horizontal padding: `14px`; vertical padding: `10px`

### Pill contents (left → right)
1. **Avatar** — 36×36px circle, gradient `#6366F1→#8B5CF6`, ✦ symbol in white `17px`, `box-shadow: 0 4px 10px rgba(99,102,241,0.40)`
2. **Text block**
   - Title: "Vana", `700` weight, `15px`, `#1E1B4B`
   - Subtitle: "AI Wellness Coach · Ready", `10px`, `500` weight, `#6366F1`
3. **LIVE badge** (right-aligned) — `"LIVE"` label, `10px` bold white, gradient `#6366F1→#8B5CF6`, `border-radius: 10px`, `padding: 4px 8px`

### Status bar
- `barStyle="dark-content"` — icons are dark on the light gradient

### Back button
- Positioned absolutely top-left inside the gradient backdrop (outside the pill)
- Size: `40×40px` touchable, `hitSlop: { top:12, bottom:12, left:12, right:12 }`
- Icon: left chevron or `←`, `#6366F1`

---

## 3. Message Bubbles — Tinted Lavender

### Vana (AI) bubbles
- Background: `#EDEAFF`
- Border: `1px solid #DDD6FE`
- Text color: `#3730A3`
- Font: `14px`, line-height `1.55`
- Corner radii: `18 18 18 4` px — flat bottom-left hugs avatar side
- No shadow (border provides enough definition)

### User bubbles
- Background: gradient `135deg, #6366F1→#8B5CF6`
- Text color: `#FFFFFF`
- Font: `14px`, line-height `1.55`
- Corner radii: `18 18 4 18` px — flat bottom-right
- Shadow: `0 4px 14px rgba(99, 102, 241, 0.38)`

### Avatar
- 28×28px circle, gradient `#6366F1→#8B5CF6`, ✦ `13px` white, shadow `0 2px 8px rgba(99,102,241,0.35)`
- Rendered only on the **first** message of each consecutive Vana group; subsequent messages in the same group get `width:28px` invisible spacer (keeps text alignment consistent)
- Avatar floats at `flex-end` (bottom of the bubble group column)

### Bubble grouping logic
- Messages from the same sender sent within **60 seconds** of each other are grouped
- Grouped messages: `4px` vertical gap between them
- New group (different sender or >60s gap): `12px` gap above

### Typing indicator
- Shown while `isLoading` / waiting for Vana response
- Renders as a Vana bubble with three animated dots
- Animation: staggered opacity pulse — dot 1 leads, dot 2 offset `+150ms`, dot 3 offset `+300ms`; each cycles `0.4→1.0→0.4` over `1.2s`, `Easing.inOut(Easing.ease)`
- Dot size: `7×7px`, color: `#A78BFA`

### Date separators
- Thin `1px #EDE9FE` horizontal rule with the date label centred (e.g. "Today", "Yesterday", "Apr 12")
- Date label: `10px`, `500` weight, `#A78BFA`
- Inserted between messages when the calendar date changes

### Message bubble entrance animation
- Each new bubble (from either sender): `opacity 0→1`, `translateY 8→0`
- `Animated.spring`: tension `120`, friction `8`

---

## 4. Input Bar — Floating Pill

### Idle state
- Container: white, `border-radius: 28px`, `border: 1.5px solid #E8E4FF`, `shadow: 0 4px 16px rgba(99,102,241,0.10)`
- Placeholder text: "Ask Vana anything…", `#9CA3AF`
- Right side: mic icon button (`🎤`) in `32×32px` circle `#E8E4FF` bg — visible when input is empty

### Quick-action chips (above pill)
- Horizontally scrollable row (no scrollbar): Sleep, Mood, Activity, Breathing, Gratitude
- Each chip: `#EDE9FE` bg, `border-radius: 20px`, `padding: 5px 10px`, `10px #6366F1 600-weight` text, leading emoji
- Tapping a chip inserts a pre-filled prompt into the input: e.g. "Sleep" → "How was my sleep lately?"

### Focused state (keyboard open)
- Border animates to `2px solid #6366F1` — `Animated.timing`, `200ms`, ease-out
- Shadow deepens to `0 4px 20px rgba(99,102,241,0.18)`
- Quick chips: `Animated.timing opacity 1→0, translateY 0→-8`, `200ms` — they slide up and disappear
- Input expands vertically up to 5 lines; beyond that the TextInput scrolls internally (`scrollEnabled={true}`, `maxHeight` capped)
- Character counter appears at 350 / 500 characters: right-aligned below pill, `10px #9CA3AF` — format: "350 / 500"

### Send button
- Appears in place of mic icon when input has ≥1 character
- `Animated.spring scale: 0→1` on first character (tension `180`, friction `12`)
- Size: `34×34px` circle, gradient `#6366F1→#8B5CF6`, `↑` arrow white `16px 700-weight`, shadow `0 4px 12px rgba(99,102,241,0.45)`
- Mic icon spring-exits (`scale 1→0`) as send button spring-enters

### Keyboard avoidance
- `KeyboardAvoidingView` wraps the full screen; `behavior="padding"` on iOS, `behavior="height"` on Android
- The input bar (chips + pill) lifts with the keyboard — chat list auto-scrolls to the last message

### On blur (keyboard dismissed)
- Chips animate back in: `opacity 0→1, translateY -8→0`, `200ms`
- Border returns to idle style, `200ms`

---

## 5. Empty State

Shown when `messages.length === 0`:

- Centred layout, vertically offset slightly above centre (feels intentional, not accidentally empty)
- 64px gradient avatar circle (✦ white `28px`)
- Heading: "Hi, I'm Vana 👋", `22px 700-weight #1E1B4B`
- Sub-text: "Your personal wellness companion.", `14px #6B7280`
- Three tappable suggestion chips stacked vertically (full-width), each with a leading emoji:
  - "How am I doing?" 
  - "I'm feeling anxious"
  - "Help me relax"
- Chip style: `#EDEAFF` bg, `#DDD6FE` border, `#3730A3` text, `border-radius: 12px`, `padding: 12px 16px`
- Tapping a chip populates the input and submits immediately

---

## 6. Color Reference

| Token | Hex | Usage |
|---|---|---|
| Primary | `#6366F1` | Borders focused, subtitle, chips text, icons |
| Primary dark | `#3730A3` | Vana bubble text |
| Gradient end | `#8B5CF6` | Gradient second stop |
| Lavender bg | `#EDEAFF` | Vana bubble fill, suggestion chips |
| Lavender border | `#DDD6FE` | Vana bubble border |
| Screen bg | `#F8F7FF` | Root background |
| Header bg start | `#EEF2FF` | Gradient backdrop |
| Header bg end | `#F5F3FF` | Gradient backdrop |
| Text primary | `#1E1B4B` | Titles |
| Text body | `#1F2937` | General body text |
| Placeholder | `#9CA3AF` | Input placeholder, counter |
| Dot accent | `#A78BFA` | Date separators, typing dots |

---

## 7. What Does NOT Change

- Chat logic, message processing, RAG pipeline — untouched
- `HybridChatService`, `DataContextBuilder`, `OnDeviceRAGService` — untouched
- Navigation stack — untouched
- Rewards / probes integration — untouched

---

## 8. Dependencies

- `react-native-linear-gradient` — already in project (used in other screens)
- `react-native-safe-area-context` — already in project
- `@react-native-community/blur` — **not installed, not required**. Pill uses solid `rgba(255,255,255,0.88)` instead.
- **No new npm packages required.** All dependencies (`react-native-linear-gradient`, `react-native-safe-area-context`) are already installed.

---

## Out of Scope

- Dark mode — not in scope for this redesign (app is light-only)
- Swipe-to-reply, message reactions, media attachments
- Push notifications or background message polling
