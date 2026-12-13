/**
 * Khi mở tab, effect tải tin đã đăng một lần và GoldPricePanel bắt đầu yêu cầu giá vàng.
 * Nút làm mới lặp lại yêu cầu tin; bấm bài lưu id đang mở để bung/thu nội dung. Panel giá
 * tải lại định kỳ, dùng lịch sử để tính tọa độ đường biểu đồ và dọn bộ đếm khi bị gỡ khỏi màn.
 */
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, BrandHeader, Button, colors, Page, SectionTitle } from '@/components/ui';
import * as api from '@/services/api';
import type { GoldPriceQuote, NewsArticle } from '@/types/store';


/** Trang tạp chí tải bài viết và ghép bảng giá vàng có biểu đồ/làm mới định kỳ. */
export default function NewsScreen() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expandedArticle, setExpandedArticle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Nút làm mới chạy lại hàm này; kết quả thay danh sách, lỗi hiện trên màn hình và finally kết thúc trạng thái tải.
  const loadArticles = useCallback(async () => {
    try {
      const currentArticles = api.isBackendConfigured ? await api.getNewsArticles() : [];
      setArticles(currentArticles);
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  // Lần render đầu chạy yêu cầu tải; active chặn kết quả cũ ghi state nếu người dùng rời tab trước khi API trả lời.
  useEffect(() => {
    let active = true;
    const request = api.isBackendConfigured ? api.getNewsArticles() : Promise.resolve([]);
    void request
      .then((currentArticles) => {
        if (active) setArticles(currentArticles);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <Page>
      <BrandHeader subtitle="CÂU CHUYỆN VÀNG BẠC" right={<BackButton />} />
      <SectionTitle title="Tạp chí Serena" />
      <Text style={styles.intro}>
        Tin tức và chia sẻ về vàng bạc do đội ngũ Serena biên soạn.
      </Text>
      <SectionTitle title="Giá vàng quốc tế" />
      <GoldPricePanel />
      {/* Nút làm mới đặt loading trước khi gọi API để UI phản hồi ngay, kể cả khi yêu cầu chậm. */}
      <SectionTitle
        title="Tin mới"
        action={
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLoading(true);
              void loadArticles();
            }}>
            <Text style={styles.link}>LÀM MỚI</Text>
          </Pressable>
        }
      />
      {error ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{error}</Text>
          <Button
            title="THỬ TẢI LẠI"
            secondary
            onPress={() => {
              setLoading(true);
              void loadArticles();
            }}
          />
        </View>
      ) : loading ? (
        <Text style={styles.noticeText}>Đang tải bài viết…</Text>
      ) : articles.length === 0 ? (
        <Text style={styles.noticeText}>
          {api.isBackendConfigured
            ? 'Chưa có bài viết nào được đăng. Hãy quay lại sau nhé.'
            : 'Tin tức sẽ hiển thị sau khi ứng dụng kết nối backend.'}
        </Text>
      ) : (
        articles.map((article, index) => {
          const expanded = expandedArticle === article.id;
          return (
            <View key={article.id} style={styles.article}>
              <View style={styles.articleNumber}>
                <Text style={styles.number}>{String(index + 1).padStart(2, '0')}</Text>
              </View>
              <Text style={styles.date}>
                {article.category.toLocaleUpperCase('vi-VN')} · {new Date(article.created_at).toLocaleDateString('vi-VN')}
              </Text>
              <Text style={styles.title}>{article.title}</Text>
              <Text style={styles.summary}>{article.summary}</Text>
              {expanded && <Text style={styles.content}>{article.content}</Text>}
              {/* Chỉ lưu id bài đang mở; bấm lại cùng bài sẽ thu gọn, chọn bài khác sẽ mở bài mới. */}
              <Pressable
                accessibilityRole="button"
                onPress={() => setExpandedArticle(expanded ? null : article.id)}>
                <Text style={styles.link}>{expanded ? 'THU GỌN ↑' : 'ĐỌC BÀI VIẾT →'}</Text>
              </Pressable>
            </View>
          );
        })
      )}
    </Page>
  );
}


/** Panel báo giá tự làm mới; chuyển lịch sử thành các điểm SVG theo chiều rộng vùng vẽ. */
function GoldPricePanel() {
  const [quote, setQuote] = useState<GoldPriceQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chartWidth, setChartWidth] = useState(0);

  // Mở panel tải báo giá ngay và lập chu kỳ 60 giây; cleanup bỏ interval và chặn state khi panel bị gỡ.
  useEffect(() => {
    let active = true;
    const refreshQuote = () => {
      const request = api.isBackendConfigured
        ? api.getGoldPriceQuote()
        : Promise.reject(new Error('Cần kết nối backend để tải giá vàng.'));
      void request
        .then((result) => {
          if (!active) return;
          setQuote(result);
          setError(null);
        })
        .catch((requestError: unknown) => {
          if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
        });
    };

    refreshQuote();
    const interval = setInterval(refreshQuote, 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Từ tối đa 60 mốc gần nhất, đổi giá thành tọa độ và đoạn thẳng để vẽ biểu đồ co giãn theo chiều rộng.
  const samples = quote?.history.slice(-60) ?? [];
  const prices = samples.map((sample) => sample.price);
  const minimum = prices.length ? Math.min(...prices) : 0;
  const maximum = prices.length ? Math.max(...prices) : 0;
  const priceRange = Math.max(maximum - minimum, 1);
  const graphWidth = Math.max(chartWidth - 24, 0);
  const points = samples.map((sample, index) => ({
    x: 12 + (samples.length > 1 ? index / (samples.length - 1) : 0.5) * graphWidth,
    y: 12 + ((maximum - sample.price) / priceRange) * 110,
  }));
  const segments = points.slice(1).map((point, index) => {
    const previous = points[index];
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    return {
      key: `${samples[index].updated_at}-${samples[index + 1].updated_at}`,
      left: (previous.x + point.x) / 2 - Math.hypot(dx, dy) / 2,
      top: (previous.y + point.y) / 2 - 1,
      length: Math.hypot(dx, dy),
      angle: `${Math.atan2(dy, dx)}rad`,
    };
  });

  return (
    <View style={styles.marketCard}>
      {quote ? (
        <>
          <View style={styles.quoteHeader}>
            <View>
              <Text style={styles.quoteSymbol}>XAU / USD</Text>
              <Text style={styles.quoteUnit}>USD / ounce</Text>
            </View>
            <Text style={styles.quotePrice}>
              ${quote.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>
          <View
            style={styles.chartArea}
            onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)}>
            {segments.map((segment) => (
              <View
                key={segment.key}
                style={[
                  styles.chartSegment,
                  {
                    left: segment.left,
                    top: segment.top,
                    width: segment.length,
                    transform: [{ rotate: segment.angle }],
                  },
                ]}
              />
            ))}
            {points.length === 1 && (
              <View style={[styles.chartDot, { left: points[0].x - 4, top: points[0].y - 4 }]} />
            )}
          </View>
          <View style={styles.chartLabels}>
            <Text style={styles.chartLabel}>
              {samples[0] ? new Date(samples[0].updated_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
            </Text>
            <Text style={styles.chartLabel}>
              {samples.length > 1
                ? new Date(samples[samples.length - 1].updated_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                : 'Đang thu thập dữ liệu'}
            </Text>
          </View>
          <Pressable onPress={() => void Linking.openURL(quote.source_url)}>
            <Text style={styles.quoteMeta}>
              {quote.is_stale
                ? `Gold-API · Dữ liệu cũ, nguồn cập nhật lúc ${new Date(quote.updated_at).toLocaleTimeString('vi-VN')}.`
                : `Nguồn Gold-API · cập nhật ${new Date(quote.updated_at).toLocaleTimeString('vi-VN')}`}
            </Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.noticeText}>{error ?? 'Đang tải giá vàng quốc tế…'}</Text>
      )}
      {error && quote && <Text style={styles.staleNotice}>{error}</Text>}
      <Pressable onPress={() => void Linking.openURL('https://sjc.com.vn/gia-vang-online')}>
        <Text style={styles.link}>XEM GIÁ VÀNG TRONG NƯỚC TẠI SJC →</Text>
      </Pressable>
      <Text style={styles.disclaimer}>
        Giá tham khảo quốc tế bằng USD/ounce, không phải giá mua bán vàng trong nước. Biểu đồ tích lũy dữ liệu trong phiên khi trang được mở.
      </Text>
    </View>
  );
}


// Style bài tạp chí, nhãn trạng thái API, panel giá và các thành phần biểu đồ.
const styles = StyleSheet.create({
  intro: { color: colors.muted, fontSize: 14, lineHeight: 22, marginTop: -12 },
  notice: { gap: 12 },
  noticeText: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  article: { backgroundColor: colors.surface, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 5, gap: 10 },
  articleNumber: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.paleGold, alignItems: 'center', justifyContent: 'center' },
  number: { color: colors.gold, fontFamily: 'Georgia', fontSize: 16 },
  date: { fontSize: 9, letterSpacing: 1.1, color: colors.gold },
  title: { color: colors.ink, fontSize: 21, lineHeight: 27, fontFamily: 'Georgia' },
  summary: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  content: { color: colors.ink, fontSize: 14, lineHeight: 23 },
  link: { color: colors.ink, fontSize: 10, letterSpacing: 1, marginTop: 3 },
  marketCard: { backgroundColor: colors.surface, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 5, gap: 12 },
  quoteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  quoteSymbol: { color: colors.ink, fontWeight: '700', fontSize: 14 },
  quoteUnit: { color: colors.muted, fontSize: 11, marginTop: 3 },
  quotePrice: { color: colors.gold, fontSize: 20, fontWeight: '700', flexShrink: 1 },
  chartArea: { width: '100%', height: 140, position: 'relative', overflow: 'hidden', backgroundColor: colors.background },
  chartSegment: { position: 'absolute', height: 2, backgroundColor: colors.gold },
  chartDot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  chartLabel: { color: colors.muted, fontSize: 10 },
  quoteMeta: { color: colors.muted, fontSize: 11 },
  staleNotice: { color: '#9B453E', fontSize: 11 },
  disclaimer: { color: colors.muted, fontSize: 11, lineHeight: 16 },
});
