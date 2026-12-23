import { ActionBackground as BrandActionBackground } from '../../components/ui';
import { theme } from '../../theme/tokens';
import { useState, type ComponentProps, type PropsWithChildren } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "../../components/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScreenHeader } from '../../components/ScreenHeader';

export type IconName = ComponentProps<typeof Ionicons>["name"];

export const pink = theme.colors.primary;

export function Icon({
  name,
  size = 22,
  color = pink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Heading({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="header" style={s.heading}>
      {children}
    </Text>
  );
}

export function Copy({ children }: PropsWithChildren) {
  return <Text style={s.copy}>{children}</Text>;
}

export function Panel({ children }: PropsWithChildren) {
  return <View style={s.panel}>{children}</View>;
}

export function Link({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={s.link}
    >
      <Text style={s.linkText}>{title}</Text>
      <Icon name="chevron-forward" size={18} />
    </Pressable>
  );
}

export function Action({
  title,
  icon,
  onPress,
  filled = false,
  muted = false,
  disabled = false,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
  filled?: boolean;
  muted?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(state) => [(({ pressed }) => [
        s.action,
        filled && s.filled,
        { opacity: disabled ? 0.5 : pressed ? 0.65 : 1 },
      ])(state), { overflow: 'hidden', borderColor: 'transparent' }]}
    >{muted ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.soft.blue, borderWidth: 1, borderColor: theme.colors.blueBorder, borderRadius: 12 }]} /> : <BrandActionBackground radius={0} disabled={false} />}
      {icon && (
        <Icon
          name={icon}
          size={18}
          color={muted ? theme.colors.muted : theme.buttons.primaryText}
        />
      )}

      <Text
        style={[[
          s.actionText,
          filled && { color: "#fff" },
        ], { color: muted ? theme.colors.muted : theme.buttons.primaryText }]}
      >
        {title}
      </Text>

      {!icon && (
        <Icon
          name="chevron-forward"
          size={16}
          color={muted ? theme.colors.muted : theme.buttons.primaryText}
        />
      )}
    </Pressable>
  );
}

export function Layout({
  title,
  children,
  help,
  refresh,
}: PropsWithChildren<{
  title: string;
  help?: () => void;
  refresh?: () => Promise<unknown>;
}>) {
  const [refreshing, setRefreshing] = useState(false);
  const pull = async () => {
    setRefreshing(true);
    try { await refresh?.(); } finally { setRefreshing(false); }
  };
  return (
    <LinearGradient
      colors={theme.gradients.page}
      style={s.fill}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView
        edges={["top", "left", "right", "bottom"]}
        style={s.fill}
      >
        <ScreenHeader title={title} fallback="/account">
          {help ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Thông tin" onPress={help} style={s.headerAction}>
              <Icon name="help-circle-outline" size={24} color={theme.colors.text} />
            </Pressable>
          ) : null}
        </ScreenHeader>

        <ScrollView
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={() => void pull()} tintColor={pink} /> : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.content}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

export function Sheet({
  title,
  visible,
  close,
  children,
}: PropsWithChildren<{
  title: string;
  visible: boolean;
  close: () => void;
}>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
        style={s.scrim}
      >
        <View accessibilityViewIsModal style={[s.sheet, { paddingBottom: Math.max(12, insets.bottom) }]}>
          <View style={s.sectionHead}>
            <Heading>{title}</Heading>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={close}
              style={s.headerAction}
            >
              <Icon name="close" color={theme.colors.text} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              s.sheetContent
            }
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Quick({
  title,
  description,
  icon,
  onPress,
  color = pink,
  arrow = false,
}: {
  title: string;
  description: string;
  icon: IconName;
  onPress: () => void;
  color?: string;
  arrow?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.quick,
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <View
        style={[
          s.iconCircle,
          {
            backgroundColor:
              color + "16",
          },
        ]}
      >
        <Icon
          name={icon}
          color={color}
          size={27}
        />
      </View>

      <Text style={s.quickTitle}>
        {title}
      </Text>

      <Text style={s.quickCopy}>
        {description}
      </Text>

      {arrow && (
        <View style={s.smallArrow}>
          <Icon
            name="chevron-forward"
            size={18}
          />
        </View>
      )}
    </Pressable>
  );
}
export const s = StyleSheet.create({
  formError: { color: theme.colors.danger, fontSize: 14, lineHeight: 21 },
    fill: { flex: 1 },
    header: { flexDirection: "row", alignItems: "center", minHeight: 58 },
    headerAction: {
      width: 46,
      height: 46,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      textAlign: "center",
      fontSize: 20,
      fontWeight: "700",
      color: theme.colors.text,
    },
    content: {
      width: "100%",
      maxWidth: 700,
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 8,
      gap: 10,
    },
    panel: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 10,
      gap: 9,
    },
    heading: {
      color: theme.colors.text,
      fontSize: 18,
      lineHeight: 23,
      fontWeight: "700",
      flexShrink: 1,
    },
    copy: { color: theme.colors.muted, fontSize: 13, lineHeight: 18 },
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
    },
    link: { flexDirection: "row", alignItems: "center", minHeight: 40, gap: 2 },
    linkText: { color: pink, fontSize: 12 },
    action: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: "auto",
      minWidth: 86,
      minHeight: 44,
      paddingHorizontal: 7,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.primary,
      backgroundColor: "#FFFFFFA8",
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 5,
    },
    actionText: {
      color: pink,
      fontWeight: "600",
      fontSize: 13,
      lineHeight: 18,
      flexShrink: 1,
      textAlign: "center",
    },
    filled: { backgroundColor: "transparent" },
    actions: { flexDirection: "row", gap: 8 },
    searchPanel: { padding: 7, borderRadius: 16, backgroundColor: theme.colors.surface },
    search: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 11,
      minHeight: 41,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 30,
      gap: 10,
    },
    searchInput: {
      flex: 1,
      minWidth: 0,
      fontSize: 14,
      color: theme.colors.text,
      paddingVertical: 8,
    },
    clear: { padding: 8 },
    hero: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "#FFFFFF",
      minHeight: 112,
      overflow: "hidden",
      justifyContent: "center",
    },
    heroCopy: {
      width: "65%",
      paddingLeft: 18,
      paddingVertical: 12,
      gap: 7,
      zIndex: 1,
    },
    heroTitle: {
      fontSize: 20,
      lineHeight: 25,
      fontWeight: "700",
      color: theme.colors.text,
    },
    agent: {
      position: "absolute",
      right: -7,
      bottom: -7,
      width: "40%",
      height: "103%",
    },
    quickRow: { flexDirection: "row", gap: 6 },
    quick: {
      flex: 1,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingTop: 9,
      paddingBottom: 10,
      alignItems: "center",
      gap: 6,
    },
    iconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
    },
    quickTitle: {
      color: theme.colors.text,
      fontWeight: "700",
      fontSize: 12,
      lineHeight: 16,
      textAlign: "center",
    },
    quickCopy: {
      color: theme.colors.muted,
      fontSize: 12,
      lineHeight: 17,
      textAlign: "center",
    },
    smallArrow: {
      alignSelf: "flex-end",
      backgroundColor: theme.soft.pink,
      borderRadius: 20,
      padding: 4,
    },
    outline: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
    },
    faqRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 40,
      paddingVertical: 9,
      gap: 8,
    },
    faqTitle: { color: theme.colors.text, fontSize: 13, lineHeight: 18, flex: 1 },
    divider: { borderTopWidth: 1, borderTopColor: theme.colors.border },
    answer: { paddingBottom: 12 },
    contact: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: "#FFFFFF",
      padding: 14,
      gap: 13,
      overflow: "hidden",
    },
    contactCopy: { width: "70%", gap: 5, zIndex: 1 },
    envelope: {
      position: "absolute",
      top: 8,
      right: 12,
      transform: [{ rotate: "-10deg" }],
      opacity: 0.85,
    },
    envelopeHeart: { position: "absolute", top: 20, left: 26 },
    scrim: { flex: 1, backgroundColor: "#07153866", justifyContent: "flex-end" },
    sheet: {
      maxHeight: "85%",
      backgroundColor: theme.soft.neutral,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 18,
      paddingBottom: 12,
    },
    sheetContent: { gap: 14, paddingBottom: 8 },
    input: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 12,
      padding: 12,
      fontSize: 15,
      color: theme.colors.text,
      backgroundColor: "#FFFFFF",
    },
    message: { minHeight: 130, textAlignVertical: "top" },
    tabs: {
      flexDirection: "row",
      backgroundColor: "#FFFFFFBF",
      borderRadius: 16,
      overflow: "hidden",
      marginTop: 4,
    },
    tab: {
      flex: 1,
      paddingVertical: 13,
      alignItems: "center",
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    activeTab: { borderBottomColor: pink },
    tabText: { fontWeight: "700", color: theme.colors.muted, fontSize: 16 },
    filter: {
      flexDirection: "row",
      gap: 5,
      minHeight: 32,
      alignItems: "center",
      paddingHorizontal: 6,
    },
    caption: { color: theme.colors.muted, fontSize: 12 },
    registration: {
      backgroundColor: theme.colors.surface,
      padding: 11,
      borderRadius: 20,
      gap: 14,
      marginBottom: 2,
    },
    registrationTop: { flexDirection: "row", gap: 12 },
    campaignImage: { width: "32%", aspectRatio: 0.96, borderRadius: 12 },
    registrationCopy: { flex: 1, gap: 7 },
    campaignTitle: {
      color: theme.colors.text,
      fontSize: 16,
      lineHeight: 23,
      fontWeight: "700",
    },
    badge: {
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    badgeText: { color: theme.colors.muted, fontSize: 12, fontWeight: "600" },
    meta: { flexDirection: "row", gap: 7 },
    metaText: { flex: 1, color: theme.colors.muted, fontSize: 12, lineHeight: 17 },
    registrationActions: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    registrationStatus: {
      flex: 1,
      minWidth: 86,
      minHeight: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.soft.neutral,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      padding: 6,
      gap: 5,
    },
    statusText: {
      color: theme.colors.muted,
      fontWeight: "600",
      fontSize: 12,
      flexShrink: 1,
    },
    balance: { fontSize: 42, fontWeight: "800", color: theme.colors.primary },
    historyRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      gap: 10,
    },
      
  });
  
