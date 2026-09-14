# Vana Chat UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `RAGChatScreen.tsx` with a Frosted Pill header on a light gradient, Tinted Lavender AI bubbles, gradient user bubbles, Floating Pill input bar with animated chips, bubble entrance animations, empty state, and date separators.

**Architecture:** All changes are in-place edits to one file: `src/screens/main/RAGChatScreen.tsx` (~1088 lines). New sub-components (`BubbleWrapper`, updated `TypingIndicator`) are defined at module level, above `RAGChatScreen`. No new files. No new npm packages — all deps (`react-native-linear-gradient`, `react-native-safe-area-context`, `react-native-vector-icons`) are already installed.

**Tech Stack:** React Native CLI, `react-native-linear-gradient`, `Animated` API, `react-native-safe-area-context`, `react-native-vector-icons/Ionicons`

---

## File Map

| File | Changes |
|---|---|
| `src/screens/main/RAGChatScreen.tsx` | Header, background, bubbles, typing indicator, input bar, animations, empty state, date separators |

---

### Task 1: Header — Frosted Pill on Light Gradient

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Replace the dark purple gradient header with a light gradient backdrop containing a frosted-glass pill. Change the status bar to `dark-content` icons.

- [ ] **Step 1: Add `StatusBar` to the react-native import**

In `RAGChatScreen.tsx` line 9, change:
```tsx
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
} from 'react-native';
```
to:
```tsx
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
```

- [ ] **Step 2: Replace the header JSX**

Find the comment `{/* ── Header ── */}` (~line 592) and replace the entire `<LinearGradient ... </LinearGradient>` header block (ends at the `</LinearGradient>` after the `moreBtn` TouchableOpacity) with:

```tsx
        {/* ── Status bar ── */}
        <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

        {/* ── Header ── */}
        <LinearGradient
          colors={['#EEF2FF', '#F5F3FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.headerGradientBg, { paddingTop: insets.top + 8 }]}
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Icon name="chevron-back" size={24} color="#6366F1" />
          </TouchableOpacity>

          <View style={styles.frostedPill}>
            <View style={styles.pillAvatarWrapper}>
              <LinearGradient
                colors={['#6366F1', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.pillAvatar}
              >
                <Text style={styles.pillAvatarGlyph}>✦</Text>
              </LinearGradient>
            </View>
            <View style={styles.pillTextBlock}>
              <Text style={styles.pillTitle}>Vana</Text>
              <Text style={styles.pillSubtitle}>AI Wellness Coach · {modelStatusText}</Text>
            </View>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.liveBadge}
            >
              <Text style={styles.liveBadgeText}>LIVE</Text>
            </LinearGradient>
          </View>

          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => setShowRAGDetails(!showRAGDetails)}
            activeOpacity={0.7}
          >
            <Icon name="ellipsis-horizontal" size={20} color="#6366F1" />
          </TouchableOpacity>
        </LinearGradient>
```

- [ ] **Step 3: Replace old header styles and add new ones**

In the `StyleSheet.create({...})` block, find and **delete** these old header styles (they are no longer used):
- `header`
- `headerCenter`
- `headerAvatar`
- `headerAvatarGlyph`
- `headerTitle`
- `headerStatus`
- `statusDot`
- `statusText`

Then update `backBtn` and `moreBtn`, and add the new frosted pill styles. Replace the entire header section (`// ── Header ──` comment block) with:

```tsx
  // ── Header ──────────────────────────────────────────────────────────────
  headerGradientBg: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  frostedPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
    gap: 10,
  },
  pillAvatarWrapper: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.40,
    shadowRadius: 8,
    elevation: 6,
    borderRadius: 18,
  },
  pillAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillAvatarGlyph: {
    fontSize: 17,
    color: '#FFFFFF',
  },
  pillTextBlock: {
    flex: 1,
  },
  pillTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1B4B',
  },
  pillSubtitle: {
    fontSize: 10,
    fontWeight: '500',
    color: '#6366F1',
    marginTop: 1,
  },
  liveBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  moreBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(99,102,241,0.08)',
  },
```

- [ ] **Step 4: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): frosted pill header on light gradient"
```

---

### Task 2: Chat Background + Message Bubble Redesign

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Change background from `#F4F3FF` to `#F8F7FF`. Change Vana bubbles to tinted lavender (`#EDEAFF` bg, `#3730A3` text). Change user bubbles to LinearGradient. Change Vana avatar to gradient circle. Add bubble grouping logic (avatar only shown on first message of each group).

- [ ] **Step 1: Update screen + message list background colors**

In `StyleSheet.create`, find:
```tsx
  root: {
    flex: 1,
    backgroundColor: '#F4F3FF',
  },
```
Change to:
```tsx
  root: {
    flex: 1,
    backgroundColor: '#F8F7FF',
  },
```

Find:
```tsx
  msgList: {
    flex: 1,
    backgroundColor: '#F4F3FF',
  },
```
Change to:
```tsx
  msgList: {
    flex: 1,
    backgroundColor: '#F8F7FF',
  },
```

- [ ] **Step 2: Update `renderMessage` signature to accept `isFirstInGroup`**

Find the function declaration:
```tsx
  const renderMessage = (message: Message) => {
```
Change to:
```tsx
  const renderMessage = (message: Message, isFirstInGroup: boolean = true) => {
```

- [ ] **Step 3: Replace the Vana bubble JSX inside `renderMessage`**

Find the Vana message return block (the one starting with `<View key={message.id} style={styles.vanaMsgRow}>`). Replace the entire Vana branch of the ternary with:

```tsx
    return (
      <View key={message.id} style={styles.vanaMsgRow}>
        {isFirstInGroup ? (
          <View style={styles.vanaAvatarWrapper}>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.vanaAvatar}
            >
              <Text style={styles.vanaAvatarGlyph}>✦</Text>
            </LinearGradient>
          </View>
        ) : (
          <View style={styles.vanaAvatarSpacer} />
        )}
        <View style={styles.vanaContentCol}>
          <View style={[styles.vanaBubble, message.isStreaming && !message.text && styles.vanaBubbleLoading]}>
            {message.isStreaming && !message.text ? (
              <View style={styles.typingDotsRow}>
                {[0.35, 0.65, 1].map((op, i) => (
                  <View key={i} style={[styles.typingDot, { opacity: op }]} />
                ))}
              </View>
            ) : (
              <Text style={styles.vanaBubbleText}>{message.text}</Text>
            )}
          </View>
          <Text style={styles.msgTime}>{time}</Text>
        </View>
      </View>
    );
```

- [ ] **Step 4: Replace the user bubble JSX to use LinearGradient**

Find the user message return block (the one starting with `<View key={message.id} style={styles.userMsgRow}>`). Replace with:

```tsx
    if (isUser) {
      return (
        <View key={message.id} style={styles.userMsgRow}>
          <LinearGradient
            colors={['#6366F1', '#8B5CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.userBubble}
          >
            <Text style={styles.userBubbleText}>{message.text}</Text>
          </LinearGradient>
          <Text style={styles.msgTime}>{time}</Text>
        </View>
      );
    }
```

- [ ] **Step 5: Update the messages render loop with grouping logic**

Find `{messages.map(renderMessage)}` (inside the ScrollView) and replace with:

```tsx
            {messages.map((message, index) => {
              const prev = messages[index - 1];
              const isFirstInGroup =
                !prev ||
                prev.sender !== message.sender ||
                message.timestamp - prev.timestamp > 60_000;
              return renderMessage(message, isFirstInGroup);
            })}
```

- [ ] **Step 6: Update message bubble styles**

In `StyleSheet.create`, find and replace the old Vana avatar + bubble styles with:

```tsx
  // Vana avatar
  vanaAvatarWrapper: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
    borderRadius: 14,
    marginRight: 8,
    alignSelf: 'flex-end',
    marginBottom: 18,
  },
  vanaAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vanaAvatarSpacer: {
    width: 28,
    marginRight: 8,
  },
  vanaAvatarGlyph: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  vanaMsgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    marginRight: 48,
  },
  vanaContentCol: {
    flex: 1,
  },
  vanaBubble: {
    backgroundColor: '#EDEAFF',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  vanaBubbleLoading: {
    borderColor: '#C4B5FD',
  },
  vanaBubbleText: {
    color: '#3730A3',
    fontSize: 15,
    lineHeight: 22,
  },

  // User bubble
  userMsgRow: {
    alignItems: 'flex-end',
    marginBottom: 12,
    marginLeft: 56,
  },
  userBubble: {
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.38,
    shadowRadius: 8,
    elevation: 5,
  },
  userBubbleText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 22,
  },

  // Timestamp
  msgTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 5,
    marginHorizontal: 4,
  },
```

- [ ] **Step 7: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): tinted lavender bubbles + gradient user bubble + avatar grouping"
```

---

### Task 3: Typing Indicator — Opacity Pulse in Lavender Bubble

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Replace the bounce animation with a staggered opacity pulse. Change dots color from `#6366F1` to `#A78BFA`. Move the `TypingIndicator` to use the new lavender avatar (gradient circle).

- [ ] **Step 1: Replace the `TypingIndicator` component**

Find the entire `TypingIndicator` function (lines ~63-99). Replace it with:

```tsx
const TypingIndicator: React.FC = () => {
  const opacities = [
    useRef(new Animated.Value(0.4)).current,
    useRef(new Animated.Value(0.4)).current,
    useRef(new Animated.Value(0.4)).current,
  ];

  useEffect(() => {
    const anims = opacities.map((op, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(op, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(op, { toValue: 0.4, duration: 400, useNativeDriver: true }),
          Animated.delay(600),
        ])
      )
    );
    Animated.parallel(anims).start();
    return () => anims.forEach(a => a.stop());
  }, []);

  return (
    <View style={typingStyles.row}>
      <View style={typingStyles.avatarWrapper}>
        <LinearGradient
          colors={['#6366F1', '#8B5CF6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={typingStyles.avatar}
        >
          <Text style={typingStyles.avatarGlyph}>✦</Text>
        </LinearGradient>
      </View>
      <View style={typingStyles.bubble}>
        <View style={typingStyles.dotsRow}>
          {opacities.map((op, i) => (
            <Animated.View key={i} style={[typingStyles.dot, { opacity: op }]} />
          ))}
        </View>
      </View>
    </View>
  );
};

const typingStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    marginRight: 48,
  },
  avatarWrapper: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
    borderRadius: 14,
    marginRight: 8,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlyph: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  bubble: {
    backgroundColor: '#EDEAFF',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A78BFA',
  },
});
```

Note: `typingStyles` is a module-level `StyleSheet` defined right after `TypingIndicator`. It uses the same lavender style as the main bubble so Vana's typing state is visually consistent.

- [ ] **Step 2: Remove unused typing styles from the main StyleSheet**

In the main `StyleSheet.create`, delete these old typing-related styles (they are now in `typingStyles`):
- `typingBubble`
- `typingDotsRow`
- `typingDot`

Also update the `typingDotsRow` / `typingDot` references inside `renderMessage` (the streaming bubble placeholder). Change:
```tsx
              <View style={styles.typingDotsRow}>
                {[0.35, 0.65, 1].map((op, i) => (
                  <View key={i} style={[styles.typingDot, { opacity: op }]} />
                ))}
              </View>
```
to:
```tsx
              <View style={typingStyles.dotsRow}>
                {[0.35, 0.65, 1].map((op, i) => (
                  <View key={i} style={[typingStyles.dot, { opacity: op }]} />
                ))}
              </View>
```

- [ ] **Step 3: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): typing indicator — opacity pulse in lavender bubble"
```

---

### Task 4: Input Bar — Floating Pill with Animated Chips and Send/Mic Toggle

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Replace the existing `quickRow` + `inputBar` JSX with a new `inputSection`. Chips live above the pill and animate out on focus. Send button springs in on first character; mic is visible when empty. Character counter appears at 350 characters.

- [ ] **Step 1: Add new animated values and input state**

After the existing animated refs near the top of `RAGChatScreen` (around line 134, where `fadeAnim` is defined), add:

```tsx
  const [isInputFocused, setIsInputFocused] = useState(false);
  const chipsOpacity = useRef(new Animated.Value(1)).current;
  const chipsTranslateY = useRef(new Animated.Value(0)).current;
  const pillBorderAnim = useRef(new Animated.Value(0)).current;
  const sendScaleAnim = useRef(new Animated.Value(0)).current;
  const micScaleAnim = useRef(new Animated.Value(1)).current;
  const prevInputEmpty = useRef(true);
```

- [ ] **Step 2: Add `handleInputFocus` and `handleInputBlur` callbacks**

After the `checkAndAwardChatReward` callback (around line 342), add:

```tsx
  const handleInputFocus = useCallback(() => {
    setIsInputFocused(true);
    Animated.parallel([
      Animated.timing(chipsOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(chipsTranslateY, { toValue: -8, duration: 200, useNativeDriver: true }),
    ]).start();
    Animated.timing(pillBorderAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
  }, [chipsOpacity, chipsTranslateY, pillBorderAnim]);

  const handleInputBlur = useCallback(() => {
    setIsInputFocused(false);
    Animated.parallel([
      Animated.timing(chipsOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(chipsTranslateY, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
    Animated.timing(pillBorderAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  }, [chipsOpacity, chipsTranslateY, pillBorderAnim]);
```

- [ ] **Step 3: Add `useEffect` for send/mic spring animation**

After `handleInputBlur`, add:

```tsx
  useEffect(() => {
    const isEmpty = inputText.trim().length === 0;
    if (isEmpty !== prevInputEmpty.current) {
      prevInputEmpty.current = isEmpty;
      Animated.parallel([
        Animated.spring(sendScaleAnim, {
          toValue: isEmpty ? 0 : 1,
          tension: 180,
          friction: 12,
          useNativeDriver: true,
        }),
        Animated.spring(micScaleAnim, {
          toValue: isEmpty ? 1 : 0,
          tension: 180,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [inputText, sendScaleAnim, micScaleAnim]);
```

- [ ] **Step 4: Add border color interpolation before the return statement**

Just before `return (` in the main render, add:

```tsx
  const pillBorderColor = pillBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E8E4FF', '#6366F1'],
  });
```

- [ ] **Step 5: Replace the `quickRow` + `warmingPill` + `inputBar` JSX**

Find the three JSX blocks:
1. `{/* ── Quick prompt chips ── */}` block
2. `{/* ── Warming-up pill ── */}` block
3. `{/* ── Input bar ── */}` block

Delete all three and replace them with:

```tsx
        {/* ── Warming-up pill ── */}
        {isModelInitializingState && (
          <View style={styles.warmingPill}>
            <ActivityIndicator size="small" color="#6366F1" />
            <Text style={styles.warmingPillText}>Vana is warming up… your message will go through</Text>
          </View>
        )}

        {/* ── Input section ── */}
        <View style={[styles.inputSection, { paddingBottom: Math.max(insets.bottom + 4, 16) }]}>
          {/* Quick chips — fade + slide on focus */}
          <Animated.View
            pointerEvents={isInputFocused ? 'none' : 'auto'}
            style={[
              styles.chipsRow,
              { opacity: chipsOpacity, transform: [{ translateY: chipsTranslateY }] },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScrollContent}
            >
              {QUICK_PROMPTS.map(item => (
                <TouchableOpacity
                  key={item.label}
                  style={styles.chip}
                  onPress={() => {
                    setInputText(item.text);
                    inputRef.current?.focus();
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.chipText}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Animated.View>

          {/* Floating pill */}
          <Animated.View style={[styles.floatingPill, { borderColor: pillBorderColor }]}>
            <TextInput
              ref={inputRef}
              style={styles.pillTextInput}
              value={inputText}
              onChangeText={setInputText}
              onFocus={handleInputFocus}
              onBlur={handleInputBlur}
              placeholder="Ask Vana anything…"
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={500}
              editable={!isLoading}
              returnKeyType="default"
              blurOnSubmit={false}
            />

            {/* Send / mic container (stacked with absolute positioning) */}
            <View style={styles.sendMicContainer}>
              {/* Mic — visible when input empty */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { transform: [{ scale: micScaleAnim }], opacity: micScaleAnim },
                ]}
              >
                <View style={styles.micBtn}>
                  <Icon name="mic" size={18} color="#6366F1" />
                </View>
              </Animated.View>

              {/* Send — springs in on first character */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { transform: [{ scale: sendScaleAnim }], opacity: sendScaleAnim },
                ]}
              >
                <TouchableOpacity
                  onPress={() => sendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendBtnGradient}
                  >
                    {isLoading
                      ? <ActivityIndicator size="small" color="#FFF" />
                      : <Icon name="arrow-up" size={18} color="#FFF" />
                    }
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            </View>
          </Animated.View>

          {/* Character counter — appears at 350 characters */}
          {inputText.length >= 350 && (
            <Text style={styles.charCounter}>{inputText.length} / 500</Text>
          )}
        </View>
```

- [ ] **Step 6: Replace old input bar styles**

In `StyleSheet.create`, find and **delete** the old styles:
- `quickRow`
- `quickRowContent`
- `chip`
- `chipText`
- `inputBar`
- `textInput`
- `sendButton`
- `sendButtonDisabled`

Then add the new input section styles (place in the `// ── Input bar` section):

```tsx
  // ── Input section ───────────────────────────────────────────────────────
  inputSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0EEFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  chipsRow: {
    marginBottom: 6,
  },
  chipsScrollContent: {
    paddingVertical: 2,
    gap: 8,
    flexDirection: 'row',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#EDE9FE',
    borderRadius: 20,
  },
  chipText: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '600',
  },
  floatingPill: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1.5,
    // borderColor is set by animated interpolation — do NOT set it here
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 4,
  },
  pillTextInput: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    maxHeight: 110,
    paddingVertical: 4,
    lineHeight: 21,
  },
  sendMicContainer: {
    width: 36,
    height: 36,
    marginLeft: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
    borderRadius: 18,
  },
  micBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnGradient: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  charCounter: {
    fontSize: 10,
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 2,
    marginBottom: 4,
  },
```

- [ ] **Step 7: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): floating pill input bar with animated chips and send/mic spring"
```

---

### Task 5: Bubble Entrance Animations

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Add a `BubbleWrapper` component (at module level, above `TypingIndicator`). Track new-message IDs in a ref. Wrap every rendered bubble with `BubbleWrapper`.

- [ ] **Step 1: Add `BubbleWrapper` component before `TypingIndicator`**

Insert this code at the module level, just before the `TypingIndicator` component declaration:

```tsx
// ─── Bubble Wrapper (entrance animation) ─────────────────────────────────────

const BubbleWrapper: React.FC<{ isNew: boolean; children: React.ReactNode }> = ({ isNew, children }) => {
  const opacity = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(isNew ? 8 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, tension: 120, friction: 8, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
};
```

- [ ] **Step 2: Add `newMessageIds` ref inside `RAGChatScreen`**

After the existing `messageCount` ref (around line 119), add:

```tsx
  const newMessageIds = useRef<Set<string>>(new Set());
```

- [ ] **Step 3: Mark user and assistant messages as new in `sendMessage`**

In `sendMessage`, after `const userMessage: Message = { ... }` is defined and before `setMessages(prev => [...prev, userMessage])`, add:

```tsx
    newMessageIds.current.add(userMessage.id);
```

Then, after `const streamingId = \`msg_${Date.now()}_streaming\`;` and before the `setMessages` call that pushes the streaming bubble, add:

```tsx
      newMessageIds.current.add(streamingId);
```

- [ ] **Step 4: Wrap `renderMessage` return values with `BubbleWrapper`**

In `renderMessage`, the user branch currently returns:
```tsx
      return (
        <View key={message.id} style={styles.userMsgRow}>
          ...
        </View>
      );
```
Change to:
```tsx
      return (
        <BubbleWrapper key={message.id} isNew={newMessageIds.current.has(message.id)}>
          <View style={styles.userMsgRow}>
            ...
          </View>
        </BubbleWrapper>
      );
```

The Vana branch currently returns:
```tsx
      return (
        <View key={message.id} style={styles.vanaMsgRow}>
          ...
        </View>
      );
```
Change to:
```tsx
      return (
        <BubbleWrapper key={message.id} isNew={newMessageIds.current.has(message.id)}>
          <View style={styles.vanaMsgRow}>
            ...
          </View>
        </BubbleWrapper>
      );
```

Important: The `key` prop moves to `BubbleWrapper` (the outermost element returned from the map). Remove `key` from the inner `View` if it was set there.

- [ ] **Step 5: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): bubble entrance spring animation"
```

---

### Task 6: Empty State + Date Separators

**Files:**
- Modify: `src/screens/main/RAGChatScreen.tsx`

Show a centered empty state with suggestions when there are no messages. Insert date separators between messages from different calendar days.

- [ ] **Step 1: Add `getDateLabel` helper**

Before the `renderMessage` function, add:

```tsx
  const getDateLabel = (timestamp: number): string => {
    const d = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };
```

- [ ] **Step 2: Add empty state JSX inside the ScrollView**

Inside the `<ScrollView>`, after the download/init banner block and before `{messages.map(...)}`, add:

```tsx
            {/* Empty state — shown before first message */}
            {messages.length === 0 && !isInitializing && (
              <View style={styles.emptyState}>
                <View style={styles.emptyAvatarWrapper}>
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyAvatar}
                  >
                    <Text style={styles.emptyAvatarGlyph}>✦</Text>
                  </LinearGradient>
                </View>
                <Text style={styles.emptyHeading}>Hi, I'm Vana 👋</Text>
                <Text style={styles.emptySubtext}>Your personal wellness companion.</Text>
                {[
                  { label: "How am I doing?", emoji: "💭" },
                  { label: "I'm feeling anxious", emoji: "😰" },
                  { label: "Help me relax", emoji: "🧘" },
                ].map(item => (
                  <TouchableOpacity
                    key={item.label}
                    style={styles.emptySuggestion}
                    onPress={() => sendMessage(item.label)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.emptySuggestionText}>{item.emoji}  {item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
```

- [ ] **Step 3: Update the messages render loop to include date separators**

Find the messages render loop (updated in Task 2, Step 5). Replace with:

```tsx
            {messages.map((message, index) => {
              const prev = messages[index - 1];
              const isFirstInGroup =
                !prev ||
                prev.sender !== message.sender ||
                message.timestamp - prev.timestamp > 60_000;
              const showDateSep =
                !prev ||
                getDateLabel(prev.timestamp) !== getDateLabel(message.timestamp);
              return (
                <React.Fragment key={message.id}>
                  {showDateSep && (
                    <View style={styles.dateSeparator}>
                      <View style={styles.dateSepLine} />
                      <Text style={styles.dateSepText}>{getDateLabel(message.timestamp)}</Text>
                      <View style={styles.dateSepLine} />
                    </View>
                  )}
                  {renderMessage(message, isFirstInGroup)}
                </React.Fragment>
              );
            })}
```

Note: when using `React.Fragment key={message.id}`, remove the `key` prop from `BubbleWrapper` inside `renderMessage` (since the key now lives on the Fragment wrapper). Alternatively, keep the key on `BubbleWrapper` and use a plain `<>` fragment — but React requires a key on the outermost element of the map. Use `React.Fragment key={...}` for clarity.

- [ ] **Step 4: Add empty state and date separator styles**

In `StyleSheet.create`, add after the message list styles:

```tsx
  // ── Empty state ─────────────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyAvatarWrapper: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    borderRadius: 32,
    marginBottom: 20,
  },
  emptyAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyAvatarGlyph: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  emptyHeading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E1B4B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 28,
    textAlign: 'center',
  },
  emptySuggestion: {
    width: '100%',
    backgroundColor: '#EDEAFF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  emptySuggestionText: {
    fontSize: 14,
    color: '#3730A3',
    fontWeight: '500',
  },

  // ── Date separators ─────────────────────────────────────────────────────
  dateSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    paddingHorizontal: 8,
  },
  dateSepLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EDE9FE',
  },
  dateSepText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#A78BFA',
    marginHorizontal: 10,
  },
```

- [ ] **Step 5: Commit**

```bash
git add src/screens/main/RAGChatScreen.tsx
git commit -m "feat(vana): empty state with suggestions + date separators"
```

---

## Self-Review Checklist

- [x] **Spec coverage**
  - Frosted Pill header → Task 1 ✓
  - `#F8F7FF` background → Task 2, Step 1 ✓
  - Tinted Lavender AI bubbles → Task 2 ✓
  - Gradient user bubbles → Task 2 ✓
  - Gradient avatar (28px, first-in-group only) → Task 2 ✓
  - Typing indicator opacity pulse → Task 3 ✓
  - Floating Pill input bar → Task 4 ✓
  - Chips animate out on focus → Task 4 ✓
  - Send/mic spring toggle → Task 4 ✓
  - Character counter at 350/500 → Task 4 ✓
  - Bubble entrance animation → Task 5 ✓
  - Empty state with suggestions → Task 6 ✓
  - Date separators → Task 6 ✓
  - `dark-content` status bar → Task 1 ✓
  - No new npm packages → confirmed, all deps exist ✓

- [x] **Type consistency**
  - `renderMessage(message: Message, isFirstInGroup: boolean)` — consistent in Tasks 2, 5, 6
  - `BubbleWrapper({ isNew: boolean, children })` — defined Task 5, used Task 5
  - `newMessageIds.current` — `Set<string>`, consistent across Tasks 5
  - `typingStyles` — defined in Task 3, referenced in Task 3 only

- [x] **Placeholder scan** — no TBD/TODO/placeholders in any step

- [x] **Key placement** — Task 6 Step 3 notes that `React.Fragment key={message.id}` is the outermost element; `BubbleWrapper` should NOT also have a key (React warning on duplicate keys)

  **Correction for Task 5, Step 4:** When Task 6 adds `React.Fragment key={message.id}` as the wrapper, the `key` on `BubbleWrapper` must be removed from `renderMessage`. Update the Task 5 change: BubbleWrapper should NOT have a `key` prop (since `renderMessage` doesn't know whether it's being called inside a Fragment). Let the Fragment be keyed. The `renderMessage` returns should be:

  ```tsx
  // User branch:
  return (
    <BubbleWrapper isNew={newMessageIds.current.has(message.id)}>
      <View style={styles.userMsgRow}>...</View>
    </BubbleWrapper>
  );

  // Vana branch:
  return (
    <BubbleWrapper isNew={newMessageIds.current.has(message.id)}>
      <View style={styles.vanaMsgRow}>...</View>
    </BubbleWrapper>
  );
  ```

  The `key` lives on `React.Fragment` in the map loop (Task 6), not on BubbleWrapper.
