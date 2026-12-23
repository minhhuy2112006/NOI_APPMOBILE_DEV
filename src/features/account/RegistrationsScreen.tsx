import { ShortList } from "../../components/ShortList";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/Text";
import { router } from "expo-router";

import { CampaignImage } from "../../components/CampaignImage";
import { EmptyState, QueryView } from "../../components/AsyncStates";
import { request } from "../../lib/api";
import { errorMessage } from "../../lib/api/client";
import type { MyApplication } from "../../lib/api/types";
import { formatDateTime, formatTime, formatWeekday } from "../../lib/format";
import { keys, useAction, useMyApplications, useMyAssignments } from "../../lib/queries";
import { nextAction, sortAssignments } from "../assignments/model";
import { TaskCard } from "../assignments/TaskPresentation";
import { applicationLabels, canWithdraw, needsConfirmation } from "../campaigns/model";
import { Action, Copy, Icon, Layout, pink, s } from "./AccountScreenShared";
import { registrationFilters, registrationMatches } from "./model";
import { confirmAction } from '../../lib/confirm';
import { theme } from '../../theme/tokens';
import { Button, FilterBar } from '../../components/ui';

const TABS = ["Đăng ký", "Công việc"];

export default function RegistrationsScreen() {
  const [tab, setTab] = useState(TABS[0]);
  const [filter, setFilter] = useState("Tất cả");
  const applications = useMyApplications();
  const assignments = useMyAssignments();
  const pendingTasks = (assignments.data ?? []).filter((item) => nextAction(item)).length;
  return (
    <Layout title="Đăng ký của tôi" refresh={() => Promise.all([applications.refetch(), assignments.refetch()])}>
      <View style={s.tabs}>
        {TABS.map((label) => (
          <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === label }} onPress={() => setTab(label)} style={[s.tab, tab === label && s.activeTab]}>
            <Text style={[s.tabText, tab === label && { color: pink }]}>{label}{label === TABS[1] && pendingTasks ? ` (${pendingTasks})` : ""}</Text>
          </Pressable>
        ))}
      </View>
      {tab === TABS[0] ? (
        <>
          <FilterBar bleed={16} value={filter} onChange={setFilter} options={registrationFilters.map(({ label }) => ({ value: label, label }))} />
          <QueryView query={applications}>{(all) => {
            const items = all.filter((item) => registrationMatches(item.status, filter));
            return items.length ? <ShortList items={items} key={filter}>{(item) => <Registration key={item.id} item={item} />}</ShortList> : all.length
              ? <EmptyState icon="clipboard-outline" title="Chưa có đăng ký trong mục này" copy="Chọn mục khác để xem các đăng ký còn lại." />
              : <EmptyState icon="clipboard-outline" title="Bạn chưa đăng ký chiến dịch nào" copy="Chọn một chiến dịch phù hợp để bắt đầu." action={<Button title="Khám phá chiến dịch" onPress={() => router.navigate("/")} />} />;
          }}</QueryView>
        </>
      ) : (
        <QueryView query={assignments}>{(items) => items.length
          ? <ShortList items={sortAssignments(items)}>{(item) => <TaskCard key={item.assignmentId} assignment={item} open={() => router.push({ pathname: "/assignments", params: { assignmentId: item.assignmentId } })} />}</ShortList>
          : <EmptyState icon="checkbox-outline" title="Bạn chưa được phân công công việc" copy="Công việc do ban tổ chức giao sẽ xuất hiện ở đây." />}</QueryView>
      )}
    </Layout>
  );
}

const DONE = ["CONFIRMED", "PARTICIPATION_COMPLETED"];
const CLOSED = ["REJECTED", "DECLINED", "CONFIRMATION_EXPIRED", "WITHDRAWN"];

function Registration({ item }: { item: MyApplication }) {
  const refresh = [keys.applications, keys.attendance, keys.stats, keys.campaign(item.campaignId), keys.campaigns];
  const confirm = useAction(() => request<unknown>(`/applications/${item.id}/confirm`, { method: "POST" }), refresh);
  const withdraw = useAction(() => request<unknown>(`/applications/${item.id}/withdraw`, { method: "POST" }), refresh);
  const busy = confirm.isPending || withdraw.isPending;
  const error = confirm.error ?? withdraw.error;
  const askWithdraw = () => confirmAction({ title: "Rút đơn đăng ký?", message: item.status === "CONFIRMED" ? "Bạn đã được xác nhận tham gia. Yêu cầu rút sẽ được gửi đến ban tổ chức để duyệt." : "Bạn sẽ không còn trong danh sách xét chọn của chiến dịch này.", action: "Rút đơn", onConfirm: () => withdraw.mutate(undefined) });
  const done = DONE.includes(item.status);
  const cancelled = item.campaignStatus === "CANCELLED";
  const open = item.campaignStatus === "PUBLISHED" || item.campaignStatus === "ONGOING";
  return (
    <View style={s.registration}>
      <View style={s.registrationTop}>
        <CampaignImage value={item.campaignCoverImageUrl} category={item.campaignCategory} style={s.campaignImage} />
        <View style={s.registrationCopy}>
          <Text style={s.campaignTitle}>{item.campaignTitle}</Text>
          <View style={s.meta}><Icon name="calendar-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{formatWeekday(item.campaignStartAt)}</Text></View>
          <View style={s.meta}><Icon name="time-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{formatTime(item.campaignStartAt)}{item.campaignEndAt ? `–${formatTime(item.campaignEndAt)}` : ""}</Text></View>
          <View style={s.meta}><Icon name="location-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{[item.campaignLocationName, item.campaignCity].filter(Boolean).join(", ") || "Địa điểm sẽ cập nhật"}</Text></View>
          <View style={s.meta}><Icon name="people-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{item.positionName}</Text></View>
        </View>
      </View>
      <View style={[s.registrationStatus, { backgroundColor: done ? theme.soft.success : theme.soft.pink }]}>
        <Icon name={done ? "checkmark-circle" : CLOSED.includes(item.status) ? "close-circle-outline" : "time-outline"} size={16} color={done ? theme.colors.success : pink} />
        <Text style={[s.statusText, { color: done ? theme.colors.success : pink }]}>{applicationLabels[item.status]}{cancelled ? " · Chiến dịch đã hủy" : ""}</Text>
      </View>
      {item.campaignStatus === "PUBLISHED" && needsConfirmation(item.status) && item.confirmationExpiresAt && <Copy>Xác nhận trước {formatDateTime(item.confirmationExpiresAt)} để giữ chỗ.</Copy>}
      {item.reviewNote ? <Copy>Phản hồi từ ban tổ chức: {item.reviewNote}</Copy> : null}
      {error ? <Text accessibilityRole="alert" style={s.formError}>{errorMessage(error)}</Text> : null}
      <View style={s.registrationActions}>
        {item.campaignStatus === "PUBLISHED" && needsConfirmation(item.status) && <Action title={confirm.isPending ? "Đang gửi…" : "Xác nhận tham gia"} icon="checkmark" filled disabled={busy} onPress={() => confirm.mutate(undefined)} />}
        {open && item.status === "CONFIRMED" && <Action title="Điểm danh" icon="camera-outline" filled onPress={() => router.push({ pathname: "/attendance", params: { campaignId: item.campaignId } })} />}
        {!cancelled && <Action muted title={item.status === "CONFIRMED" ? "Chi tiết" : "Xem chi tiết"} onPress={() => router.push({ pathname: "/campaigns/[id]", params: { id: item.campaignId } })} />}
        {open && canWithdraw(item.status) && <Action muted title={withdraw.isPending ? "Đang gửi…" : "Rút đơn"} icon="exit-outline" disabled={busy} onPress={askWithdraw} />}
      </View>
    </View>
  );
}
