import { ShortList } from "../../components/ShortList";
import { useRef, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { LinearGradient } from "expo-linear-gradient";

import { useAssistant } from "../assistant/Assistant";
import { QueryView, SignedIn } from "../../components/AsyncStates";
import { request } from "../../lib/api";
import { errorMessage } from "../../lib/api/client";
import type { Ticket } from "../../lib/api/types";
import { formatDateTime } from "../../lib/format";
import { keys, useAction, useTickets } from "../../lib/queries";
import { router } from "expo-router";
import { faqs, normalizeSearch } from "./model";

import {
  Action,
  Copy,
  Heading,
  Layout,
  Link,
  Panel,
  Quick,
  Sheet,
  Icon,
  s,
} from "./AccountScreenShared";
import { theme } from '../../theme/tokens';

const ticketLabels: Record<Ticket["status"], string> = { OPEN: "Đã gửi", IN_PROGRESS: "Đang xử lý", RESOLVED: "Đã giải quyết" };

function Feedback() {
  const [draft, setDraft] = useState({ subject: "", message: "" });
  const [sent, setSent] = useState(false);
  const tickets = useTickets();
  const send = useAction(() => request<unknown>("/support/tickets", { method: "POST", body: { subject: draft.subject.trim(), message: draft.message.trim() } }), [keys.tickets]);
  const ready = draft.subject.trim().length >= 3 && draft.message.trim().length >= 10;
  const change = (patch: Partial<typeof draft>) => { setDraft((value) => ({ ...value, ...patch })); setSent(false); };
  return (
    <>
      <Copy>Mô tả điều bạn cần, kèm mã giao dịch hoặc mã lỗi nếu có. Đội ngũ NOI sẽ trả lời tại đây và qua thông báo.</Copy>
      <TextInput accessibilityLabel="Chủ đề" placeholder="Chủ đề" placeholderTextColor={theme.colors.muted} maxLength={150} value={draft.subject} onChangeText={(subject) => change({ subject })} style={s.input} />
      <TextInput accessibilityLabel="Nội dung" placeholder="Nội dung (từ 10 ký tự)" placeholderTextColor={theme.colors.muted} multiline maxLength={2000} value={draft.message} onChangeText={(message) => change({ message })} style={[s.input, s.message]} />
      {send.error ? <Text accessibilityRole="alert" style={s.formError}>{errorMessage(send.error)}</Text> : null}
      {sent ? <Copy>Đã gửi yêu cầu. Cảm ơn bạn!</Copy> : null}
      <Action title={send.isPending ? "Đang gửi…" : "Gửi yêu cầu"} icon="send-outline" disabled={!ready || send.isPending} onPress={() => send.mutate(undefined, { onSuccess: () => { setDraft({ subject: "", message: "" }); setSent(true); } })} />
      <Heading>Yêu cầu của bạn</Heading>
      <QueryView query={tickets}>{(items) => items.length ? <ShortList items={items} initial={3}>{(ticket) => (
        <View key={ticket.id} style={s.answer}>
          <Text style={s.faqTitle}>{ticket.subject}</Text>
          <Copy>{ticketLabels[ticket.status]} · {formatDateTime(ticket.createdAt)}</Copy>
          <Copy>{ticket.message}</Copy>
          {ticket.reply ? <Copy>NOI trả lời: {ticket.reply}</Copy> : null}
        </View>
      )}</ShortList> : <Copy>Bạn chưa gửi yêu cầu nào.</Copy>}</QueryView>
    </>
  );
}

export default function SupportScreen() {
  const assistant = useAssistant();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState("");
  const [all, setAll] = useState(false);
  const [sheet, setSheet] = useState<"guide" | "feedback" | null>(
    null,
  );
  const search = useRef<import('react').ComponentRef<typeof TextInput>>(null);
  const matched = faqs.filter((f) =>
    normalizeSearch(f.question + " " + f.answer).includes(
      normalizeSearch(query),
    ),
  );
  const visible = all || query ? matched : matched.slice(0, 5);
  return (
    <Layout title="Hỗ trợ">
      <View style={s.searchPanel}>
        <View style={s.search}>
          <Icon name="search" />
          <TextInput
            ref={search}
            accessibilityLabel="Tìm câu hỏi hỗ trợ"
            placeholder="Bạn cần hỗ trợ điều gì?"
            placeholderTextColor={theme.colors.muted}
            value={query}
            onChangeText={setQuery}
            style={s.searchInput}
          />
          {query ? (
            <Pressable
              accessibilityLabel="Xóa tìm kiếm"
              accessibilityRole="button"
              onPress={() => setQuery("")}
              style={s.clear}
            >
              <Icon name="close" size={18} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <LinearGradient
        colors={theme.gradients.panel}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <View style={s.heroCopy}>
          <Text style={s.heroTitle}>
            Chúng tôi luôn{"\n"}sẵn sàng hỗ trợ bạn
          </Text>
          <Copy>
            Giải đáp thắc mắc, hướng dẫn sử dụng và hỗ trợ trong quá trình tham
            gia cùng NOI.
          </Copy>
        </View>
        <Image
          source={require("../../../assets/account/support-agent.webp")}
          resizeMode="contain"
          style={s.agent}
        />
      </LinearGradient>
      <Panel>
        <Heading>Chủ đề hỗ trợ nhanh</Heading>
        <View style={s.quickRow}>
          <Quick
            title="Hướng dẫn sử dụng"
            description="Tìm hiểu cách sử dụng các tính năng của app"
            icon="headset"
            onPress={() => setSheet("guide")}
          />
          <Quick
            title="Gửi phản hồi"
            description="Đóng góp ý kiến để app tốt hơn"
            icon="chatbubbles"
            color={theme.colors.blue}
            onPress={() => setSheet("feedback")}
          />
          <Quick
            title="Câu hỏi thường gặp"
            description="Xem các thắc mắc phổ biến"
            icon="bulb"
            color={theme.colors.warning}
            onPress={() => {
              setAll(true);
              search.current?.focus();
            }}
          />
        </View>
      </Panel>
      <Panel>
        <View style={s.sectionHead}>
          <Heading>Câu hỏi thường gặp</Heading>
          <Link
            title={all ? "Thu gọn" : "Xem tất cả"}
            onPress={() => setAll(!all)}
          />
        </View>
        <View style={s.outline}>
          {visible.map((f, i) => (
            <View key={f.question} style={i > 0 && s.divider}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: expanded === f.question }}
                onPress={() =>
                  setExpanded(expanded === f.question ? "" : f.question)
                }
                style={s.faqRow}
              >
                <Text style={s.faqTitle}>{f.question}</Text>
                <Icon
                  name={
                    expanded === f.question ? "chevron-down" : "chevron-forward"
                  }
                  size={18}
                />
              </Pressable>
              {expanded === f.question && (
                <View style={s.answer}>
                  <Copy>{f.answer}</Copy>
                </View>
              )}
            </View>
          ))}
          {!visible.length && <Copy>Không tìm thấy câu hỏi phù hợp.</Copy>}
        </View>
      </Panel>
      <LinearGradient colors={theme.gradients.panel} style={s.contact}>
        <View style={s.contactCopy}>
          <Heading>Liên hệ với NOI</Heading>
          <Copy>
            Nếu bạn không tìm thấy câu trả lời phù hợp, hãy liên hệ trực tiếp
            với chúng tôi.
          </Copy>
        </View>
        <View style={s.envelope}>
          <Icon name="mail" size={83} color={theme.colors.primary} />
          <View style={s.envelopeHeart}>
            <Icon name="heart" size={31} color={theme.colors.primary} />
          </View>
        </View>
        <View style={s.actions}>
          <Action
            title="Hỏi NOI AI"
            icon="sparkles-outline"
            onPress={assistant.open}
          />
          <Action
            title="Gửi yêu cầu"
            icon="chatbubble-ellipses-outline"
            onPress={() => setSheet("feedback")}
          />
        </View>
      </LinearGradient>
      <Sheet
        title={
          sheet === "guide" ? "Hướng dẫn sử dụng" : "Gửi yêu cầu hỗ trợ"
        }
        visible={sheet !== null}
        close={() => setSheet(null)}
      >
        {sheet === "feedback" ? (
          <SignedIn copy="Đăng nhập để gửi yêu cầu và nhận phản hồi từ NOI."><Feedback /></SignedIn>
        ) : sheet === "guide" ? (
          <>
            <Heading>Bắt đầu cùng NOI</Heading>
            <Copy>1. Khám phá chiến dịch phù hợp và đăng ký tham gia.</Copy>
            <Copy>
              2. Theo dõi xác nhận, lịch trình và công việc trong Đăng ký của
              tôi.
            </Copy>
            <Copy>
              3. Mở Điểm danh trong thời gian hoạt động để chụp ảnh và xác thực
              vị trí.
            </Copy>
            <Action
              title="Xem đăng ký của tôi"
              onPress={() => {
                setSheet(null);
                router.push({
                  pathname: "/account/[section]",
                  params: { section: "registrations" },
                });
              }}
            />
          </>
        ) : null}
      </Sheet>
    </Layout>
  );
}