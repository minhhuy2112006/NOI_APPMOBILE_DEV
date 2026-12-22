import { useState, type PropsWithChildren } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text, TextInput } from "../../components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { EmptyState, QueryView, SignedIn } from "../../components/AsyncStates";
import { Button } from "../../components/ui";
import { request } from "../../lib/api";
import { errorMessage } from "../../lib/api/client";
import type { Profile } from "../../lib/api/types";
import { useSession } from "../../lib/auth/session";
import { toDisplayBirthday, toIsoBirthday } from "../../lib/format";
import { keys, useAction, useProfile } from "../../lib/queries";
import { theme } from "../../theme/tokens";
import { useAssistantContext } from "../assistant/Assistant";
import AccountUtilityScreen, { type Utility } from "./AccountUtilityScreen";
import DonationsScreen from "./DonationsScreen";
import FavoritesScreen from "./FavoritesScreen";
import NotificationsScreen from "./NotificationsScreen";
import PointsScreen from "./PointsScreen";
import ProfileScreen from "./ProfileScreen";
import RegistrationsScreen from "./RegistrationsScreen";
import SettingsScreen from "./SettingsScreen";
import SupportScreen from "./SupportScreen";
import VerificationScreen from "./VerificationScreen";
import { isPublicSection, sections, splitTags, type Section } from "./model";
import { validateProfile, type ProfileDraft } from "./profileValidation";

function Copy({ children }: PropsWithChildren) {
  return <Text style={s.body}>{children}</Text>;
}
function Heading({ children }: PropsWithChildren) {
  return <Text accessibilityRole="header" style={s.heading}>{children}</Text>;
}

type FieldDef = { key: keyof ProfileDraft; label: string; max: number; multiline?: boolean; keyboard?: "number-pad" | "phone-pad"; placeholder?: string };
const groups: { title: string; description: string; fields: FieldDef[] }[] = [
  { title: "Thông tin cá nhân", description: "Để ban tổ chức hiểu và kết nối với bạn.", fields: [
    { key: "name", label: "Họ và tên", max: 120 },
    { key: "birthday", label: "Ngày sinh", max: 10, placeholder: "DD/MM/YYYY" },
    { key: "gender", label: "Giới tính", max: 32 },
    { key: "city", label: "Tỉnh / thành phố", max: 120 },
    { key: "phone", label: "Số điện thoại", max: 20, keyboard: "phone-pad" },
  ] },
  { title: "Liên hệ khẩn cấp", description: "Người có thể liên hệ khi bạn cần hỗ trợ.", fields: [
    { key: "emergencyName", label: "Họ và tên người liên hệ", max: 120 },
    { key: "emergencyRelationship", label: "Mối quan hệ", max: 80 },
    { key: "emergencyPhone", label: "Số điện thoại khẩn cấp", max: 20, keyboard: "phone-pad" },
  ] },
  { title: "Điều làm nên bạn", description: "Chia sẻ thế mạnh và những điều bạn quan tâm.", fields: [
    { key: "bio", label: "Giới thiệu bản thân", max: 300, multiline: true },
    { key: "skills", label: "Kỹ năng", max: 600, multiline: true, placeholder: "Cách nhau bằng dấu phẩy" },
    { key: "interests", label: "Lĩnh vực quan tâm", max: 600, multiline: true, placeholder: "Cách nhau bằng dấu phẩy" },
  ] },
  { title: "Hành trình thiện nguyện", description: "Đặt một mục tiêu cho những việc tốt sắp tới.", fields: [
    { key: "volunteerPurpose", label: "Mục tiêu thiện nguyện", max: 500, multiline: true },
    { key: "goalHours", label: "Mục tiêu số giờ", max: 4, keyboard: "number-pad" },
    { key: "goalYear", label: "Năm", max: 4, keyboard: "number-pad" },
  ] },
];

const toDraft = (profile: Profile): ProfileDraft => ({
  name: profile.name, birthday: toDisplayBirthday(profile.birthday), gender: profile.gender ?? "", city: profile.city ?? "", phone: profile.phone ?? "",
  emergencyName: profile.emergencyName ?? "", emergencyRelationship: profile.emergencyRelationship ?? "", emergencyPhone: profile.emergencyPhone ?? "",
  bio: profile.bio ?? "", skills: profile.skills.join(", "), interests: profile.interests.join(", "), volunteerPurpose: profile.volunteerPurpose ?? "",
  goalHours: profile.goalHours ? String(profile.goalHours) : "", goalYear: profile.goalYear ? String(profile.goalYear) : "",
});
const cleanPhone = (value: string) => value.replace(/[\s.()-]/g, "");
const toBody = (draft: ProfileDraft) => ({
  name: draft.name.trim(), birthday: toIsoBirthday(draft.birthday) || null, gender: draft.gender.trim() || null, city: draft.city.trim() || null,
  phone: cleanPhone(draft.phone) || null, emergencyName: draft.emergencyName.trim() || null, emergencyRelationship: draft.emergencyRelationship.trim() || null,
  emergencyPhone: cleanPhone(draft.emergencyPhone) || null, bio: draft.bio.trim() || null, skills: splitTags(draft.skills), interests: splitTags(draft.interests),
  volunteerPurpose: draft.volunteerPurpose.trim() || null, goalHours: draft.goalHours ? Number(draft.goalHours) : null, goalYear: draft.goalYear ? Number(draft.goalYear) : null,
});

function EditProfile({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [problem, setProblem] = useState("");
  const save = useAction(() => request<unknown>("/me/profile", { method: "PATCH", body: toBody(draft) }), [keys.profile]);
  const submit = () => {
    const invalid = validateProfile(draft);
    setProblem(invalid ?? "");
    if (!invalid) save.mutate(undefined, { onSuccess: () => { if (router.canGoBack()) router.back(); else router.replace({ pathname: "/account/[section]", params: { section: "profile" } }); } });
  };
  const error = problem || (save.error ? errorMessage(save.error) : "");
  return (
    <>
      <LinearGradient colors={["#FFEAF5", "#EBEFFF", "#E6F3FF"]} style={s.editHero}>
        <Text style={s.eyebrow}>HỒ SƠ CỦA BẠN</Text>
        <Text style={s.heading}>Thêm một chút về bạn</Text>
        <Copy>Email đăng nhập: {profile.email}</Copy>
      </LinearGradient>
      {groups.map((group) => (
        <View key={group.title} style={s.editPanel}>
          <Heading>{group.title}</Heading>
          <Copy>{group.description}</Copy>
          {group.fields.map((field) => (
            <View key={field.key} style={s.group}>
              <Text style={s.label}>{field.label}</Text>
              <TextInput accessibilityLabel={field.label} value={draft[field.key]} onChangeText={(value) => { setProblem(""); setDraft((current) => ({ ...current, [field.key]: value })); }} multiline={field.multiline} keyboardType={field.keyboard ?? "default"} placeholder={field.placeholder} placeholderTextColor="#8A98AD" maxLength={field.max} style={[s.input, field.multiline && { minHeight: 90, textAlignVertical: "top" }]} />
            </View>
          ))}
        </View>
      ))}
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Button title="Lưu thay đổi" loading={save.isPending} loadingTitle="Đang lưu…" onPress={submit} />
    </>
  );
}

function Screen({ section }: { section: Exclude<Section, "edit"> }) {
  switch (section) {
    case "profile": return <ProfileScreen />;
    case "registrations": return <RegistrationsScreen />;
    case "favorites": return <FavoritesScreen />;
    case "donations": return <DonationsScreen />;
    case "points": return <PointsScreen />;
    case "notifications": return <NotificationsScreen />;
    case "verification": return <VerificationScreen />;
    case "support": return <SupportScreen />;
    case "settings": return <SettingsScreen />;
    default: return <AccountUtilityScreen section={section satisfies Utility} />;
  }
}

export default function AccountDetailScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const section = typeof params.section === "string" && Object.hasOwn(sections, params.section) ? (params.section as Section) : null;
  const { signedIn } = useSession();
  const profile = useProfile();
  useAssistantContext("Tài khoản", { section: section ? sections[section] : "Không tìm thấy" });
  if (section && section !== "edit" && (signedIn || isPublicSection(section))) return <Screen key={section} section={section} />;
  return (
    <LinearGradient colors={["#FFF0F8", "#F1EDFD", "#E5F3FF"]} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right", "bottom"]} style={s.page}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={s.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.canGoBack() ? router.back() : router.replace("/account")} style={s.back}>
            <Text style={s.backText}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={s.title}>{section ? sections[section] : "Không tìm thấy trang"}</Text>
        </View>
        <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            {!section ? <EmptyState title="Trang không tồn tại" action={<Button title="Về Tài khoản" onPress={() => router.replace("/account")} />} /> : (
              <SignedIn copy="Đăng nhập để xem và quản lý thông tin của bạn.">
                <QueryView query={profile}>{(data) => <EditProfile profile={data} />}</QueryView>
              </SignedIn>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  editHero: { padding: 20, borderRadius: 22, gap: 9, borderWidth: 1, borderColor: '#FFFFFF' },
  eyebrow: { color: '#AD6699', fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  editPanel: { padding: 14, borderRadius: 22, gap: 10, backgroundColor: '#FFFFFFDD', borderWidth: 1, borderColor: '#FFFFFF' },
  segment: {
    flexDirection: "row",
    backgroundColor: "#ECEEF6",
    borderRadius: 14,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 11,
  },
  segmentSelected: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#C9D6FF",
  },
  registrationRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  taskStrip: {
    backgroundColor: "#F3F0FD",
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  fill: { flex: 1 },
  page: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingRight: 16 },
  back: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: { fontSize: 34, color: theme.colors.text },
  title: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 21,
    fontWeight: "700",
    paddingVertical: 10,
    textAlign: "center",
    marginRight: 32,
  },
  content: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 10,
    paddingBottom: 8,
  },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    color: theme.colors.text,
    fontWeight: "700",
  },
  body: { fontSize: 14, lineHeight: 22, color: theme.colors.muted },
  label: {
    fontSize: 15,
    lineHeight: 23,
    color: theme.colors.text,
    fontWeight: "600",
  },
  group: { gap: 6 },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  rowCopy: { flex: 1 },
  chevron: { fontSize: 24, color: theme.colors.muted },
  input: {
    padding: 12,
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    color: theme.colors.text,
    fontSize: 16,
  },
  identity: { flexDirection: "row", gap: 16, alignItems: "center" },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  photo: { width: "100%", aspectRatio: 2, borderRadius: 12 },
  total: { fontSize: 28, fontWeight: "700", color: theme.colors.text },
  track: {
    height: 8,
    backgroundColor: "#EBEAF2",
    borderRadius: 4,
    overflow: "hidden",
  },
  progress: { height: "100%", backgroundColor: "#B7D1FF" },
  error: { color: "#AD3045" },
  faq: { minHeight: 44, justifyContent: "center" },
});

