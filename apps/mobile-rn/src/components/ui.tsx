/**
 * LUMEN UI primitives — desktop-parity atoms: overlines, buttons, icon
 * buttons, chips, section headers and the sidebar-search style input.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';

/* ---------------- Overline ---------------- */

export function Overline({ children, style }: { children: React.ReactNode; style?: StyleProp<import('react-native').TextStyle> }) {
  const t = useTheme();
  return (
    <Text
      style={[
        {
          color: t.text3,
          fontSize: 9,
          fontFamily: t.fonts.uiBold,
          letterSpacing: 1.8,
          textTransform: 'uppercase',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ---------------- Section header (canvas meta bar) ---------------- */

export function SectionHeader({
  overline,
  title,
  action,
}: {
  overline: string;
  title: string;
  action?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Overline>{overline}</Overline>
        <Text
          style={{
            color: t.text,
            fontSize: 21,
            fontFamily: t.fonts.uiBold,
            letterSpacing: -0.5,
            marginTop: 3,
          }}
        >
          {title}
        </Text>
      </View>
      {action ? <View style={{ marginLeft: 12 }}>{action}</View> : null}
    </View>
  );
}

/** Shared editorial heading for the app's main destinations. */
export function ScreenHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  const t = useTheme();
  return <View style={{ flexShrink: 1, minWidth: 0 }}>
    <Text style={{ color: t.accent, fontFamily: t.fonts.uiBold, fontSize: 10, letterSpacing: 1.4, marginBottom: 5 }}>{eyebrow.toUpperCase()}</Text>
    <Text accessibilityRole="header" style={{ color: t.text, fontFamily: t.fonts.uiBold, fontSize: 25, letterSpacing: -0.6 }}>{title}</Text>
    {subtitle ? <Text style={{ color: t.text2, fontFamily: t.fonts.ui, fontSize: 12, lineHeight: 18, marginTop: 3 }}>{subtitle}</Text> : null}
  </View>;
}

/* ---------------- Buttons ---------------- */

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { opacity: disabled ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
      accessibilityRole="button"
    >
      <LinearGradient
        colors={[t.accent, mix(t.accent, '#000000', 0.32)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.primaryButton,
          {
            shadowColor: t.accent,
            shadowOpacity: 0.45,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 6 },
            elevation: 6,
          },
        ]}
      >
        <View style={styles.primaryHighlight} pointerEvents="none" />
        {icon ? <Ionicons name={icon} size={16} color="#0e0e11" style={{ marginRight: 8 }} /> : null}
        <Text style={styles.primaryButtonText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function GhostButton({
  label,
  onPress,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.ghostButton,
        { borderColor: t.line, backgroundColor: withAlpha(t.text, 0.04) },
        style,
      ]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={15} color={t.text2} style={{ marginRight: 7 }} /> : null}
      <Text style={{ color: t.text2, fontSize: 12.5, fontFamily: t.fonts.uiSemiBold }}>{label}</Text>
    </Pressable>
  );
}

export function IconBtn({
  name,
  onPress,
  active = false,
  size = 19,
  color,
  accessibilityLabel,
  style,
}: {
  name: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  active?: boolean;
  size?: number;
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const fg = color ?? (active ? t.accent : t.text2);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      style={[
        styles.iconBtn,
        active && {
          backgroundColor: t.accentSoft12,
          borderColor: withAlpha(t.accent, 0.38),
          shadowColor: t.accent,
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 3,
        },
        style,
      ]}
    >
      <Ionicons name={name} size={size} color={fg} />
    </Pressable>
  );
}

/* ---------------- Chip (filter chip) ---------------- */

export function Chip({
  label,
  active = false,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? withAlpha(t.accent, 0.38) : t.line,
          backgroundColor: active ? t.accentSoft12 : withAlpha(t.text, 0.05),
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={12}
          color={active ? t.accent : t.text2}
          style={{ marginRight: 5 }}
        />
      ) : null}
      <Text
        style={{
          color: active ? t.accent : t.text2,
          fontSize: 10,
          fontFamily: t.fonts.uiSemiBold,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------------- Search field (sidebar-search idiom) ---------------- */

export function SearchField({
  value,
  onChangeText,
  placeholder,
  onSubmitEditing,
  autoFocus,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.search,
        {
          backgroundColor: withAlpha(t.text, 0.05),
          borderColor: focused ? withAlpha(t.accent, 0.4) : t.line,
          shadowColor: t.accent,
          shadowOpacity: focused ? 0.18 : 0,
          shadowRadius: 6,
          elevation: focused ? 2 : 0,
        },
      ]}
    >
      <Ionicons name="search" size={16} color={focused ? t.accent : t.text3} />
      <TextInput
        style={{
          flex: 1,
          color: t.text,
          fontSize: 13,
          fontFamily: t.fonts.ui,
          paddingVertical: 0,
          marginLeft: 9,
          // Android draws its own opaque background under a TextInput. Without
          // these it shows as a dark rectangle inside the rounded search pill.
          backgroundColor: 'transparent',
          includeFontPadding: false,
          textAlignVertical: 'center',
        }}
        underlineColorAndroid="transparent"
        placeholder={placeholder ?? 'Search…'}
        placeholderTextColor={t.text3}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmitEditing}
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={16} color={t.text3} />
        </Pressable>
      )}
    </View>
  );
}

/* ---------------- Radial glow (ambient scene) ---------------- */

export function RadialGlow({
  color,
  size,
  style,
}: {
  color: string;
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  // Layered opaque-ish circles fake a radial gradient without shaders.
  return (
    <View pointerEvents="none" style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View style={[styles.glowLayer, { width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: 0.5 }]} />
      <View style={[styles.glowLayer, { width: size * 0.66, height: size * 0.66, borderRadius: size / 3, backgroundColor: color, opacity: 0.65 }]} />
      <View style={[styles.glowLayer, { width: size * 0.34, height: size * 0.34, borderRadius: size / 6, backgroundColor: color, opacity: 0.8 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  primaryButton: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  primaryHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  primaryButtonText: {
    color: '#0e0e11',
    fontSize: 13,
    fontFamily: 'Inter-Bold',
    letterSpacing: 0.2,
  },
  ghostButton: {
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
  },
  search: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  glowLayer: {
    position: 'absolute',
  },
});
